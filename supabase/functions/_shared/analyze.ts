// 상대 성향 리포트 계산. 네트워크·DB와 무관한 순수 함수만 둔다.
import {
  decodeGoalTime,
  MATCH_END,
  positionLine,
  shotDistanceM,
  SHOT_RESULT,
  SUB_POSITION,
} from "./codes.ts";
import type { MatchDetail, MatchInfo } from "./types.ts";

/**
 * 성향 태그 기준값. 아직 전체 유저 분포가 없어서 감으로 정한 임시값이다.
 * 데이터가 쌓이면 디비전별 백분위로 바꾼다.
 */
export const THRESHOLDS = {
  possessionHigh: 55,
  possessionLow: 45,
  throughShare: 0.2,
  longShare: 0.1,
  inBoxShare: 0.75,
  outBoxShare: 0.4,
  headerShare: 0.2,
  conversionHigh: 0.4,
  conversionLow: 0.2,
  lateShare: 0.35,
  earlyShare: 0.3,
  minGames: 3,
};

export interface ShotPoint {
  x: number;
  y: number;
  result: number;
  inBox: boolean;
  minute: number;
}

export interface KeyPlayer {
  spId: number;
  position: number;
  apps: number;
  goals: number;
  assists: number;
  rating: number;
  name?: string;
  season?: string;
}

export interface RecentMatch {
  matchId: string;
  date: string;
  result: string;
  score: string;
  opponent: string;
  possession: number | null;
  forfeit: boolean;
}

export interface Tag {
  key: string;
  label: string;
}

export interface Report {
  games: number;
  analyzedGames: number;
  record: { win: number; draw: number; loss: number };
  goalsFor: number;
  goalsAgainst: number;
  avgPossession: number | null;
  controller: string | null;
  formation: { label: string; share: number; positions: number[] } | null;
  shooting: {
    perGame: number;
    onTargetRate: number | null;
    conversion: number | null;
    inBoxShare: number | null;
    avgDistanceM: number | null;
    headerShare: number | null;
    freekickShots: number;
    penaltyShots: number;
    postHits: number;
  };
  conceding: {
    shotsPerGame: number;
    goalsPerGame: number;
    inBoxShare: number | null;
  };
  passing: {
    perGame: number;
    successRate: number | null;
    throughShare: number | null;
    longShare: number | null;
  };
  defence: { tackleRate: number | null; blockRate: number | null };
  shots: ShotPoint[];
  goalTimeline: { label: string; for: number; against: number }[];
  keyPlayers: KeyPlayer[];
  tags: Tag[];
  tips: string[];
  recent: RecentMatch[];
}

const BUCKETS: [string, number, number][] = [
  ["0-15", 0, 15],
  ["15-30", 15, 30],
  ["30-45+", 30, 45],
  ["45-60", 45, 60],
  ["60-75", 60, 75],
  ["75-90+", 75, 90],
  ["연장", 90, Infinity],
];

function bucketIndex(goalTime: number): number {
  const { period, minute } = decodeGoalTime(goalTime);
  if (period >= 2) return BUCKETS.length - 1;
  // 추가시간(예: 전반 47분)은 그 구간의 마지막 버킷에 넣는다.
  const capped = period === 0 ? Math.min(minute, 44.99) : Math.min(minute, 89.99);
  return BUCKETS.findIndex(([, lo, hi]) => capped >= lo && capped < hi);
}

const ratio = (a: number, b: number): number | null => (b > 0 ? a / b : null);
const round = (v: number | null, d = 3): number | null =>
  v === null ? null : Math.round(v * 10 ** d) / 10 ** d;

function mode<T>(items: T[], key: (t: T) => string): { item: T; count: number } | null {
  const counts = new Map<string, { item: T; count: number }>();
  for (const it of items) {
    const k = key(it);
    const c = counts.get(k);
    if (c) c.count++;
    else counts.set(k, { item: it, count: 1 });
  }
  let best: { item: T; count: number } | null = null;
  for (const c of counts.values()) if (!best || c.count > best.count) best = c;
  return best;
}

