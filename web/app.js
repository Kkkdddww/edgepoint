"use strict";

const API = window.FC_CONFIG.apiUrl;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (v, d = 0) => (v === null || v === undefined ? "–" : `${(v * 100).toFixed(d)}%`);
const num = (v, d = 1) => (v === null || v === undefined ? "–" : Number(v).toFixed(d));

const DIVISIONS = {
  800: "슈퍼 챔피언스", 900: "챔피언스", 1000: "슈퍼 챌린지", 1100: "챌린저1", 1200: "챌린저2", 1300: "챌린저3",
  1700: "마스터1", 1800: "마스터2", 1900: "마스터3", 2000: "월드클래스1", 2100: "월드클래스2", 2200: "월드클래스3",
  2300: "프로1", 2400: "프로2", 2500: "프로3", 2600: "세미프로1", 2700: "세미프로2", 2800: "세미프로3",
  2900: "유망주1", 3000: "유망주2", 3100: "유망주3",
};
const POS = ["GK", "SW", "RWB", "RB", "RCB", "CB", "LCB", "LB", "LWB", "RDM", "CDM", "LDM", "RM", "RCM", "CM", "LCM", "LM",
  "RAM", "CAM", "LAM", "RF", "CF", "LF", "RW", "RS", "ST", "LS", "LW", "SUB"];
// supabase/functions/_shared/codes.ts의 POSITION_XY와 같은 값 (x: 우리 골대→상대 골대, y: 왼쪽→오른쪽)
const POS_XY = {
  0: [0.05, 0.5], 1: [0.15, 0.5], 2: [0.32, 0.9], 3: [0.22, 0.88], 4: [0.2, 0.65], 5: [0.2, 0.5],
  6: [0.2, 0.35], 7: [0.22, 0.12], 8: [0.32, 0.1], 9: [0.38, 0.65], 10: [0.38, 0.5], 11: [0.38, 0.35],
  12: [0.55, 0.88], 13: [0.5, 0.65], 14: [0.5, 0.5], 15: [0.5, 0.35], 16: [0.55, 0.12],
  17: [0.66, 0.7], 18: [0.66, 0.5], 19: [0.66, 0.3], 20: [0.8, 0.68], 21: [0.8, 0.5], 22: [0.8, 0.32],
  23: [0.82, 0.88], 24: [0.88, 0.62], 25: [0.88, 0.5], 26: [0.88, 0.38], 27: [0.82, 0.12],
};
const posColor = (p) => (p === 0 ? "#ffd166" : p <= 8 ? "#5fa8ff" : p <= 19 ? "#3ddc84" : "#ff6b6b");

// ---------- 검색 기록 (편의 기능이라 실패해도 무시) ----------
const HKEY = "fc-scout-history";
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch { return []; }
}
function pushHistory(n) {
  try {
    const h = [n, ...loadHistory().filter((x) => x !== n)].slice(0, 8);
    localStorage.setItem(HKEY, JSON.stringify(h));
  } catch { /* 저장 불가 환경 */ }
}
function renderHistory() {
  const h = loadHistory();
  $("#history").innerHTML = h.map((n) => `<li><button type="button" data-n="${esc(n)}">${esc(n)}</button></li>`).join("");
}
$("#history").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-n]");
  if (b) go(b.dataset.n);
});

// ---------- 검색 흐름 ----------
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  const n = $("#q").value.trim();
  if (n) go(n);
});
window.addEventListener("popstate", () => fromUrl(false));

function go(nickname) {
  const url = new URL(location.href);
  url.searchParams.set("n", nickname);
  history.pushState(null, "", url);
  run(nickname);
}
function fromUrl() {
  const n = new URL(location.href).searchParams.get("n");
  if (n) { $("#q").value = n; run(n); } else showIntro();
}
function showIntro() {
  $("#intro").hidden = false; $("#status").hidden = true; $("#report").hidden = true;
  document.title = "FC 스카우터 — 상대 전력 분석";
  renderHistory();
}
function showStatus(html) {
  $("#intro").hidden = true; $("#report").hidden = true;
  $("#status").hidden = false; $("#status").innerHTML = html;
}

