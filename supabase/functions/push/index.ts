// 해브잇 알림 보내기 함수 (Supabase Edge Function, 이름: push)
// 15분마다 서버 시계가 불러요. 보낼 때가 된 사람에게 "빨리 써야 할 것"을 알려줘요.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Item = { name: string; left: number };
type Job = { endpoint: string; p256dh: string; auth: string; items: Item[] };
type JobData = { vapid: { pub: string; priv: string } | null; jobs: Job[] };

const LABEL: Record<string, string> = { "7": "일주일 남았어요", "3": "3일 남았어요", "1": "내일까지예요", "0": "오늘까지예요", "-1": "어제 날짜가 지났어요" };
const label = (n: number) => LABEL[String(n)] ?? (n > 0 ? `${n}일 남았어요` : `${-n}일 지났어요`);

function message(items: Item[]) {
  const by = new Map<number, string[]>();
  for (const i of items) by.set(i.left, [...(by.get(i.left) ?? []), i.name]);
  const lines = [...by.entries()].sort((a, b) => a[0] - b[0]).map(([n, names]) =>
    `${label(n)}: ${names.slice(0, 4).join(", ")}${names.length > 4 ? ` 외 ${names.length - 4}개` : ""}`);
  return { title: `빨리 써야 할 것 ${items.length}개`, body: lines.join("\n"), url: "./#home" };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: { action?: string; token?: string };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  if (body.action !== "run" || typeof body.token !== "string") return json({ error: "bad_request" }, 400);

  const key = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } });
  const token = body.token;

  let r = await sb.rpc("push_job", { p_token: token });
  if (r.error) return json({ error: "denied" }, 403);
  let data = r.data as JobData;
  if (!data.vapid) {
    // 처음 한 번: 알림용 열쇠를 만들어 서버에 보관해요
    const k = webpush.generateVAPIDKeys();
    await sb.rpc("push_set_vapid", { p_token: token, p_pub: k.publicKey, p_priv: k.privateKey });
    r = await sb.rpc("push_job", { p_token: token });
    if (r.error) return json({ error: "failed" }, 500);
    data = r.data as JobData;
  }
  if (!data.vapid) return json({ error: "no_keys" }, 500);
  webpush.setVapidDetails("https://gudwns1863-maker.github.io/haveit/", data.vapid.pub, data.vapid.priv);

  const sent: string[] = [], gone: string[] = [];
  await Promise.all(data.jobs.map(async (j) => {
    try {
      await webpush.sendNotification({ endpoint: j.endpoint, keys: { p256dh: j.p256dh, auth: j.auth } },
        JSON.stringify(message(j.items)), { TTL: 60 * 60 * 12, urgency: "normal" });
      sent.push(j.endpoint);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) gone.push(j.endpoint); // 알림을 끈 휴대폰
      else console.error("push failed", code, e);
    }
  }));
  if (sent.length || gone.length) await sb.rpc("push_done", { p_token: token, p_sent: sent, p_gone: gone });
  return json({ sent: sent.length, gone: gone.length });
});