/** 선발 포지션 목록 → "4-2-3-1" 같은 표기 */
export function formationLabel(positions: number[]): string {
  const n = { DF: 0, DM: 0, CM: 0, AM: 0, FW: 0 };
  for (const p of positions) {
    const line = positionLine(p);
    if (line in n) n[line as keyof typeof n]++;
  }
  // 수미·중미가 같이 있으면서 공미까지 있으면 4줄, 아니면 미드를 한 줄로 합친다.
  const lines = n.AM > 0
    ? [n.DF, n.DM + n.CM, n.AM, n.FW]
    : n.DM > 0 && n.CM > 0
    ? [n.DF, n.DM, n.CM, n.FW]
    : [n.DF, n.DM + n.CM, n.FW];
  return lines.filter((v) => v > 0).join("-");
}

function isForfeit(mi: MatchInfo): boolean {
  const t = mi.matchDetail?.matchEndType;
  return t === MATCH_END.FORFEIT_WIN || t === MATCH_END.FORFEIT_LOSS;
}

export function analyze(ouid: string, matches: MatchDetail[]): Report {
  const record = { win: 0, draw: 0, loss: 0 };
  let goalsFor = 0, goalsAgainst = 0, analyzed = 0;
  let possSum = 0, possN = 0;
  const controllers: string[] = [];
  const lineups: number[][] = [];
  const shots: ShotPoint[] = [];
  let shotTotal = 0, onTarget = 0, goals = 0, header = 0, fk = 0, pk = 0, posts = 0, distSum = 0;
  let oppShots = 0, oppInBox = 0, oppGoals = 0;
  let passTry = 0, passOk = 0, through = 0, longish = 0;
  let tackleTry = 0, tackleOk = 0, blockTry = 0, blockOk = 0;
  const timeline = BUCKETS.map(([label]) => ({ label, for: 0, against: 0 }));
  const players = new Map<number, KeyPlayer & { ratingSum: number }>();
  const recent: RecentMatch[] = [];

  const sorted = [...matches].sort((a, b) => b.matchDate.localeCompare(a.matchDate));
  for (const m of sorted) {
    const me = m.matchInfo.find((mi) => mi.ouid === ouid);
    if (!me) continue;
    const opp = m.matchInfo.find((mi) => mi.ouid !== ouid) ?? null;
    const result = me.matchDetail?.matchResult ?? "?";
    if (result === "승") record.win++;
    else if (result === "무") record.draw++;
    else if (result === "패") record.loss++;

    const gf = me.shoot?.goalTotalDisplay ?? me.shoot?.goalTotal ?? 0;
    const ga = opp?.shoot?.goalTotalDisplay ?? opp?.shoot?.goalTotal ?? 0;
    const forfeit = isForfeit(me) || (opp ? isForfeit(opp) : false);
    // 연장까지 비기면 승부차기로 승패가 갈린다(shootOutScore, verified).
    const pkFor = me.shoot?.shootOutScore ?? 0, pkAgainst = opp?.shoot?.shootOutScore ?? 0;
    const pkNote = pkFor || pkAgainst ? ` (PK ${pkFor}:${pkAgainst})` : "";
    recent.push({
      matchId: m.matchId,
      date: m.matchDate,
      result,
      score: `${gf}:${ga}${pkNote}`,
      opponent: opp?.nickname ?? "?",
      possession: me.matchDetail?.possession ?? null,
      forfeit,
    });

    // 몰수·탈주 경기는 스탯이 왜곡되거나 null이라 성향 계산에서 뺀다.
    if (forfeit || !me.matchDetail || !me.shoot) continue;
    analyzed++;
    goalsFor += gf;
    goalsAgainst += ga;
    possSum += me.matchDetail.possession;
    possN++;
    if (me.matchDetail.controller) controllers.push(me.matchDetail.controller);

    const starters = (me.player ?? []).filter((p) => p.spPosition !== SUB_POSITION);
    if (starters.length >= 10) lineups.push(starters.map((p) => p.spPosition).sort((a, b) => a - b));

    shotTotal += me.shoot.shootTotal;
    onTarget += me.shoot.effectiveShootTotal;
    goals += me.shoot.goalTotal;
    header += me.shoot.shootHeading;
    fk += me.shoot.shootFreekick;
    pk += me.shoot.shootPenaltyKick;

    for (const s of me.shootDetail ?? []) {
      const { minute } = decodeGoalTime(s.goalTime);
      shots.push({ x: s.x, y: s.y, result: s.result, inBox: s.inPenalty, minute: Math.round(minute) });
      distSum += shotDistanceM(s.x, s.y);
      if (s.hitPost) posts++;
      if (s.result === SHOT_RESULT.GOAL) timeline[bucketIndex(s.goalTime)].for++;
    }
    for (const s of opp?.shootDetail ?? []) {
      oppShots++;
      if (s.inPenalty) oppInBox++;
      if (s.result === SHOT_RESULT.GOAL) {
        oppGoals++;
        timeline[bucketIndex(s.goalTime)].against++;
      }
    }

    if (me.pass) {
      passTry += me.pass.passTry;
      passOk += me.pass.passSuccess;
      through += me.pass.throughPassTry + me.pass.lobbedThroughPassTry;
      longish += me.pass.longPassTry + me.pass.bouncingLobPassTry;
    }
    if (me.defence) {
      tackleTry += me.defence.tackleTry;
      tackleOk += me.defence.tackleSuccess;
      blockTry += me.defence.blockTry;
      blockOk += me.defence.blockSuccess;
    }

    for (const p of starters) {
      if (!p.status) continue;
      const kp = players.get(p.spId) ?? {
        spId: p.spId, position: p.spPosition, apps: 0, goals: 0, assists: 0, rating: 0, ratingSum: 0,
      };
      kp.apps++;
      kp.goals += p.status.goal;
      kp.assists += p.status.assist;
      kp.ratingSum += p.status.spRating;
      kp.position = p.spPosition;
      players.set(p.spId, kp);
    }
  }

  const g = analyzed || 1;
  const detailShots = shots.length;
  const inBox = shots.filter((s) => s.inBox).length;
  const fm = mode(lineups, (l) => l.join(","));
  const formation = fm
    ? { label: formationLabel(fm.item), share: round(fm.count / lineups.length, 2)!, positions: fm.item }
    : null;

  const keyPlayers = [...players.values()]
    .map(({ ratingSum, ...kp }) => ({ ...kp, rating: round(ratingSum / kp.apps, 2)! }))
    .sort((a, b) => b.goals + b.assists - (a.goals + a.assists) || b.rating - a.rating)
    .slice(0, 5);

  const report: Report = {
    games: recent.length,
    analyzedGames: analyzed,
    record,
    goalsFor,
    goalsAgainst,
    avgPossession: possN ? round(possSum / possN, 1) : null,
    controller: mode(controllers, (c) => c)?.item ?? null,
    formation,
    shooting: {
      perGame: round(shotTotal / g, 1)!,
      onTargetRate: round(ratio(onTarget, shotTotal)),
      conversion: round(ratio(goals, shotTotal)),
      inBoxShare: round(ratio(inBox, detailShots)),
      avgDistanceM: detailShots ? round(distSum / detailShots, 1) : null,
      headerShare: round(ratio(header, shotTotal)),
      freekickShots: fk,
      penaltyShots: pk,
      postHits: posts,
    },
    conceding: {
      shotsPerGame: round(oppShots / g, 1)!,
      goalsPerGame: round(oppGoals / g, 2)!,
      inBoxShare: round(ratio(oppInBox, oppShots)),
    },
    passing: {
      perGame: round(passTry / g, 1)!,
      successRate: round(ratio(passOk, passTry)),
      throughShare: round(ratio(through, passTry)),
      longShare: round(ratio(longish, passTry)),
    },
    defence: { tackleRate: round(ratio(tackleOk, tackleTry)), blockRate: round(ratio(blockOk, blockTry)) },
    shots: shots.slice(0, 400),
    goalTimeline: timeline,
    keyPlayers,
    tags: [],
    tips: [],
    recent,
  };
  const { tags, tips } = describe(report);
  report.tags = tags;
  report.tips = tips;
  return report;
}

