"use strict";

const API = window.FC_CONFIG.apiUrl;
const LIMIT = 20;
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pct = (v) => (v === null || v === undefined ? "–" : `${Math.round(v * 100)}%`);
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
const CONTROLLER = { keyboard: "키보드", gamepad: "패드" };

// ---------- 화면 전환 ----------
const VIEWS = ["home", "loading", "message", "report"];
function show(view) {
  for (const v of VIEWS) $(`#${v}`).hidden = v !== view;
  $("#back").hidden = view === "home";
  document.body.dataset.view = view;
  window.scrollTo({ top: 0 });
}

// ---------- 최근 검색 (편의 기능이라 저장이 안 돼도 동작한다) ----------
const HKEY = "fc-scout-history";
function loadHistory() {
  try { return JSON.parse(localStorage.getItem(HKEY) || "[]"); } catch { return []; }
}
function saveHistory(h) {
  try { localStorage.setItem(HKEY, JSON.stringify(h)); } catch { /* 저장 불가 */ }
}
function renderHistory() {
  const h = loadHistory();
  $("#recent").hidden = h.length === 0;
  $("#recent ul").innerHTML = h.map((n) => `<li>
    <button class="go" type="button" data-n="${esc(n)}">${esc(n)}</button>
    <button class="icon del" type="button" data-del="${esc(n)}" aria-label="${esc(n)} 지우기">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
    </button></li>`).join("");
}
$("#recent").addEventListener("click", (e) => {
  const del = e.target.closest("[data-del]");
  if (del) {
    saveHistory(loadHistory().filter((x) => x !== del.dataset.del));
    return renderHistory();
  }
  const go_ = e.target.closest("[data-n]");
  if (go_) go(go_.dataset.n);
});

// ---------- 라우팅: ?n=닉네임 이면 리포트, 아니면 홈 ----------
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  const n = $("#q").value.trim();
  if (n) { $("#q").blur(); go(n); }
});
$("#back").addEventListener("click", () => {
  if (history.state?.inApp) history.back();
  else { history.replaceState(null, "", location.pathname); route(); }
});
window.addEventListener("popstate", route);

function go(nickname) {
  history.pushState({ inApp: true }, "", `?n=${encodeURIComponent(nickname)}`);
  route();
}
function route() {
  const n = new URLSearchParams(location.search).get("n");
  if (n) return run(n);
  document.title = "FC 스카우터";
  renderHistory();
  show("home");
}

let seq = 0;
async function run(nickname) {
  const my = ++seq;
  $("#loading-name").textContent = nickname;
  show("loading");
  try {
    const res = await fetch(`${API}?${new URLSearchParams({ nickname, limit: LIMIT })}`);
    const body = await res.json().catch(() => ({}));
    if (my !== seq) return;
    if (res.status === 404) return message("닉네임을 찾지 못했어요", `‘${esc(nickname)}’이(가) 맞는지 띄어쓰기까지 확인해 주세요.`);
    if (res.status === 503) return message("잠시 후 다시 시도해 주세요", "요청이 몰려서 넥슨 API가 잠깐 막혔어요.");
    if (!res.ok) return message("정보를 불러오지 못했어요", "잠시 후 다시 시도해 주세요.");
    saveHistory([body.nickname, ...loadHistory().filter((x) => x !== body.nickname)].slice(0, 8));
    render(body);
  } catch {
    if (my === seq) message("인터넷 연결을 확인해 주세요", "네트워크 오류로 정보를 불러오지 못했어요.");
  }
}

function message(title, text) {
  $("#message").innerHTML = `<h2>${title}</h2><p>${text}</p><button class="cta" type="button" id="retry">다른 닉네임 검색하기</button>`;
  $("#retry").onclick = () => { history.pushState({ inApp: true }, "", location.pathname); route(); $("#q").focus(); };
  show("message");
}

// ---------- 리포트 ----------
function render(d) {
  const r = d.report;
  document.title = `${d.nickname} · FC 스카우터`;
  const official = d.maxDivision.find((m) => m.matchType === 50);
  const sub = [esc(d.nickname), official ? DIVISIONS[official.division] : null, CONTROLLER[r.controller]]
    .filter(Boolean).join(" · ");
  const best = d.standing?.items.filter((i) => i.better !== 0).sort((a, b) => a.top - b.top)[0];
  const chipTexts = [
    ...(best && best.top <= 15 ? [`${best.label} 상위 ${best.top}%`] : []),
    ...r.tags.filter((t) => !CONTROLLER[t.key]).map((t) => t.label),
  ];
  const chips = chipTexts.slice(0, 3).map((t) => `<span class="chip">${esc(t)}</span>`).join("");

  const head = `<div class="head">
    <p class="sub">${sub}</p>
    <h1>${esc(r.headline)}</h1>
    ${chips ? `<div class="chips">${chips}</div>` : ""}
  </div>`;

  if (r.games === 0) {
    $("#report").innerHTML = head + `<div class="sec"><p class="sub">최근 공식경기를 하지 않았어요.</p></div>`;
    return show("report");
  }

  $("#report").innerHTML = [
    head,
    recordSec(r),
    standingSec(d.standing),
    r.tips.length ? sec("이렇게 막아보세요", `<ol class="tips">${r.tips.slice(0, 3).map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`) : "",
    numbersSec(r),
    formationSec(r),
    shotSec(r),
    timelineSec(r),
    playersSec(r),
    matchesSec(r),
  ].join("");
  show("report");
}

