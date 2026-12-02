// 로컬 수집용 저장소: data/matches/<matchId>.json, data/players.jsonl
import { appendFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { MatchSink, VisitedPlayer } from "../supabase/functions/_shared/collect.ts";
import type { MatchDetail } from "../supabase/functions/_shared/types.ts";

export class FileSink implements MatchSink {
  dir: string;
  constructor(dir = "data") {
    this.dir = dir;
  }
  async init() {
    await mkdir(join(this.dir, "matches"), { recursive: true });
  }
  async getMatches(ids: string[]) {
    const out = new Map<string, MatchDetail>();
    for (const id of ids) {
      const p = join(this.dir, "matches", `${id}.json`);
      if (existsSync(p)) out.set(id, JSON.parse(await readFile(p, "utf8")));
    }
    return out;
  }
  async putMatches(ms: MatchDetail[]) {
    await Promise.all(ms.map((m) => writeFile(join(this.dir, "matches", `${m.matchId}.json`), JSON.stringify(m))));
  }
  async addVisited(v: VisitedPlayer) {
    await appendFile(join(this.dir, "players.jsonl"), JSON.stringify(v) + "\n");
  }
  async visited(): Promise<VisitedPlayer[]> {
    const p = join(this.dir, "players.jsonl");
    if (!existsSync(p)) return [];
    return (await readFile(p, "utf8")).split("\n").filter(Boolean).map((l) => JSON.parse(l));
  }
}
