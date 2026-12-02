// node --experimental-strip-types --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyze, formationLabel } from "../supabase/functions/_shared/analyze.ts";
import { decodeGoalTime } from "../supabase/functions/_shared/codes.ts";
import type { MatchDetail, MatchInfo, ShootDetail } from "../supabase/functions/_shared/types.ts";

const ME = "me-ouid", OPP = "opp-ouid";
const LINEUP_4231 = [0, 3, 4, 6, 7, 9, 11, 17, 18, 19, 25];

function shot(period: number, sec: number, result: number, inPenalty = true, x = 0.9, y = 0.5): ShootDetail {
  return {
    goalTime: period * 0x1000000 + sec, x, y, type: 1, result, spId: 101000001, spGrade: 1, spLevel: 1,
    spIdType: true, assist: false, assistSpId: 0, assistX: 0, assistY: 0, hitPost: false, inPenalty,
  };
}

function side(ouid: string, result: string, shots: ShootDetail[], over: Partial<MatchInfo> = {}): MatchInfo {
  const goals = shots.filter((s) => s.result === 3).length;
  return {
    ouid, nickname: ouid, division: 2300,
    matchDetail: {
      seasonId: null, matchResult: result, matchEndType: 0, systemPause: 0, foul: 0, injury: 0, redCards: 0,
      yellowCards: 0, dribble: 0, cornerKick: 0, possession: 60, offsideCount: 0, averageRating: 6, controller: "gamepad",
    },
    shoot: {
      shootTotal: shots.length, effectiveShootTotal: shots.filter((s) => s.result !== 2).length, shootOutScore: 0,
      goalTotal: goals, goalTotalDisplay: goals, ownGoal: 0, shootHeading: 0, goalHeading: 0, shootFreekick: 0,
      goalFreekick: 0, shootInPenalty: 0, goalInPenalty: 0, shootOutPenalty: 0, goalOutPenalty: 0,
      shootPenaltyKick: 0, goalPenaltyKick: 0,
    },
    shootDetail: shots,
    pass: {
      passTry: 100, passSuccess: 85, shortPassTry: 60, shortPassSuccess: 55, longPassTry: 5, longPassSuccess: 2,
      bouncingLobPassTry: 0, bouncingLobPassSuccess: 0, drivenGroundPassTry: 0, drivenGroundPassSuccess: 0,
      throughPassTry: 30, throughPassSuccess: 20, lobbedThroughPassTry: 0, lobbedThroughPassSuccess: 0,
    },
    defence: { blockTry: 4, blockSuccess: 1, tackleTry: 10, tackleSuccess: 6 },
    player: [...LINEUP_4231, 28, 28].map((p, i) => ({
      spId: 101000000 + i, spPosition: p, spGrade: 1,
      status: {
        shoot: 0, effectiveShoot: 0, assist: 0, goal: p === 25 ? 1 : 0, dribble: 0, intercept: 0, defending: 0,
        passTry: 0, passSuccess: 0, dribbleTry: 0, dribbleSuccess: 0, ballPossesionTry: 0, ballPossesionSuccess: 0,
        aerialTry: 0, aerialSuccess: 0, blockTry: 0, block: 0, tackleTry: 0, tackle: 0, yellowCards: 0, redCards: 0,
        spRating: 7,
      },
    })),
    ...over,
  };
}

function match(id: string, date: string, me: MatchInfo, opp: MatchInfo): MatchDetail {
  return { matchId: id, matchDate: date, matchType: 50, matchInfo: [opp, me] };
}

test("goalTime: 상위 비트 구간, 하위 24비트 초", () => {
  assert.deepEqual(decodeGoalTime(283), { period: 0, second: 283, minute: 283 / 60 });
  assert.equal(decodeGoalTime(16777513).period, 1);
  assert.equal(Math.round(decodeGoalTime(16777513).minute), 50); // 후반 4분 57초
  assert.equal(decodeGoalTime(33554684).minute, 90 + 252 / 60); // 연장 전반
});

test("포메이션 표기", () => {
  assert.equal(formationLabel(LINEUP_4231), "4-2-3-1");
  assert.equal(formationLabel([0, 3, 4, 6, 7, 10, 13, 19, 23, 25, 27]), "4-2-1-3");
  assert.equal(formationLabel([0, 2, 4, 6, 8, 13, 15, 23, 24, 26, 27]), "4-2-4");
  assert.equal(formationLabel([0, 3, 4, 6, 7, 10, 13, 15, 23, 25, 27]), "4-1-2-3");
});

test("전적·시간대·null 경기 처리", () => {
  const ms = [
    match("a", "2026-12-01T10:00:00",
      side(ME, "승", [shot(0, 300, 3), shot(1, 2600, 3), shot(1, 2000, 2, false, 0.7)]),
      side(OPP, "패", [shot(1, 2800, 3)])),
    match("b", "2026-12-01T11:00:00",
      side(ME, "패", [shot(0, 100, 1)]),
      side(OPP, "승", [shot(0, 60, 3), shot(1, 2750, 3)])),
    // 상대 탈주: 내 쪽 하위 객체가 null로 온다
    match("c", "2026-12-01T12:00:00",
      side(ME, "승", [], { shoot: null, shootDetail: null, pass: null, defence: null, player: null,
        matchDetail: { ...side(ME, "승", []).matchDetail!, matchEndType: 1 } }),
      side(OPP, "패", [], { matchDetail: null, shoot: null, shootDetail: null, player: null })),
  ];
  const r = analyze(ME, ms);
  assert.deepEqual(r.record, { win: 2, draw: 0, loss: 1 });
  assert.equal(r.games, 3);
  assert.equal(r.analyzedGames, 2);
  assert.equal(r.goalsFor, 2);
  assert.equal(r.goalsAgainst, 3);
  assert.equal(r.recent[0].matchId, "c"); // 최신순
  assert.equal(r.recent[0].forfeit, true);
  assert.equal(r.formation?.label, "4-2-3-1");
  const by = Object.fromEntries(r.goalTimeline.map((b) => [b.label, b]));
  assert.equal(by["0-15"].for, 1);
  assert.equal(by["0-15"].against, 1);
  assert.equal(by["75-90+"].for, 1); // 후반 43분 20초 = 88분
  assert.equal(by["75-90+"].against, 2); // 후반 추가시간 골도 75-90+로
  assert.equal(r.shooting.inBoxShare, 0.75);
  assert.equal(r.passing.throughShare, 0.3);
  assert.ok(r.tags.some((t) => t.key === "through"));
  assert.ok(r.tags.some((t) => t.key === "gamepad"));
  assert.ok(r.tips.some((t) => t.includes("2판뿐")));
  assert.equal(r.headline, "스루패스로 뒷공간을 노리는 상대예요");
});

test("경기가 없으면 빈 리포트", () => {
  const r = analyze(ME, []);
  assert.equal(r.games, 0);
  assert.equal(r.formation, null);
  assert.equal(r.shooting.onTargetRate, null);
  assert.equal(r.headline, "최근 경기 기록이 없어요");
});
