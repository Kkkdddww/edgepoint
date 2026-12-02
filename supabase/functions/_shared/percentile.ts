// "같은 등급 유저 중 상위 몇 %" 계산.
// 표본 단위는 유저 한 명의 최근 N판 평균이다(한 경기 값과 비교하면 분산이 달라 왜곡된다).
import { analyze, type Report } from "./analyze.ts";
import type { MatchDetail } from "./types.ts";

export const MIN_GAMES = 10;

/** 비교 지표. better: 높을수록 좋은지(1) 낮을수록 좋은지(-1) */
export const METRICS = {
  winRate: { label: "승률", better: 1 },
  goalsPerGame: { label: "경기당 득점", better: 1 },
  concededPerGame: { label: "실점 억제", better: -1 },
  possession: { label: "점유율", better: 1 },
  shotsPerGame: { label: "경기당 슛", better: 1 },
  onTargetRate: { label: "유효슛률", better: 1 },
  conversion: { label: "결정력", better: 1 },
  passSuccess: { label: "패스 성공률", better: 1 },
  throughShare: { label: "스루패스 비율", better: 0 }, // 스타일 지표: 좋고 나쁨이 없다
  inBoxShare: { label: "박스 안 슛 비율", better: 0 },
  tackleRate: { label: "태클 성공률", better: 1 },
  shotsAgainstPerGame: { label: "슈팅 허용 억제", better: -1 },
} as const;
export type MetricKey = keyof typeof METRICS;
export type Metrics = Partial<Record<MetricKey, number>>;

/** 등급을 묶은 구간. 등급 하나하나로 나누면 표본이 모자라다. */
export const TIERS: { key: string; label: string; min: number; max: number }[] = [
  { key: "champ", label: "챌린저 이상", min: 800, max: 1300 },
  { key: "master", label: "마스터", min: 1700, max: 1900 },
  { key: "world", label: "월드클래스", min: 2000, max: 2200 },
  { key: "pro", label: "프로", min: 2300, max: 2500 },
  { key: "semi", label: "세미프로", min: 2600, max: 2800 },
  { key: "rookie", label: "유망주", min: 2900, max: 3100 },
];
export function tierOf(division: number | null | undefined) {
  if (division == null) return null;
  return TIERS.find((t) => division >= t.min && division <= t.max) ?? null;
}

export function reportMetrics(r: Report): Metrics {
  const g = r.analyzedGames;
  const { win, draw, loss } = r.record;
  const m: Metrics = {
    winRate: win + draw + loss ? win / (win + draw + loss) : undefined,
    goalsPerGame: g ? r.goalsFor / g : undefined,
    concededPerGame: g ? r.goalsAgainst / g : undefined,
    possession: r.avgPossession ?? undefined,
    shotsPerGame: r.shooting.perGame,
    onTargetRate: r.shooting.onTargetRate ?? undefined,
    conversion: r.shooting.conversion ?? undefined,
    passSuccess: r.passing.successRate ?? undefined,
    throughShare: r.passing.throughShare ?? undefined,
    inBoxShare: r.shooting.inBoxShare ?? undefined,
    tackleRate: r.defence.tackleRate ?? undefined,
    shotsAgainstPerGame: r.conceding.shotsPerGame,
  };
  for (const k of Object.keys(m) as MetricKey[]) if (m[k] === undefined) delete m[k];
  return m;
}

/** 이 유저가 최근 경기에서 가장 많이 뛴 등급 */
export function playerDivision(ouid: string, matches: MatchDetail[]): number | null {
  const counts = new Map<number, number>();
  for (const m of matches) {
    const d = m.matchInfo.find((mi) => mi.ouid === ouid)?.division;
    if (d != null) counts.set(d, (counts.get(d) ?? 0) + 1);
  }
  let best: number | null = null, n = 0;
  for (const [d, c] of counts) if (c > n) [best, n] = [d, c];
  return best;
}

export interface PlayerSample {
  ouid: string;
  division: number;
  games: number;
  metrics: Metrics;
}

export function samplePlayer(ouid: string, matches: MatchDetail[]): PlayerSample | null {
  const official = matches.filter((m) => m.matchType === 50);
  const report = analyze(ouid, official);
  const division = playerDivision(ouid, official);
  if (report.analyzedGames < MIN_GAMES || division == null) return null;
  return { ouid, division, games: report.analyzedGames, metrics: reportMetrics(report) };
}

/** 구간별·지표별 분위수 표 (0~100분위, 101개 값). 이것만 저장해 두면 조회가 빠르다. */
export type Distributions = Record<string, { n: number; q: Partial<Record<MetricKey, number[]>> }>;

export function buildDistributions(samples: PlayerSample[]): Distributions {
  const out: Distributions = {};
  for (const tier of TIERS) {
    const group = samples.filter((s) => tierOf(s.division)?.key === tier.key);
    if (!group.length) continue;
    const q: Partial<Record<MetricKey, number[]>> = {};
    for (const k of Object.keys(METRICS) as MetricKey[]) {
      const vals = group.map((s) => s.metrics[k]).filter((v): v is number => v !== undefined).sort((a, b) => a - b);
      if (vals.length) q[k] = Array.from({ length: 101 }, (_, i) => quantile(vals, i / 100));
    }
    out[tier.key] = { n: group.length, q };
  }
  return out;
}

function quantile(sorted: number[], p: number): number {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i), hi = Math.ceil(i);
  const v = sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
  return Math.round(v * 10000) / 10000;
}

/** 값이 분포에서 몇 분위인지 (0~100, 높을수록 값이 큼) */
export function percentileOf(value: number, q: number[]): number {
  if (value <= q[0]) return 0;
  if (value >= q[100]) return 100;
  let lo = 0, hi = 100;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (q[mid] <= value) lo = mid;
    else hi = mid;
  }
  const span = q[hi] - q[lo];
  return lo + (span > 0 ? (value - q[lo]) / span : 0.5);
}

export interface Standing {
  key: MetricKey;
  label: string;
  value: number;
  /** "상위 X%"의 X. 스타일 지표는 값이 클수록 작아진다(=그 성향이 강함). */
  top: number;
  better: number;
}

/** 유저 지표 → 같은 구간 내 순위 목록 */
export function standings(metrics: Metrics, dist: Distributions, division: number | null): {
  tier: string | null;
  sampleSize: number;
  items: Standing[];
} {
  const tier = tierOf(division);
  const d = tier ? dist[tier.key] : undefined;
  if (!tier || !d) return { tier: tier?.label ?? null, sampleSize: 0, items: [] };
  const items: Standing[] = [];
  for (const k of Object.keys(METRICS) as MetricKey[]) {
    const v = metrics[k], q = d.q[k];
    if (v === undefined || !q) continue;
    const p = percentileOf(v, q);
    const better = METRICS[k].better;
    const top = better === -1 ? p : 100 - p;
    items.push({ key: k, label: METRICS[k].label, value: v, top: Math.max(1, Math.round(top)), better });
  }
  return { tier: tier.label, sampleSize: d.n, items };
}