const sec = (title, body) => `<section class="sec"><h2>${title}</h2>${body}</section>`;

function recordSec(r) {
  const { win, draw, loss } = r.record;
  const total = win + draw + loss;
  const dots = [...r.recent].reverse().map((m) =>
    `<i class="${m.result === "승" ? "w" : m.result === "패" ? "l" : ""}" title="${esc(m.result)} ${esc(m.score)}"></i>`).join("");
  return sec(`최근 ${r.games}판`, `
    <div class="record"><span class="big">${win}승 ${draw}무 ${loss}패</span>
      ${total ? `<span class="rate">승률 ${Math.round((win / total) * 100)}%</span>` : ""}</div>
    <div class="dots" aria-label="오래된 경기부터 최근 경기 순 결과">${dots}</div>`);
}

function rankText(top) {
  return top <= 50 ? `상위 ${top}%` : `하위 ${Math.max(1, 101 - top)}%`;
}

function standingSec(st) {
  if (!st) return "";
  // 좋고 나쁨이 있는 지표만, 잘하는 것부터
  const items = st.items.filter((i) => i.better !== 0).sort((a, b) => a.top - b.top);
  if (!items.length) return "";
  const rows = items.slice(0, 6).map((i) => {
    const cls = i.top <= 30 ? "w-t" : i.top >= 70 ? "l-t" : "";
    const fill = Math.max(4, 101 - i.top);
    return `<li><span class="k">${esc(i.label)}</span>
      <span class="v ${cls}">${rankText(i.top)}<span class="meter"><i style="width:${fill}%"></i></span></span></li>`;
  }).join("");
  const note = st.sampleSize < 100 ? ` · 아직 표본이 적어요` : "";
  return sec(`${esc(st.tier)} 유저와 비교하면`, `
    <ul class="rows">${rows}</ul>
    <p class="sub note">같은 구간 ${st.sampleSize}명의 최근 경기와 비교했어요${note}</p>`);
}

function numbersSec(r) {
  const s = r.shooting;
  const rows = [
    ["평균 점유율", r.avgPossession === null ? "–" : `${Math.round(r.avgPossession)}%`],
    ["경기당 득점 · 실점", `${num(r.goalsFor / Math.max(r.analyzedGames, 1))} · ${num(r.goalsAgainst / Math.max(r.analyzedGames, 1))}`],
    ["경기당 슛", `${num(s.perGame)}개`],
    ["결정력", pct(s.conversion), "슛 대비 골"],
    ["박스 안 슛 비율", pct(s.inBoxShare)],
    ["스루패스 비율", pct(r.passing.throughShare), "전체 패스 중"],
  ];
  return sec("숫자로 보면", `<ul class="rows">${rows.map(([k, v, hint]) =>
    `<li><span class="k">${k}</span><span class="v">${v}${hint ? `<small>${hint}</small>` : ""}</span></li>`).join("")}</ul>`);
}

