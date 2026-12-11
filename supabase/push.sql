-- 해브잇 업데이트 2: 휴대폰 알림 + 보관 장소 사진 (Supabase > SQL Editor 에 전부 붙여넣고 Run)
-- schema.sql 을 먼저 실행한 뒤에 실행하세요. 여러 번 실행해도 괜찮아요.

-- 보관 장소 사진(photo)도 저장할 수 있게 해요
alter table public.docs drop constraint if exists docs_kind_check;
alter table public.docs add constraint docs_kind_check check (kind in ('item','shop','skip','code','meta','photo'));

-- 서버만 아는 값 (앱에서는 못 읽어요)
create table if not exists public.app_secrets (k text primary key, v text not null);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets(k, v) values ('cron_token', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (k) do nothing;

-- 알림을 켠 휴대폰 목록 (사람마다 시간과 알림 시점을 따로 정해요)
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  tz text not null default 'Asia/Seoul',
  at_time time not null default '09:00',
  leads int[] not null default '{7,3,1}',
  last_sent date,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;

-- 앱: 알림 켜기 / 설정 바꾸기
create or replace function public.push_save(p_endpoint text, p_p256dh text, p_auth text, p_tz text, p_time text, p_leads int[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_tz is null or not exists (select 1 from pg_timezone_names where name = p_tz) then p_tz := 'Asia/Seoul'; end if;
  insert into push_subs(endpoint, user_id, p256dh, auth, tz, at_time, leads)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, p_tz, coalesce(p_time, '09:00')::time,
          array(select distinct x from unnest(coalesce(p_leads, '{7,3,1}')) x where x between -1 and 30))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    tz = excluded.tz, at_time = excluded.at_time, leads = excluded.leads,
    last_sent = case when push_subs.at_time = excluded.at_time then push_subs.last_sent end;
end $$;

-- 앱: 알림 끄기
create or replace function public.push_remove(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from push_subs where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- 앱: 알림용 공개 열쇠
create or replace function public.vapid_public() returns text
language sql stable security definer set search_path = public as $$
  select v from app_secrets where k = 'vapid_pub'
$$;

-- 서버(push 함수): 지금 보낼 알림 목록
create or replace function public.push_job(p_token text) returns json
language plpgsql security definer set search_path = public as $$
begin
  if p_token is distinct from (select v from app_secrets where k = 'cron_token') then raise exception 'denied'; end if;
  return json_build_object(
    'vapid', (select json_build_object('pub', a.v, 'priv', b.v) from app_secrets a, app_secrets b where a.k = 'vapid_pub' and b.k = 'vapid_priv'),
    'jobs', coalesce((
      select json_agg(json_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth, 'items', x.items))
      from push_subs s
      join members m on m.user_id = s.user_id
      cross join lateral (select (now() at time zone s.tz) as lt) t
      cross join lateral (
        select json_agg(json_build_object('name', d.data->>'name', 'left', (d.data->>'exp')::date - t.lt::date) order by d.data->>'exp') as items
        from docs d
        left join docs mt on mt.household_id = d.household_id and mt.kind = 'meta' and mt.id = 'settings'
        where d.household_id = m.household_id and d.kind = 'item'
          and coalesce(d.data->>'state', 'in') = 'in'
          and (d.data->>'exp') ~ '^\d{4}-\d{2}-\d{2}$'
          and ((d.data->>'exp')::date - t.lt::date) = any(s.leads)
          and (
            coalesce(d.data->>'notify',
                     (select sp->>'notify' from jsonb_array_elements(coalesce(mt.data->'spaces', '[]'::jsonb)) sp
                      where sp->>'id' = d.data->>'space' limit 1),
                     'family') <> 'me'
            or d.data->>'owner' is null
            or d.data->>'owner' = s.user_id::text)
      ) x
      where t.lt::time >= s.at_time
        and (s.last_sent is null or s.last_sent < t.lt::date)
        and x.items is not null), '[]'::json));
end $$;

-- 서버: 보낸 것 표시, 없어진 휴대폰 지우기
create or replace function public.push_done(p_token text, p_sent text[], p_gone text[]) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_token is distinct from (select v from app_secrets where k = 'cron_token') then raise exception 'denied'; end if;
  update push_subs set last_sent = (now() at time zone tz)::date where endpoint = any(p_sent);
  delete from push_subs where endpoint = any(p_gone);
end $$;

-- 서버: 처음 한 번 알림 열쇠 저장
create or replace function public.push_set_vapid(p_token text, p_pub text, p_priv text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_token is distinct from (select v from app_secrets where k = 'cron_token') then raise exception 'denied'; end if;
  insert into app_secrets(k, v) values ('vapid_pub', p_pub), ('vapid_priv', p_priv) on conflict (k) do nothing;
end $$;

revoke execute on function public.push_save(text, text, text, text, text, int[]), public.push_remove(text), public.vapid_public(),
  public.push_job(text), public.push_done(text, text[], text[]), public.push_set_vapid(text, text, text) from public;
grant execute on function public.push_save(text, text, text, text, text, int[]), public.push_remove(text), public.vapid_public() to authenticated;
grant execute on function public.push_job(text), public.push_done(text, text[], text[]), public.push_set_vapid(text, text, text) to anon, authenticated;

-- 15분마다 알림 보낼 때가 됐는지 확인해요
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
do $$ begin
  perform cron.unschedule('haveit-push');
exception when others then null; end $$;
select cron.schedule('haveit-push', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://mzcxiqsyhxvwdzdhjfay.supabase.co/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'apikey', 'sb_publishable_1Upi87GcKsD9l_AhpSFyVw_JW2DeC8m'),
    body := jsonb_build_object('action', 'run', 'token', (select v from public.app_secrets where k = 'cron_token')))
$job$);
