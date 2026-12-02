// 넥슨 Open API match-detail 응답 타입 (2026-12-02 실제 응답 기준).
// 상대가 탈주한 경기 등에서는 하위 객체가 null로 올 수 있어 전부 nullable로 둔다.

export interface ShootDetail {
  goalTime: number;
  x: number;
  y: number;
  type: number;
  result: number;
  spId: number;
  spGrade: number;
  spLevel: number;
  spIdType: boolean;
  assist: boolean;
  assistSpId: number;
  assistX: number;
  assistY: number;
  hitPost: boolean;
  inPenalty: boolean;
}

export interface PlayerStatus {
  shoot: number;
  effectiveShoot: number;
  assist: number;
  goal: number;
  dribble: number;
  intercept: number;
  defending: number;
  passTry: number;
  passSuccess: number;
  dribbleTry: number;
  dribbleSuccess: number;
  ballPossesionTry: number;
  ballPossesionSuccess: number;
  aerialTry: number;
  aerialSuccess: number;
  blockTry: number;
  block: number;
  tackleTry: number;
  tackle: number;
  yellowCards: number;
  redCards: number;
  spRating: number;
}

export interface MatchPlayer {
  spId: number;
  spPosition: number;
  spGrade: number;
  status: PlayerStatus | null;
}

export interface MatchInfo {
  ouid: string;
  nickname: string;
  division?: number | null;
  matchDetail: {
    seasonId: number | null;
    matchResult: string; // "승" | "무" | "패"
    matchEndType: number;
    systemPause: number;
    foul: number;
    injury: number;
    redCards: number;
    yellowCards: number;
    dribble: number;
    cornerKick: number;
    possession: number;
    offsideCount: number;
    averageRating: number;
    controller: string; // "keyboard" | "gamepad" ...
  } | null;
  shoot: {
    shootTotal: number;
    effectiveShootTotal: number;
    shootOutScore: number;
    goalTotal: number;
    goalTotalDisplay: number;
    ownGoal: number;
    shootHeading: number;
    goalHeading: number;
    shootFreekick: number;
    goalFreekick: number;
    shootInPenalty: number;
    goalInPenalty: number;
    shootOutPenalty: number;
    goalOutPenalty: number;
    shootPenaltyKick: number;
    goalPenaltyKick: number;
  } | null;
  shootDetail: ShootDetail[] | null;
  pass: {
    passTry: number;
    passSuccess: number;
    shortPassTry: number;
    shortPassSuccess: number;
    longPassTry: number;
    longPassSuccess: number;
    bouncingLobPassTry: number;
    bouncingLobPassSuccess: number;
    drivenGroundPassTry: number;
    drivenGroundPassSuccess: number;
    throughPassTry: number;
    throughPassSuccess: number;
    lobbedThroughPassTry: number;
    lobbedThroughPassSuccess: number;
  } | null;
  defence: {
    blockTry: number;
    blockSuccess: number;
    tackleTry: number;
    tackleSuccess: number;
  } | null;
  player: MatchPlayer[] | null;
}

export interface MatchDetail {
  matchId: string;
  matchDate: string;
  matchType: number;
  matchInfo: MatchInfo[];
}

export interface MaxDivision {
  matchType: number;
  division: number;
  achievementDate: string;
}
