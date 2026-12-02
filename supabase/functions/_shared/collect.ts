// 스노우볼 수집기: 시작 유저의 최근 공식경기 → 그 상대들 → 그 상대들 … 순으로 넓혀간다.
// 전체 매치 피드(/v1/match)는 개발 키로 막혀 있어서(403) 이 방식만 쓸 수 있다.
// 방문한 유저마다 최근 N판을 통째로 받으므로, 유저 단위 백분위 분포의 표본이 된다.
import { NexonClient, pMap } from "./nexon.ts";
import type { MatchDetail } from "./types.ts";

export interface MatchSink {
  getMatches(ids: string[], maxAgeMs: number): Promise<Map<string, MatchDetail>>;
  putMatches(matches: MatchDetail[]): Promise<void>;
}

export interface VisitedPlayer {
  ouid: string;
  matchIds: string[];
}

export interface CollectOptions {
  seeds: string[]; // ouid 목록
  perPlayer?: number; // 유저당 최근 몇 판 (기본 20)
  maxPlayers?: number;
  deadlineMs?: number; // 이 시각(epoch ms)이 지나면 멈춘다
  concurrency?: number;
  skip?: Set<string>; // 이미 방문한 ouid
  onVisit?: (p: VisitedPlayer, progress: { players: number; fetched: number; cached: number }) => void;
}

const MATCH_TTL = 29 * 24 * 60 * 60_000;

export async function collect(api: NexonClient, sink: MatchSink, opts: CollectOptions) {
  const perPlayer = opts.perPlayer ?? 20;
  const maxPlayers = opts.maxPlayers ?? Infinity;
  const deadline = opts.deadlineMs ?? Infinity;
  const seen = new Set(opts.skip ?? []);
  const queue = opts.seeds.filter((s) => !seen.has(s));
  const visited: VisitedPlayer[] = [];
  let fetched = 0, cached = 0;

  while (queue.length && visited.length < maxPlayers && Date.now() < deadline) {
    const ouid = queue.shift()!;
    if (seen.has(ouid)) continue;
    seen.add(ouid);

    let ids: string[];
    try {
      ids = await api.matchIds(ouid, 50, perPlayer);
    } catch {
      continue;
    }
    const have = await sink.getMatches(ids, MATCH_TTL);
    const missing = ids.filter((id) => !have.has(id));
    const got = (await pMap(missing, opts.concurrency ?? 8, (id) => api.matchDetail(id).catch(() => null)))
      .filter((m): m is MatchDetail => !!m && Array.isArray(m.matchInfo));
    if (got.length) await sink.putMatches(got);
    fetched += got.length;
    cached += have.size;

    const all = [...have.values(), ...got];
    // 상대 ouid를 큐에 넣는다. 한 유저의 상대를 몰아서 넣지 않도록 섞는다.
    const opponents = all.flatMap((m) => m.matchInfo.map((mi) => mi.ouid)).filter((o) => o !== ouid && !seen.has(o));
    for (const o of shuffle([...new Set(opponents)])) queue.push(o);
    if (queue.length > 50_000) queue.splice(0, queue.length - 50_000);

    const v = { ouid, matchIds: ids };
    visited.push(v);
    opts.onVisit?.(v, { players: visited.length, fetched, cached });
  }
  return { visited, fetched, cached, queue };
}

function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
