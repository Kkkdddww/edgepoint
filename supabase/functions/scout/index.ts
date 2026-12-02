// Supabase Edge Function: GET /functions/v1/scout?nickname=...&limit=20
// 시크릿: NEXON_API_KEY (supabase secrets set NEXON_API_KEY=...)
// SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY는 Supabase가 자동으로 넣어준다.
import { NexonClient, NexonError } from "../_shared/nexon.ts";
import { NotFound, scout } from "../_shared/scout.ts";
import { SupabaseStore } from "../_shared/store.ts";

declare const Deno: {
  env: { get(k: string): string | undefined };
  serve(h: (req: Request) => Response | Promise<Response>): void;
};

const api = new NexonClient(Deno.env.get("NEXON_API_KEY") ?? "");
const store = new SupabaseStore(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

// 배포 후 실제 도메인으로 좁힌다.
const ALLOW_ORIGIN = Deno.env.get("ALLOW_ORIGIN") ?? "*";
const cors = {
  "Access-Control-Allow-Origin": ALLOW_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};
const json = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", ...extra },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  const url = new URL(req.url);
  const nickname = url.searchParams.get("nickname")?.trim();
  if (!nickname || nickname.length > 30) return json({ error: "bad_nickname" }, 400);
  const limit = Number(url.searchParams.get("limit") ?? 20);
  const matchType = Number(url.searchParams.get("matchtype") ?? 50);
  try {
    const result = await scout(api, store, nickname, { limit, matchType });
    return json(result, 200, { "Cache-Control": "public, max-age=30" });
  } catch (e) {
    if (e instanceof NotFound) return json({ error: "not_found" }, 404);
    if (e instanceof NexonError && e.status === 429) return json({ error: "rate_limited" }, 503);
    console.error(e);
    return json({ error: "upstream" }, 502);
  }
});
