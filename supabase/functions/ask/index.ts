// 해브잇 사진 읽기 함수 (Supabase Edge Function, 이름: ask)
// 앱이 보낸 사진과 질문을 Claude에게 전달하고 답을 돌려줘요.
// 필요한 비밀값: ANTHROPIC_API_KEY (Supabase > Edge Functions > Secrets 에만 넣어요)
import Anthropic from "npm:@anthropic-ai/sdk@1.19.0";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImgType = (typeof TYPES)[number];

const client = new Anthropic(); // ANTHROPIC_API_KEY 를 자동으로 읽어요

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // 로그인한 사람만, 하루 횟수 안에서만 써요
  // 앱이 보낸 공개 키를 우선 쓰고, 없으면 서버에 저장된 공개 키를 써요
  const key = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, key, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: allowed, error: authErr } = await sb.rpc("use_ai");
  if (authErr) return json({ error: "auth" }, 401);
  if (!allowed) return json({ error: "rate_limited" }, 429);

  let body: { prompt?: unknown; images?: unknown; tier?: unknown };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const prompt = typeof body.prompt === "string" ? body.prompt.slice(0, 4000) : "";
  const images = Array.isArray(body.images) ? body.images.slice(0, 4) : [];
  if (!prompt) return json({ error: "bad_request" }, 400);

  const blocks: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const im of images) {
    const t = im?.media_type, d = im?.data;
    if (!TYPES.includes(t) || typeof d !== "string" || d.length > 6_000_000) return json({ error: "bad_image" }, 400);
    blocks.push({ type: "image", source: { type: "base64", media_type: t as ImgType, data: d } });
  }
  blocks.push({ type: "text", text: prompt });

  try {
    const res = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 8000,
      output_config: { effort: body.tier === "quick" ? "low" : "medium" },
      // 안전 검사로 거절되면 서버가 알아서 다른 모델로 다시 시도해요
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      messages: [{ role: "user", content: blocks }],
    });
    if (res.stop_reason === "refusal") return json({ error: "refused" }, 422);
    const text = res.content.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
    return json({ text });
  } catch (e) {
    const status = (e as { status?: number }).status;
    console.error("claude error", status, e);
    return json({ error: status === 429 ? "rate_limited" : "failed" }, status === 429 ? 429 : 502);
  }
});
