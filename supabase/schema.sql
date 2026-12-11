-- 해브잇 데이터베이스 (Supabase > SQL Editor 에 전부 붙여넣고 Run)
-- 가족(households) 단위로 기록을 저장하고, 같은 가족만 서로 볼 수 있어요.

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default '우리 가족',
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  nickname text not null default '',
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
-- 한 사람은 한 가족에만 들어가요.
create unique index if not exists members_one_family on public.members(user_id);

-- 물건(item), 장보기(shop), 안 산 기록(skip), 바코드(code), 설정(meta)
create table if not exists public.docs (
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null check (kind in ('item','shop','skip','code','meta','photo')),
  id text not null,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (household_id, kind, id)
);

-- 하루 사용 횟수 (사진 읽기, 코드 입력 시도)
create table if not exists public.usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null default current_date,
  what text not null,
  n int not null default 0,
  primary key (user_id, day, what)
);

alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.docs enable row level security;
alter table public.usage enable row level security;

-- 내가 속한 가족
create or replace function public.my_hid() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from members where user_id = auth.uid()
$$;

drop policy if exists "family reads household" on public.households;
create policy "family reads household" on public.households for select to authenticated using (id = public.my_hid());
drop policy if exists "family reads members" on public.members;
create policy "family reads members" on public.members for select to authenticated using (household_id = public.my_hid());
drop policy if exists "family uses docs" on public.docs;
create policy "family uses docs" on public.docs for all to authenticated
  using (household_id = public.my_hid()) with check (household_id = public.my_hid());
-- usage 표는 아래 함수로만 써요(정책 없음 = 직접 접근 불가).

-- 앱이 표를 읽고 쓸 수 있게 허락해요 (실제로 볼 수 있는 범위는 위 정책이 정해요)
grant select on public.households, public.members to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
revoke all on public.households, public.members, public.docs, public.usage from anon;
revoke all on public.usage from authenticated;

-- 실시간으로 함께 보기
alter table public.docs replica identity full;
alter table public.members replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.docs;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.members;
exception when duplicate_object then null; end $$;

-- 헷갈리는 글자(0,O,1,I)를 뺀 8자리 코드
create or replace function public.gen_code() returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', (get_byte(b, i) % 32) + 1, 1), '')
  from (select extensions.gen_random_bytes(8) as b) x, generate_series(0, 7) as i
$$;

create or replace function public.family_json(h uuid) returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', f.id, 'name', f.name, 'code', f.invite_code,
    'members', (select json_agg(json_build_object('me', m.user_id = auth.uid(), 'name', m.nickname) order by m.joined_at)
                from members m where m.household_id = f.id))
  from households f where f.id = h
$$;

create or replace function public.bump(p_what text, p_lim int) returns boolean
language plpgsql security definer set search_path = public as $$
declare k int;
begin
  insert into usage(user_id, what, n) values (auth.uid(), p_what, 1)
  on conflict (user_id, day, what) do update set n = usage.n + 1
  returning n into k;
  return k <= p_lim;
end $$;

-- 가족이 없으면 새로 만들어요
create or replace function public.ensure_household() returns json
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select household_id into h from members where user_id = auth.uid();
  if h is null then
    insert into households(invite_code) values (gen_code()) returning id into h;
    insert into members(household_id, user_id) values (h, auth.uid());
  end if;
  return family_json(h);
end $$;

-- 코드로 다른 가족에 들어가요
create or replace function public.join_household(p_code text) returns json
language plpgsql security definer set search_path = public as $$
declare new_h uuid; old_h uuid; n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not bump('join', 20) then raise exception 'too_many'; end if;
  select id into new_h from households where invite_code = upper(regexp_replace(p_code, '[^A-Za-z0-9]', '', 'g'));
  if new_h is null then raise exception 'bad_code'; end if;
  select household_id into old_h from members where user_id = auth.uid();
  if old_h = new_h then return family_json(new_h); end if;
  if old_h is not null then
    select count(*) into n from members where household_id = old_h;
    if n = 1 then
      -- 혼자 쓰던 기록은 새 가족으로 옮겨요
      insert into docs(household_id, kind, id, data, updated_at, updated_by)
        select new_h, kind, id, data, now(), auth.uid() from docs
        where household_id = old_h and kind in ('item','shop','skip','code')
      on conflict do nothing;
      delete from households where id = old_h;
    else
      delete from members where household_id = old_h and user_id = auth.uid();
    end if;
  end if;
  insert into members(household_id, user_id) values (new_h, auth.uid());
  return family_json(new_h);
end $$;

-- 가족에서 나가면 빈 목록으로 새로 시작해요
create or replace function public.leave_household() returns json
language plpgsql security definer set search_path = public as $$
begin
  delete from members where user_id = auth.uid();
  return ensure_household();
end $$;

create or replace function public.set_nickname(p_name text) returns json
language plpgsql security definer set search_path = public as $$
begin
  update members set nickname = left(trim(p_name), 20) where user_id = auth.uid();
  return family_json(my_hid());
end $$;

create or replace function public.set_family_name(p_name text) returns json
language plpgsql security definer set search_path = public as $$
begin
  if length(trim(p_name)) = 0 then raise exception 'empty'; end if;
  update households set name = left(trim(p_name), 20) where id = my_hid();
  return family_json(my_hid());
end $$;

create or replace function public.new_invite_code() returns json
language plpgsql security definer set search_path = public as $$
begin
  update households set invite_code = gen_code() where id = my_hid();
  return family_json(my_hid());
end $$;

-- 사진 읽기는 한 사람당 하루 40번까지 (비용 보호)
create or replace function public.use_ai() returns boolean
language sql security definer set search_path = public as $$
  select bump('ai', 40)
$$;

-- 내 계정 지우기 (혼자 쓰던 가족이면 기록도 함께 지워요)
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
declare h uuid; n int;
begin
  select household_id into h from members where user_id = auth.uid();
  if h is not null then
    select count(*) into n from members where household_id = h;
    if n = 1 then delete from households where id = h; end if;
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- 로그인한 사람만 함수를 쓸 수 있어요
revoke execute on function public.my_hid(), public.gen_code(), public.family_json(uuid), public.bump(text, int),
  public.ensure_household(), public.join_household(text), public.leave_household(), public.set_nickname(text),
  public.set_family_name(text), public.new_invite_code(), public.use_ai(), public.delete_me() from public, anon;
revoke execute on function public.family_json(uuid), public.bump(text, int), public.gen_code() from authenticated;
grant execute on function public.my_hid(), public.ensure_household(), public.join_household(text), public.leave_household(),
  public.set_nickname(text), public.set_family_name(text), public.new_invite_code(), public.use_ai(), public.delete_me() to authenticated;
