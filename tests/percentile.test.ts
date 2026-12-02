import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDistributions, percentileOf, standings, tierOf, type PlayerSample } from "../supabase/functions/_shared/percentile.ts";

test("등급 구간", () => {
  assert.equal(tierOf(2200)?.key, "world");
  assert.equal(tierOf(800)?.key, "champ");
  assert.equal(tierOf(null), null);
});

test("분위수와 상위 %", () => {
  // 월드클래스 유저 100명: 결정력 0.00~0.99, 실점 0~9.9
  const samples: PlayerSample[] = Array.from({ length: 100 }, (_, i) => ({
    ouid: `u${i}`, division: 2100, games: 20,
    metrics: { conversion: i / 100, concededPerGame: i / 10, throughShare: i / 100 },
  }));
  const dist = buildDistributions(samples);
  assert.equal(dist.world.n, 100);
  assert.equal(dist.world.q.conversion!.length, 101);
  assert.equal(Math.round(percentileOf(0.5, dist.world.q.conversion!)), 51);

  const st = standings({ conversion: 0.9, concededPerGame: 1.0, throughShare: 0.95 }, dist, 2000);
  assert.equal(st.tier, "월드클래스");
  const by = Object.fromEntries(st.items.map((i) => [i.key, i.top]));
  assert.ok(by.conversion >= 9 && by.conversion <= 11, `conversion top ${by.conversion}`); // 높을수록 좋음 → 상위 ~10%
  assert.ok(by.concededPerGame >= 9 && by.concededPerGame <= 11, `conceded top ${by.concededPerGame}`); // 낮을수록 좋음
  assert.ok(by.throughShare <= 6); // 스타일 지표: 값이 크면 '상위'

  assert.equal(standings({ conversion: 0.5 }, dist, 2900).items.length, 0); // 유망주 표본 없음
});
