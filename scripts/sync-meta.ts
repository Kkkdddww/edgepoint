// 넥슨 정적 메타데이터(선수명·시즌)를 Supabase 테이블에 올린다. 시즌 업데이트 때마다 다시 돌린다.
//   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node --experimental-strip-types scripts/sync-meta.ts
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 필요");
const META = "https://open.api.nexon.com/static/fconline/meta";

async function upsert(table: string, rows: unknown[], onConflict: string) {
  const res = await fetch(`${url}/rest/v1/${table}?on_conflict=${onConflict}`, {
    method: "POST",
    headers: {
      apikey: key!,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`${table} ${res.status}: ${await res.text()}`);
}

const seasons: { seasonId: number; className: string; seasonImg: string }[] =
  await (await fetch(`${META}/seasonid.json`)).json();
await upsert("fc_meta_season", seasons.map((s) => ({
  season_id: s.seasonId, class_name: s.className, season_img: s.seasonImg,
})), "season_id");
console.log(`seasons: ${seasons.length}`);

const players: { id: number; name: string }[] = await (await fetch(`${META}/spid.json`)).json();
for (let i = 0; i < players.length; i += 5000) {
  await upsert("fc_meta_player", players.slice(i, i + 5000).map((p) => ({ spid: p.id, name: p.name })), "spid");
  process.stdout.write(`\rplayers: ${Math.min(i + 5000, players.length)}/${players.length}`);
}
console.log();