/** 숫자 → 한눈에 보는 성향 태그와 공략 문장 */
export function describe(r: Report): { tags: Tag[]; tips: string[] } {
  const T = THRESHOLDS;
  const tags: Tag[] = [];
  const tips: string[] = [];
  const add = (key: string, label: string, tip?: string) => {
    tags.push({ key, label });
    if (tip) tips.push(tip);
  };
  if (r.analyzedGames === 0) return { tags, tips: ["분석할 수 있는 최근 경기가 없습니다."] };

  if (r.avgPossession !== null && r.avgPossession >= T.possessionHigh) {
    add("possession", "점유형", "공을 오래 쥐는 스타일. 무리한 태클보다 라인을 지키고 역습 한 방을 노리세요.");
  } else if (r.avgPossession !== null && r.avgPossession <= T.possessionLow) {
    add("counter", "역습형", "점유를 내주고 빠르게 찌르는 스타일. 공격할 때 뒷공간 커버를 남겨두세요.");
  }

  const p = r.passing;
  if (p.throughShare !== null && p.throughShare >= T.throughShare) {
    add("through", "스루패스 多", "스루패스 의존도가 높습니다. 수비 라인을 한 칸 내려 뒷공간을 줄이세요.");
  }
  if (p.longShare !== null && p.longShare >= T.longShare) {
    add("long", "롱볼", "롱패스가 잦습니다. 공중볼 강한 센터백으로 대응하세요.");
  }

  const s = r.shooting;
  if (s.inBoxShare !== null && s.inBoxShare >= T.inBoxShare) {
    add("box", "박스 침투형", "슛 대부분이 박스 안에서 나옵니다. 박스 앞 공간을 촘촘히 막으세요.");
  } else if (s.inBoxShare !== null && 1 - s.inBoxShare >= T.outBoxShare) {
    add("longshot", "중거리 多", "중거리 슛이 많습니다. 박스 앞에서 슈팅 각을 주지 마세요.");
  }
  if (s.headerShare !== null && s.headerShare >= T.headerShare) {
    add("header", "헤더 多", "헤더 비중이 높습니다. 측면 크로스를 먼저 끊으세요.");
  }
  if (s.conversion !== null && s.perGame >= 3) {
    if (s.conversion >= T.conversionHigh) add("clinical", "결정력 높음", "찬스를 잘 살립니다. 슛 자체를 허용하지 않는 게 핵심.");
    else if (s.conversion <= T.conversionLow) add("wasteful", "결정력 낮음");
  }

  const tl = r.goalTimeline;
  const sum = (k: "for" | "against", idx: number[]) => idx.reduce((a, i) => a + tl[i][k], 0);
  const totalFor = sum("for", tl.map((_, i) => i));
  const totalAgainst = sum("against", tl.map((_, i) => i));
  if (totalFor >= 3 && sum("for", [5, 6]) / totalFor >= T.lateShare) {
    add("lateGoals", "막판 득점", "후반 막판 득점이 많습니다. 75분 이후 집중력 유지.");
  }
  if (totalFor >= 3 && sum("for", [0]) / totalFor >= T.earlyShare) {
    add("earlyGoals", "초반 득점", "경기 초반 15분에 몰아칩니다. 시작부터 조심하세요.");
  }
  if (totalAgainst >= 3 && sum("against", [5, 6]) / totalAgainst >= T.lateShare) {
    add("lateConcede", "막판 실점 多", "후반 막판에 자주 실점합니다. 끝까지 몰아붙이세요.");
  }
  if (totalAgainst >= 3 && sum("against", [0]) / totalAgainst >= T.earlyShare) {
    add("earlyConcede", "초반 실점 多", "초반에 흔들립니다. 킥오프부터 강하게 압박하세요.");
  }

  if (r.controller === "keyboard") add("keyboard", "키보드");
  else if (r.controller === "gamepad") add("gamepad", "패드");

  if (r.analyzedGames < T.minGames) tips.push(`분석한 경기가 ${r.analyzedGames}판뿐이라 참고만 하세요.`);
  return { tags, tips };
}