function pitchLines(w, h, full) {
  // 세로 피치, 위쪽이 상대 골대. 단위는 미터(가로 68m).
  const box = (y0, s) => `<rect x="13.84" y="${s > 0 ? y0 : y0 - 16.5}" width="40.32" height="16.5"/>
      <rect x="24.84" y="${s > 0 ? y0 : y0 - 5.5}" width="18.32" height="5.5"/>
      <path d="M 26.7 ${y0 + s * 16.5} A 9.15 9.15 0 0 ${s > 0 ? 0 : 1} 41.3 ${y0 + s * 16.5}"/>`;
  return `<rect x="0" y="0" width="${w}" height="${h}" rx="3" fill="var(--pitch)"/>
    <g fill="none" stroke="var(--pitch-line)" stroke-width="0.45">
      ${box(0, 1)}
      ${full ? `<line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}"/><circle cx="34" cy="${h / 2}" r="9.15"/>${box(h, -1)}`
             : `<path d="M 24.85 ${h} A 9.15 9.15 0 0 1 43.15 ${h}"/>`}
    </g>`;
}

function formationSec(r) {
  const f = r.formation;
  if (!f) return "";
  const W = 68, H = 105;
  const dots = f.positions.map((p) => {
    const [x, y] = POS_XY[p] ?? [0.5, 0.5];
    const cx = y * W, cy = (1 - x) * H;
    return `<circle cx="${cx}" cy="${cy}" r="3.4" fill="${p === 0 ? "var(--gray)" : "var(--blue)"}"/>
      <text x="${cx}" y="${cy + 7.8}" font-size="3.6" text-anchor="middle" fill="var(--text-2)" font-weight="600">${POS[p]}</text>`;
  }).join("");
  return sec("주로 쓰는 포메이션", `
    <p class="formation-label">${esc(f.label)}</p>
    <p class="sub">분석한 경기의 ${pct(f.share)}에서 썼어요</p>
    <div class="pitch-wrap"><svg class="pitch" viewBox="0 -1 68 111" role="img" aria-label="포메이션 ${esc(f.label)}">${pitchLines(W, H, true)}${dots}</svg></div>`);
}

function shotSec(r) {
  if (!r.shots.length) return "";
  const W = 68, H = 52.5;
  const fill = { 1: "var(--on)", 2: "var(--off)", 3: "var(--blue)" };
  const dots = [...r.shots].sort((a, b) => (a.result === 3) - (b.result === 3)).map((s) =>
    `<circle cx="${(s.y * W).toFixed(2)}" cy="${Math.min((1 - s.x) * 105, H - 1).toFixed(2)}" r="${s.result === 3 ? 1.4 : 1.1}" fill="${fill[s.result] ?? "var(--off)"}"><title>${s.minute}분</title></circle>`).join("");
  const s = r.shooting;
  return sec("슛은 여기서 쏴요", `
    <p class="sub">평균 ${num(s.avgDistanceM)}m 거리에서, 박스 안에서 ${pct(s.inBoxShare)}</p>
    <div class="pitch-wrap"><svg class="pitch" viewBox="0 0 68 52.5" role="img" aria-label="슛 위치">${pitchLines(W, H, false)}${dots}</svg></div>
    <div class="legend"><span><i style="background:var(--blue)"></i>골</span><span><i style="background:var(--on)"></i>유효슛</span><span><i style="background:var(--off)"></i>빗나감</span></div>`);
}

function timelineSec(r) {
  const tl = r.goalTimeline;
  if (!tl.some((b) => b.for || b.against)) return "";
  const max = Math.max(1, ...tl.flatMap((b) => [b.for, b.against]));
  const cols = tl.map((b) => `<div class="col" title="득점 ${b.for} · 실점 ${b.against}">
      <div class="bars"><div class="bar for" style="height:${(b.for / max) * 100}%"></div><div class="bar against" style="height:${(b.against / max) * 100}%"></div></div>
      <span class="lbl">${esc(b.label.replace("+", ""))}</span></div>`).join("");
  return sec("언제 넣고, 언제 먹을까요", `
    <div class="timeline">${cols}</div>
    <div class="legend"><span><i style="background:var(--blue)"></i>득점</span><span><i style="background:var(--red)"></i>실점</span></div>`);
}

function playersSec(r) {
  if (!r.keyPlayers.length) return "";
  return sec("조심해야 할 선수", `<ul class="rows">${r.keyPlayers.slice(0, 3).map((p) => `<li>
      <div class="main"><div class="name">${esc(p.name ?? `선수 #${p.spId}`)}</div>
        <div class="meta">${POS[p.position] ?? ""}${p.season ? ` · ${esc(p.season)}` : ""} · ${p.apps}경기</div></div>
      <span class="v">${p.goals}골 ${p.assists}도움<small>평점 ${num(p.rating)}</small></span></li>`).join("")}</ul>`);
}

function ago(iso) {
  // matchDate는 시간대 표기가 없다. UTC로 가정한다(docs/api-notes.md 참고).
  const m = Math.round((Date.now() - new Date(iso.endsWith("Z") ? iso : iso + "Z").getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 0)}분 전`;
  if (m < 1440) return `${Math.round(m / 60)}시간 전`;
  return `${Math.round(m / 1440)}일 전`;
}

function matchesSec(r) {
  const cls = { 승: "w-t", 패: "l-t", 무: "d-t" };
  return sec("최근 경기", `<ul class="rows">${r.recent.slice(0, 5).map((m) => `<li>
      <a class="main" href="?n=${encodeURIComponent(m.opponent)}" data-n="${esc(m.opponent)}">
        <div class="name">vs ${esc(m.opponent)}</div><div class="meta">${ago(m.date)}${m.forfeit ? " · 몰수" : ""}</div></a>
      <span class="v ${cls[m.result] ?? ""}">${esc(m.result)} ${esc(m.score)}</span></li>`).join("")}</ul>`);
}
$("#report").addEventListener("click", (e) => {
  const a = e.target.closest("a[data-n]");
  if (!a || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  go(a.dataset.n);
});

route();
