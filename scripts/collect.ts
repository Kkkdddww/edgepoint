// 공식경기 스노우볼 수집 (로컬 파일 저장).
//   npm run collect -- --seed 음바페 --seed 호날두 --minutes 5
// 다시 돌리면 이미 방문한 유저는 건너뛰고, 마지막 방문 유저들의 상대부터 이어간다.
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { collect } from "../supabase/functions/_shared/collect.ts";
import { NexonClient } from "../supabase/functions/_shared/nexon.ts";
import { FileSink } from "./file-sink.ts";

const { values } = parseArgs({
  options: {
    seed: { type: "string", multiple: true, default: [] },
    minutes: { type: "string", default: "5" },
    players: { type: "string", default: "100000" },
    concurrency: { type: "string", default: "8" },
  },
});
const key = process.env.NEXON_API_KEY ?? (await readFile("api_key.txt", "utf8").catch(() => "")).trim();
if (!key) throw new Error("NEXON_API_KEY 또는 api_key.txt가 필요합니다");
const api = new NexonClient(key);
const sink = new FileSink();
await sink.init();

const prev = await sink.visited();
const seeds: string[] = [];
for (const n of values.seed!) {
  const o = await api.ouid(n);
  if (o) seeds.push(o);
  else console.warn(`없는 닉네임: ${n}`);
}
// 이어서 돌릴 때: 최근 방문 유저들의 경기에서 상대를 다시 꺼낸다.
if (prev.length) {
  const tail = prev.slice(-50);
  const ms = await sink.getMatches(tail.flatMap((p) => p.matchIds));
  for (const m of ms.values()) for (const mi of m.matchInfo) seeds.push(mi.ouid);
}
if (!seeds.length) throw new Error("--seed 닉네임을 하나 이상 주세요");

const t0 = Date.now();
const res = await collect(api, sink, {
  seeds,
  skip: new Set(prev.map((p) => p.ouid)),
  deadlineMs: t0 + Number(values.minutes) * 60_000,
  maxPlayers: Number(values.players),
  concurrency: Number(values.concurrency),
  onVisit: async (v, p) => {
    await sink.addVisited(v);
    if (p.players % 10 === 0) {
      const min = (Date.now() - t0) / 60_000;
      console.log(`${p.players}명 · 새 경기 ${p.fetched} · 호출 ${api.stats.calls} (${Math.round(api.stats.calls / min)}/분) · 429 ${api.stats.rateLimited}`);
    }
  },
});
const min = (Date.now() - t0) / 60_000;
console.log(`끝: ${res.visited.length}명, 새 경기 ${res.fetched}, 캐시 ${res.cached}, ${min.toFixed(1)}분, 호출 ${api.stats.calls}, 429 ${api.stats.rateLimited}, 대기열 ${res.queue.length}`);
