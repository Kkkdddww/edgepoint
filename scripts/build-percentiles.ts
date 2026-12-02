// 수집한 경기 → 등급 구간별 분위수 표(data/distributions.json)
//   npm run percentiles
import { writeFile } from "node:fs/promises";
import { buildDistributions, samplePlayer, type PlayerSample } from "../supabase/functions/_shared/percentile.ts";
import { FileSink } from "./file-sink.ts";

const sink = new FileSink();
const visited = await sink.visited();
const samples: PlayerSample[] = [];
let latest = "";
for (const v of visited) {
  const ms = [...(await sink.getMatches(v.matchIds)).values()];
  for (const m of ms) if (m.matchDate > latest) latest = m.matchDate;
  const s = samplePlayer(v.ouid, ms);
  if (s) samples.push(s);
}
const dist = buildDistributions(samples);
await writeFile("data/distributions.json", JSON.stringify({ builtAt: new Date().toISOString(), dist }));
console.log(`방문 ${visited.length}명 중 표본 ${samples.length}명 (10판 이상)`);
for (const [k, d] of Object.entries(dist)) {
  const med = (m: string) => d.q[m as keyof typeof d.q]?.[50];
  console.log(`${k.padEnd(7)} n=${String(d.n).padStart(4)}  승률 중앙값 ${med("winRate")}  결정력 ${med("conversion")}  점유율 ${med("possession")}`);
}
console.log(`가장 최근 matchDate: ${latest} (지금 UTC ${new Date().toISOString()})`);
