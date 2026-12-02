// 캐시 저장소. 운영은 Supabase(PostgREST), 로컬 개발과 테스트는 메모리.
import type { Distributions } from "./percentile.ts";
import type { MatchDetail } from "./types.ts";

export interface PlayerMeta {
  name: string;
}

export interface Store {
  getOuid(nickname: string, maxAgeMs: number): Promise<string | null>;
  putOuid(nickname: string, ouid: string): Promise<void>;
  getMatchIds(ouid: string, matchType: number, maxAgeMs: number): Promise<string[] | null>;
  putMatchIds(ouid: string, matchType: number, ids: string[]): Promise<void>;
  /** 끝난 경기는 바뀌지 않지만, 넥슨 약관상 30일 안에 갱신해야 해서 maxAge를 둔다. */
  getMatches(ids: string[], maxAgeMs: number): Promise<Map<string, MatchDetail>>;
  putMatches(matches: MatchDetail[]): Promise<void>;
  getPlayerNames(spIds: number[]): Promise<Map<number, string>>;
  getSeasonNames(): Promise<Map<number, string>>;
  /** 등급 구간별 분위수 표. 아직 없으면 null. */
  getDistributions(): Promise<Distributions | null>;
}

const now = () => Date.now();

export class MemoryStore implements Store {
  ouids = new Map<string, { v: string; t: number }>();
  lists = new Map<string, { v: string[]; t: number }>();
  matches = new Map<string, { v: MatchDetail; t: number }>();
  playerNames = new Map<number, string>();
  seasonNames = new Map<number, string>();
  distributions: Distributions | null = null;

  async getOuid(nickname: string, maxAgeMs: number) {
    const e = this.ouids.get(nickname);
    return e && now() - e.t < maxAgeMs ? e.v : null;
  }
  async putOuid(nickname: string, ouid: string) {
    this.ouids.set(nickname, { v: ouid, t: now() });
  }
  async getMatchIds(ouid: string, matchType: number, maxAgeMs: number) {
    const e = this.lists.get(`${ouid}:${matchType}`);
    return e && now() - e.t < maxAgeMs ? e.v : null;
  }
  async putMatchIds(ouid: string, matchType: number, ids: string[]) {
    this.lists.set(`${ouid}:${matchType}`, { v: ids, t: now() });
  }
  async getMatches(ids: string[], maxAgeMs: number) {
    const out = new Map<string, MatchDetail>();
    for (const id of ids) {
      const e = this.matches.get(id);
      if (e && now() - e.t < maxAgeMs) out.set(id, e.v);
    }
    return out;
  }
  async putMatches(ms: MatchDetail[]) {
    for (const m of ms) this.matches.set(m.matchId, { v: m, t: now() });
  }
  async getPlayerNames(spIds: number[]) {
    const out = new Map<number, string>();
    for (const id of spIds) {
      const n = this.playerNames.get(id);
      if (n) out.set(id, n);
    }
    return out;
  }
  async getSeasonNames() {
    return this.seasonNames;
  }
  async getDistributions() {
    return this.distributions;
  }
}

/** Supabase PostgREST를 fetch로 직접 호출한다(의존성 없음). 서비스 롤 키는 서버에서만 쓴다. */
export class SupabaseStore implements Store {
  private seasonCache: Map<number, string> | null = null;
  private distCache: { v: Distributions | null; t: number } | null = null;
  private url: string;
  private serviceKey: string;
  constructor(url: string, serviceKey: string) {
    this.url = url;
    this.serviceKey = serviceKey;
  }

  private async rest(path: string, init: RequestInit = {}) {
    const res = await fetch(`${this.url}/rest/v1/${path}`, {
      ...init,
      headers: {
        apikey: this.serviceKey,
        Authorization: `Bearer ${this.serviceKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) throw new Error(`supabase ${res.status}: ${await res.text()}`);
    return res;
  }
  private since(maxAgeMs: number) {
    return new Date(now() - maxAgeMs).toISOString();
  }
  private upsert(table: string, rows: unknown[], onConflict: string) {
    return this.rest(`${table}?on_conflict=${onConflict}`, {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows),
    });
  }

  async getOuid(nickname: string, maxAgeMs: number) {
    const q = `fc_nickname?select=ouid&nickname=eq.${encodeURIComponent(nickname)}` +
      `&fetched_at=gte.${this.since(maxAgeMs)}`;
    const rows = await (await this.rest(q)).json();
    return rows[0]?.ouid ?? null;
  }
  async putOuid(nickname: string, ouid: string) {
    await this.upsert("fc_nickname", [{ nickname, ouid, fetched_at: new Date().toISOString() }], "nickname");
  }
  async getMatchIds(ouid: string, matchType: number, maxAgeMs: number) {
    const q = `fc_match_list?select=match_ids&ouid=eq.${ouid}&match_type=eq.${matchType}` +
      `&fetched_at=gte.${this.since(maxAgeMs)}`;
    const rows = await (await this.rest(q)).json();
    return rows[0]?.match_ids ?? null;
  }
  async putMatchIds(ouid: string, matchType: number, ids: string[]) {
    await this.upsert(
      "fc_match_list",
      [{ ouid, match_type: matchType, match_ids: ids, fetched_at: new Date().toISOString() }],
      "ouid,match_type",
    );
  }
  async getMatches(ids: string[], maxAgeMs: number) {
    const out = new Map<string, MatchDetail>();
    if (!ids.length) return out;
    const q = `fc_match?select=raw&match_id=in.(${ids.join(",")})&fetched_at=gte.${this.since(maxAgeMs)}`;
    for (const r of await (await this.rest(q)).json()) out.set(r.raw.matchId, r.raw);
    return out;
  }
  async putMatches(ms: MatchDetail[]) {
    if (!ms.length) return;
    const t = new Date().toISOString();
    await this.upsert(
      "fc_match",
      ms.map((m) => ({ match_id: m.matchId, match_type: m.matchType, match_date: m.matchDate, raw: m, fetched_at: t })),
      "match_id",
    );
    // 메타 통계용 참가자 인덱스 (나중에 선수 픽률·승률 집계에 쓴다)
    const parts = ms.flatMap((m) =>
      m.matchInfo.map((mi) => ({
        match_id: m.matchId,
        ouid: mi.ouid,
        nickname: mi.nickname,
        match_type: m.matchType,
        match_date: m.matchDate,
        result: mi.matchDetail?.matchResult ?? null,
        division: mi.division ?? null,
      }))
    );
    await this.upsert("fc_match_participant", parts, "match_id,ouid");
  }
  async getPlayerNames(spIds: number[]) {
    const out = new Map<number, string>();
    if (!spIds.length) return out;
    const q = `fc_meta_player?select=spid,name&spid=in.(${spIds.join(",")})`;
    for (const r of await (await this.rest(q)).json()) out.set(r.spid, r.name);
    return out;
  }
  async getSeasonNames() {
    if (!this.seasonCache) {
      const rows = await (await this.rest("fc_meta_season?select=season_id,class_name")).json();
      this.seasonCache = new Map(rows.map((r: { season_id: number; class_name: string }) => [r.season_id, r.class_name]));
    }
    return this.seasonCache;
  }
  async getDistributions() {
    // 하루 한 번 다시 계산되므로 인스턴스 안에서 10분 캐시한다.
    if (!this.distCache || now() - this.distCache.t > 10 * 60_000) {
      const rows = await (await this.rest("fc_percentile?select=data&id=eq.latest")).json();
      this.distCache = { v: rows[0]?.data ?? null, t: now() };
    }
    return this.distCache.v;
  }
}
