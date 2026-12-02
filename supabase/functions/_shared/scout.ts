// 닉네임 → 상대 성향 리포트. 캐시를 먼저 보고, 없는 것만 넥슨 API로 받는다.
import { analyze, type Report } from "./analyze.ts";
import { seasonOf } from "./codes.ts";
import { NexonClient, pMap } from "./nexon.ts";
import { MIN_GAMES, playerDivision, reportMetrics, type Standing, standings } from "./percentile.ts";
import type { Store } from "./store.ts";
import type { MatchDetail } from "./types.ts";

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
export const TTL = {
  ouid: DAY, // 닉네임 변경 가능성
  matchList: 1 * MIN, // 방금 끝난 경기가 바로 보이도록 짧게
  match: 29 * DAY, // 약관: 받은 데이터는 30일 안에 갱신
};

export interface ScoutResult {
  nickname: string;
  ouid: string;
  level: number | null;
  maxDivision: { matchType: number; division: number; achievementDate: string }[];
  matchType: number;
  report: Report;
  /** 같은 등급 구간 유저 대비 순위. 경기 수나 분포 표본이 모자라면 null. */
  standing: { tier: string; division: number; sampleSize: number; items: Standing[] } | null;
  meta: { cachedMatches: number; fetchedMatches: number; failedMatches: number; ms: number };
}

export class NotFound extends Error {}

export async function scout(
  api: NexonClient,
  store: Store,
  nicknameRaw: string,
  opts: { limit?: number; matchType?: number } = {},
): Promise<ScoutResult> {
  const t0 = Date.now();
  const nickname = nicknameRaw.trim();
  const limit = Math.min(Math.max(opts.limit ?? 20, 1), 50);
  const matchType = opts.matchType ?? 50;

  let ouid = await store.getOuid(nickname, TTL.ouid);
  if (!ouid) {
    ouid = await api.ouid(nickname);
    if (!ouid) throw new NotFound(nickname);
    await store.putOuid(nickname, ouid);
  }

  // 목록·기본정보·최고등급은 서로 독립이라 동시에 부른다.
  const listP = (async () => {
    const cached = await store.getMatchIds(ouid!, matchType, TTL.matchList);
    if (cached && cached.length >= limit) return cached.slice(0, limit);
    const ids = await api.matchIds(ouid!, matchType, limit);
    await store.putMatchIds(ouid!, matchType, ids);
    return ids;
  })();
  const [ids, basic, maxDivision] = await Promise.all([
    listP,
    api.basic(ouid).catch(() => null),
    api.maxDivision(ouid).catch(() => []),
  ]);

  const cached = await store.getMatches(ids, TTL.match);
  const missing = ids.filter((id) => !cached.has(id));
  let failed = 0;
  const fetched = (await pMap(missing, 10, (id) =>
    api.matchDetail(id).catch(() => {
      failed++;
      return null;
    }))).filter((m): m is MatchDetail => m !== null && Array.isArray(m.matchInfo));
  if (fetched.length) await store.putMatches(fetched);

  const matches = ids.map((id) => cached.get(id) ?? fetched.find((m) => m.matchId === id)).filter(
    (m): m is MatchDetail => !!m,
  );
  const report = analyze(ouid, matches);

  // 핵심 선수 이름·시즌 채우기
  const spIds = report.keyPlayers.map((p) => p.spId);
  const [names, seasons] = await Promise.all([
    store.getPlayerNames(spIds).catch(() => new Map<number, string>()),
    store.getSeasonNames().catch(() => new Map<number, string>()),
  ]);
  for (const p of report.keyPlayers) {
    p.name = names.get(p.spId);
    const s = seasons.get(seasonOf(p.spId));
    p.season = s ? s.replace(/\s*\(.*\)\s*$/, "") : undefined;
  }

  let standing: ScoutResult["standing"] = null;
  const division = playerDivision(ouid, matches);
  if (report.analyzedGames >= MIN_GAMES && division != null) {
    const dist = await store.getDistributions().catch(() => null);
    if (dist) {
      const st = standings(reportMetrics(report), dist, division);
      if (st.tier && st.items.length) standing = { tier: st.tier, division, sampleSize: st.sampleSize, items: st.items };
    }
  }

  return {
    nickname: basic?.nickname ?? nickname,
    ouid,
    level: basic?.level ?? null,
    maxDivision,
    matchType,
    report,
    standing,
    meta: { cachedMatches: cached.size, fetchedMatches: fetched.length, failedMatches: failed, ms: Date.now() - t0 },
  };
}