let seq = 0;
async function run(nickname) {
  const my = ++seq;
  $("#q").value = nickname;
  showStatus(`<div class="spinner"></div><p><b>${esc(nickname)}</b> 최근 경기 불러오는 중…</p>`);
  try {
    const qs = new URLSearchParams({ nickname, limit: $("#limit").value });
    const res = await fetch(`${API}?${qs}`);
    const body = await res.json().catch(() => ({}));
    if (my !== seq) return;
    if (res.status === 404) return showStatus(`<p>“${esc(nickname)}” 닉네임을 찾을 수 없습니다. 띄어쓰기·대소문자를 확인해 주세요.</p>`);
    if (res.status === 503) return showStatus("<p>요청이 몰려 넥슨 API가 잠시 막혔습니다. 몇 초 뒤 다시 시도해 주세요.</p>");
    if (!res.ok) return showStatus("<p>데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</p>");
    pushHistory(body.nickname);
    render(body);
  } catch {
    if (my === seq) showStatus("<p>네트워크 오류가 났습니다. 연결을 확인해 주세요.</p>");
  }
}

// ---------- 렌더링 ----------
function render(d) {
  const r = d.report;
  document.title = `${d.nickname} 상대 분석 — FC 스카우터`;
  $("#intro").hidden = true; $("#status").hidden = true;
  const el = $("#report");
  el.hidden = false;

  if (r.games === 0) {
    el.innerHTML = heroCard(d) + `<section class="card span-2"><p class="empty">최근 공식경기 기록이 없습니다.</p></section>`;
    return;
  }
  el.innerHTML = [
    heroCard(d),
    styleCard(r),
    statsCard(r),
    formationCard(r),
    shotMapCard(r),
    timelineCard(r),
    playersCard(r),
    matchesCard(r),
    `<p class="meta-line span-2">${r.games}판 중 ${r.analyzedGames}판 분석 · ${d.meta.ms}ms</p>`,
  ].join("");
}

function heroCard(d) {
  const r = d.report;
  const { win, draw, loss } = r.record;
  const total = win + draw + loss;
  const official = d.maxDivision.find((m) => m.matchType === 50);
  const div = official ? `최고 ${DIVISIONS[official.division] ?? official.division}` : "공식경기 등급 없음";
  const strip = r.recent.slice(0, 20).map((m) => {
    const c = m.result === "승" ? "w" : m.result === "무" ? "d" : "l";
    return `<span class="${c}" title="${esc(m.score)} vs ${esc(m.opponent)}">${esc(m.result)}</span>`;
  }).join("");
  return `<section class="card span-2 hero">
    <div class="who">
      <h1>${esc(d.nickname)}</h1>
      <p>Lv.${d.level ?? "?"} · ${esc(div)}${r.controller ? ` · ${r.controller === "keyboard" ? "키보드" : r.controller === "gamepad" ? "패드" : esc(r.controller)}` : ""}</p>
      ${strip ? `<div class="form-strip" aria-label="최근 결과">${strip}</div>` : ""}
    </div>
    ${total ? `<div class="record">
      <div class="rate">${Math.round((win / total) * 100)}%</div>
      <div class="wdl"><b class="w">${win}승</b> <b class="d">${draw}무</b> <b class="l">${loss}패</b><br>득 ${r.goalsFor} · 실 ${r.goalsAgainst}</div>
    </div>` : ""}
  </section>`;
}

function styleCard(r) {
  const tags = r.tags.map((t, i) => `<span class="tag${i < 2 ? " hot" : ""}">${esc(t.label)}</span>`).join("");
  const tips = r.tips.map((t) => `<li>${esc(t)}</li>`).join("");
  return `<section class="card span-2">
    <h2>한눈에 보는 성향</h2>
    ${tags ? `<div class="tags">${tags}</div>` : `<p class="empty">뚜렷한 특징이 없는 밸런스형입니다.</p>`}
    ${tips ? `<ul class="tips">${tips}</ul>` : ""}
  </section>`;
}

