// 넥슨 Open API 클라이언트. Deno(Edge Function)와 Node(로컬 개발) 양쪽에서 돈다.
import type { MatchDetail, MaxDivision } from "./types.ts";

export const NEXON_BASE = "https://open.api.nexon.com";

export class NexonError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export class NexonClient {
  private apiKey: string;
  private base: string;
  /** 호출 수와 429 재시도 수 (수집기가 속도 조절에 쓴다) */
  stats = { calls: 0, rateLimited: 0 };
  constructor(apiKey: string, base = NEXON_BASE) {
    this.apiKey = apiKey;
    this.base = base;
  }

  private async get<T>(path: string, query: Record<string, string | number> = {}): Promise<T> {
    const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]));
    const url = `${this.base}${path}${qs.size ? `?${qs}` : ""}`;
    // 호출 한도는 문서에 수치가 없고 429만 명시돼 있다 → 지수 백오프로 재시도.
    for (let attempt = 0; ; attempt++) {
      this.stats.calls++;
      const res = await fetch(url, { headers: { "x-nxopen-api-key": this.apiKey } });
      if (res.status === 429) this.stats.rateLimited++;
      if (res.ok) return await res.json() as T;
      const retryable = res.status === 429 || res.status >= 500;
      if (retryable && attempt < 3) {
        await res.body?.cancel();
        await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
        continue;
      }
      let code = "", message = res.statusText;
      try {
        const body = await res.json();
        code = body?.error?.name ?? "";
        message = body?.error?.message ?? message;
      } catch { /* 본문이 JSON이 아님 */ }
      throw new NexonError(res.status, code, message);
    }
  }

  /** 닉네임 → ouid. 없는 닉네임이면 null. */
  async ouid(nickname: string): Promise<string | null> {
    try {
      const r = await this.get<{ ouid: string }>("/fconline/v1/id", { nickname });
      return r.ouid;
    } catch (e) {
      // 없는 닉네임은 400(OPENAPI00004)으로 온다.
      if (e instanceof NexonError && e.status === 400) return null;
      throw e;
    }
  }

  basic(ouid: string) {
    return this.get<{ ouid: string; nickname: string; level: number }>("/fconline/v1/user/basic", { ouid });
  }

  maxDivision(ouid: string) {
    return this.get<MaxDivision[]>("/fconline/v1/user/maxdivision", { ouid });
  }

  /** matchtype 50 = 공식경기 */
  matchIds(ouid: string, matchtype = 50, limit = 20, offset = 0) {
    return this.get<string[]>("/fconline/v1/user/match", { ouid, matchtype, offset, limit });
  }

  matchDetail(matchid: string) {
    return this.get<MatchDetail>("/fconline/v1/match-detail", { matchid });
  }
}

/** 동시 실행 수를 제한한 map */
export async function pMap<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}
