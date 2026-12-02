// FC 온라인 코드표. "verified"는 2026-12-02 실제 API 응답으로 확인한 것.

/** spPosition → 포지션명 (verified: /static/fconline/meta/spposition.json) */
export const POSITIONS: Record<number, string> = {
  0: "GK", 1: "SW", 2: "RWB", 3: "RB", 4: "RCB", 5: "CB", 6: "LCB", 7: "LB", 8: "LWB",
  9: "RDM", 10: "CDM", 11: "LDM", 12: "RM", 13: "RCM", 14: "CM", 15: "LCM", 16: "LM",
  17: "RAM", 18: "CAM", 19: "LAM", 20: "RF", 21: "CF", 22: "LF", 23: "RW", 24: "RS",
  25: "ST", 26: "LS", 27: "LW", 28: "SUB",
};
export const SUB_POSITION = 28;

export type Line = "GK" | "DF" | "DM" | "CM" | "AM" | "FW" | "SUB";
export function positionLine(p: number): Line {
  if (p === 0) return "GK";
  if (p <= 8) return "DF";
  if (p <= 11) return "DM";
  if (p <= 16) return "CM";
  if (p <= 19) return "AM";
  if (p <= 27) return "FW";
  return "SUB";
}

/** 피치 위 대략적 좌표 (x: 0=우리 골대 → 1=상대 골대, y: 0=왼쪽 → 1=오른쪽). 미니 포메이션 그림용. */
export const POSITION_XY: Record<number, [number, number]> = {
  0: [0.05, 0.5], 1: [0.15, 0.5], 2: [0.32, 0.9], 3: [0.22, 0.88], 4: [0.2, 0.65], 5: [0.2, 0.5],
  6: [0.2, 0.35], 7: [0.22, 0.12], 8: [0.32, 0.1], 9: [0.38, 0.65], 10: [0.38, 0.5], 11: [0.38, 0.35],
  12: [0.55, 0.88], 13: [0.5, 0.65], 14: [0.5, 0.5], 15: [0.5, 0.35], 16: [0.55, 0.12],
  17: [0.66, 0.7], 18: [0.66, 0.5], 19: [0.66, 0.3], 20: [0.8, 0.68], 21: [0.8, 0.5], 22: [0.8, 0.32],
  23: [0.82, 0.88], 24: [0.88, 0.62], 25: [0.88, 0.5], 26: [0.88, 0.38], 27: [0.82, 0.12],
};

/** shootDetail.result (verified: 3 = 골, 1·2는 shoot.effectiveShootTotal과 대조해 확인) */
export const SHOT_RESULT = { ON_TARGET: 1, OFF_TARGET: 2, GOAL: 3 } as const;

/**
 * shootDetail.type. 8=프리킥만 shoot.shootFreekick과 대조해 확인했다.
 * 나머지는 커뮤니티 추정치라 UI에 노출하지 않는다(헤더·PK 수는 shoot 집계값을 쓴다).
 */
export const SHOT_TYPE_GUESS: Record<number, string> = {
  1: "일반", 2: "감아차기", 3: "헤더(?)", 4: "로빙", 5: "플레어", 6: "낮은 슛", 7: "발리",
  8: "프리킥", 9: "페널티킥", 10: "무회전", 11: "바이시클", 12: "파워 슛(?)",
};

/**
 * goalTime 디코딩 (verified): 상위 8비트 = 구간(0 전반, 1 후반, 2 연장 전반, 3 연장 후반),
 * 하위 24비트 = 그 구간 시작부터의 경기 시계 초. 추가시간 때문에 2700초(45분)를 넘을 수 있다.
 */
export function decodeGoalTime(goalTime: number): { period: number; second: number; minute: number } {
  const period = Math.floor(goalTime / 0x1000000);
  const second = goalTime % 0x1000000;
  const base = period <= 1 ? period * 45 : 90 + (period - 2) * 15;
  return { period, second, minute: base + second / 60 };
}

/** matchDetail.matchEndType: 0 정상, 1 몰수승, 2 몰수패 (공식 문서) */
export const MATCH_END = { NORMAL: 0, FORFEIT_WIN: 1, FORFEIT_LOSS: 2 } as const;

/** spId = seasonId * 1_000_000 + 선수 고유번호 */
export function seasonOf(spId: number): number {
  return Math.floor(spId / 1_000_000);
}

/** 피치 크기(m)로 환산한 골문 중앙까지 거리 */
export function shotDistanceM(x: number, y: number): number {
  return Math.hypot((1 - x) * 105, (y - 0.5) * 68);
}