function statsCard(r) {
  const s = r.shooting, p = r.passing;
  const items = [
    [num(r.avgPossession, 0) + (r.avgPossession === null ? "" : "%"), "평균 점유율"],
    [num(s.perGame), "경기당 슛"],
    [pct(s.onTargetRate), "유효슛률"],
    [pct(s.conversion), "결정력 (골/슛)"],
    [pct(s.inBoxShare), "박스 안 슛 비율"],
    [pct(p.throughShare), "스루패스 비율"],
    [pct(p.successRate), "패스 성공률"],
    [num(r.conceding.shotsPerGame), "경기당 허용 슛"],
    [pct(r.defence.tackleRate), "태클 성공률"],
  ];
  return `<section class="card">
    <h2>주요 지표 (${r.analyzedGames}판 평균)</h2>
    <div class="stats">${items.map(([v, k]) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`).join("")}</div>
  </section>`;
}

function pitchLines(w, h, full) {
  // 세로 피치. 위쪽이 상대 골대. 단위는 미터(가로 68m).
  const box = (y0, dir) => {
    const s = dir; // 1: 위에서 아래로, -1: 아래에서 위로
    return `<rect x="13.84" y="${s > 0 ? y0 : y0 - 16.5}" width="40.32" height="16.5"/>
      <rect x="24.84" y="${s > 0 ? y0 : y0 - 5.5}" width="18.32" height="5.5"/>
      <circle cx="34" cy="${y0 + s * 11}" r="0.4" fill="var(--pitch-line)"/>
      <path d="M 26.7 ${y0 + s * 16.5} A 9.15 9.15 0 0 ${s > 0 ? 0 : 1} 41.3 ${y0 + s * 16.5}"/>`;
  };
  return `<rect x="0" y="0" width="${w}" height="${h}" fill="var(--pitch)" stroke="none"/>
    <g fill="none" stroke="var(--pitch-line)" stroke-width="0.35">
      <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}"/>
      ${box(0.5, 1)}
      <rect x="30.34" y="-1.5" width="7.32" height="2" />
      ${full ? `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}"/><circle cx="34" cy="${h / 2}" r="9.15"/>${box(h - 0.5, -1)}`
             : `<path d="M 24.85 ${h} A 9.15 9.15 0 0 1 43.15 ${h}"/>`}
    </g>`;
}

function formationCard(r) {
  const f = r.formation;
  if (!f) return `<section class="card"><h2>주 포메이션</h2><p class="empty">선발 정보가 없습니다.</p></section>`;
  const W = 68, H = 105;
  const dots = f.positions.map((p) => {
    const [x, y] = POS_XY[p] ?? [0.5, 0.5];
    const cx = y * W, cy = (1 - x) * H;
    return `<g><circle cx="${cx}" cy="${cy}" r="3.6" fill="${posColor(p)}" stroke="#0b1210" stroke-width="0.6"/>
      <text x="${cx}" y="${cy + 7.6}" font-size="3.4" text-anchor="middle" fill="#e8f0ec" font-weight="700">${POS[p]}</text></g>`;
  }).join("");
  return `<section class="card">
    <h2>주 포메이션 · <b style="color:var(--text);font-size:16px">${esc(f.label)}</b> (${pct(f.share)} 사용)</h2>
    <svg class="pitch" viewBox="-2 -3 72 111" role="img" aria-label="포메이션 ${esc(f.label)}">${pitchLines(W, H, true)}${dots}</svg>
  </section>`;
}

function shotMapCard(r) {
  const W = 68, H = 52.5;
  const color = { 1: "var(--on)", 2: "var(--off)", 3: "var(--goal)" };
  // 골이 위에 오도록 그린다. 하프라인 너머 슛은 아래 가장자리에 붙인다.
  const dots = [...r.shots].sort((a, b) => (a.result === 3) - (b.result === 3)).map((s) => {
    const cx = s.y * W;
    const cy = Math.min((1 - s.x) * 105, H - 1);
    return `<circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${s.result === 3 ? 1.3 : 1}" fill="${color[s.result] ?? "var(--off)"}" fill-opacity="${s.result === 3 ? 1 : 0.8}" stroke="#0b1210" stroke-width="0.25"><title>${s.minute}분</title></circle>`;
  }).join("");
  return `<section class="card">
    <h2>슛 위치 (${r.shots.length}개) · 평균 거리 ${num(r.shooting.avgDistanceM)}m</h2>
    <svg class="pitch" viewBox="-2 -3 72 56.5" role="img" aria-label="슛 위치 지도">${pitchLines(W, H, false)}${dots}</svg>
    <div class="legend"><span><i style="background:var(--goal)"></i>골</span><span><i style="background:var(--on)"></i>유효슛</span><span><i style="background:var(--off)"></i>빗나감</span>
      <span>헤더 ${pct(r.shooting.headerShare)} · 프리킥 ${r.shooting.freekickShots} · PK ${r.shooting.penaltyShots}</span></div>
  </section>`;
}

