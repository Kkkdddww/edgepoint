// 로컬 개발 서버: web/ 정적 파일 + /api/scout (메모리 캐시). Supabase 없이 바로 돌려볼 수 있다.
//   NEXON_API_KEY=... node --experimental-strip-types scripts/dev-server.ts
// 포트는 PORT(기본 8787). 선수명은 첫 요청 때 spid.json(약 7MB)을 받아 메모리에 올린다.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { NexonClient, NexonError } from "../supabase/functions/_shared/nexon.ts";
import { NotFound, scout } from "../supabase/functions/_shared/scout.ts";
import { MemoryStore } from "../supabase/functions/_shared/store.ts";

const key = process.env.NEXON_API_KEY ?? (await readFile("api_key.txt", "utf8").catch(() => "")).trim();
if (!key) throw new Error("NEXON_API_KEY 또는 api_key.txt가 필요합니다");
const api = new NexonClient(key);
const store = new MemoryStore();
// npm run collect && npm run percentiles 로 만든 분위수 표가 있으면 쓴다.
store.distributions = await readFile("data/distributions.json", "utf8")
  .then((t) => JSON.parse(t).dist)
  .catch(() => null);
const META = "https://open.api.nexon.com/static/fconline/meta";

let metaLoading: Promise<void> | null = null;
function loadMeta() {
  metaLoading ??= (async () => {
    const [players, seasons] = await Promise.all([
      fetch(`${META}/spid.json`).then((r) => r.json()),
      fetch(`${META}/seasonid.json`).then((r) => r.json()),
    ]);
    for (const p of players) store.playerNames.set(p.id, p.name);
    for (const s of seasons) store.seasonNames.set(s.seasonId, s.className);
    console.log(`meta loaded: ${store.playerNames.size} players, ${store.seasonNames.size} seasons`);
  })().catch((e) => {
    metaLoading = null;
    console.error("meta load failed", e);
  });
  return metaLoading;
}

const WEB = join(import.meta.dirname, "..", "web");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === "/api/scout") {
    const nickname = url.searchParams.get("nickname")?.trim();
    if (!nickname) return send(400, { error: "bad_nickname" });
    try {
      await loadMeta();
      const r = await scout(api, store, nickname, {
        limit: Number(url.searchParams.get("limit") ?? 20),
        matchType: Number(url.searchParams.get("matchtype") ?? 50),
      });
      console.log(`${nickname}: ${r.report.games} games, ${r.meta.ms}ms (cached ${r.meta.cachedMatches})`);
      return send(200, r);
    } catch (e) {
      if (e instanceof NotFound) return send(404, { error: "not_found" });
      if (e instanceof NexonError && e.status === 429) return send(503, { error: "rate_limited" });
      console.error(e);
      return send(502, { error: "upstream" });
    }
  }
  const path = normalize(url.pathname === "/" ? "/index.html" : url.pathname);
  try {
    const body = await readFile(join(WEB, path));
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(Number(process.env.PORT ?? 8787), () => {
  console.log(`http://localhost:${process.env.PORT ?? 8787}`);
  loadMeta();
});