function timelineCard(r) {
  const tl = r.goalTimeline;
  const max = Math.max(1, ...tl.flatMap((b) => [b.for, b.against]));
  const cols = tl.map((b) => `<div class="col">
      <div class="n"><span class="w">${b.for}</span>/<span class="l">${b.against}</span></div>
      <div class="bars"><div class="bar for" style="height:${(b.for / max) * 100}%"></div><div class="bar against" style="height:${(b.against / max) * 100}%"></div></div>
      <div class="lbl">${esc(b.label)}</div></div>`).join("");
  return `<section class="card">
    <h2>시간대별 <span class="w">득점</span> / <span class="l">실점</span></h2>
    <div class="timeline">${cols}</div>
  </section>`;
}

function playersCard(r) {
  if (!r.keyPlayers.length) return "";
  const li = r.keyPlayers.map((p) => `<li>
      <span class="pos" style="color:${posColor(p.position)}">${POS[p.position] ?? "?"}</span>
      <div><div class="name">${esc(p.name ?? `선수 #${p.spId}`)}</div><div class="season">${esc(p.season ?? "")}</div></div>
      <div class="num">${p.goals}골 ${p.assists}도움<br>평점 ${num(p.rating)} · ${p.apps}경기</div></li>`).join("");
  return `<section class="card"><h2>경계할 선수</h2><ul class="players">${li}</ul></section>`;
}

function ago(iso) {
  // API의 matchDate는 시간대 표기가 없는 UTC 시각이다.
  const t = new Date(iso.endsWith("Z") ? iso : iso + "Z").getTime();
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `${Math.max(m, 0)}분 전`;
  if (m < 1440) return `${Math.round(m / 60)}시간 전`;
  return `${Math.round(m / 1440)}일 전`;
}

function matchesCard(r) {
  const li = r.recent.slice(0, 10).map((m) => {
    const c = m.result === "승" ? "w" : m.result === "무" ? "d" : "l";
    return `<li><span class="res ${c}">${esc(m.result)}</span><span class="score">${esc(m.score)}</span>
      <span class="opp">vs <a href="?n=${encodeURIComponent(m.opponent)}" data-n="${esc(m.opponent)}">${esc(m.opponent)}</a>${m.forfeit ? " · 몰수" : ""}</span>
      <span class="when">${ago(m.date)}</span></li>`;
  }).join("");
  return `<section class="card"><h2>최근 경기</h2><ul class="matches">${li}</ul></section>`;
}
$("#report").addEventListener("click", (e) => {
  const a = e.target.closest("a[data-n]");
  if (!a || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  go(a.dataset.n);
  window.scrollTo({ top: 0 });
});

fromUrl();
