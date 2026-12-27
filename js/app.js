// Tiga Negara: Semenanjung — interface. Screens, HUD, seat panel, dialogs. All game rules live in js/game/.
import { loadIndex, loadScenario, loadMap, loadJSON, decodeMap } from "./data.js";
import { Game } from "./game/engine.js";
import * as R from "./game/rules.js";
import { MapView, mix } from "./render/map.js";
import { Terrain, Sparks } from "./render/gl.js";
import { marchFx, clashFx, flipFx, pulseFx, drawMiniMap, miniMapHit } from "./render/fx.js";
import { Stage } from "./render/stage.js";
import { EventScene } from "./render/scene.js";
import { partyColor, partyInk, partyLogoSVG } from "./logos.js";
import { EVENT, TERRAIN_NAME, BOND_NAME, bondsOf } from "./game/history.js";
import { REL } from "./game/relations.js";
import { ISSUE, SILENT, SILENT_WHY } from "./game/issues.js";
import { LANGS, getLang, setLang, preferredLang, pathLang, setNames, t as T, tn as TN, tk, say, pname, pfull, blocName, stateName, unitName, devName, dateLabel, manifestoName } from "./i18n.js";
import { helpHTML, UNIT_ICON } from "./ui/help.js";
import { Tour } from "./ui/tour.js";
import { sound } from "./audio.js";
import { asset } from "./assets.js";
import { track, trackReturn } from "./track.js";
import { countPlayers } from "./players.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => Math.round(n).toLocaleString("en-MY");
const rm = (n) => `RM${fmt(n)}k`;
const pct = (n) => `${(Math.round(n * 10) / 10).toFixed(1)}%`;
const SAVE_KEY = "tiga-negara-save-v1";
const ANIM_KEY = "tiga-negara-anim", GFX_KEY = "tiga-negara-gfx";
const ANIM_SPEED = { on: 1, fast: 2.2, off: 0, rec: 0.1 };   // rec: only by URL, for recording footage at a tenth of the speed
const ETH = { M: "Malay", C: "Chinese", I: "Indian", A: "Orang Asli", O: "Other" };

let avatarSVG = (p, o = {}) => {
  const s = o.size || 64, c = o.bg || "#2a4d8f";
  const ini = esc((p.name || "?").split(/\s+/).filter((w) => !/^(bin|binti|a\/l|a\/p|haji|dr|dato)$/i.test(w)).slice(0, 2).map((w) => w[0]).join("").toUpperCase());
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="${c}" stroke="#c9a45c" stroke-width="3"/><text x="50" y="62" font-family="Georgia,serif" font-size="34" text-anchor="middle" fill="#fff">${ini}</text></svg>`;
};
let logoFiles = new Set();

const app = { index: null, game: null, geo: null, view: null, lens: "control", sel: null, mode: null, selUnits: new Set(), difficulty: 1, rules: "real", gmode: "history", step: 3, preview: null, newsOpen: true, anim: "on", busy: false, nums: {} };
window.__app = app;

// ------------------------------------------------------------------ small render helpers
const N = (s) => s;      // marks text that is translated where it is shown
// an MP's four ratings, as short labels
const STAT = { kar: N("CHA"), tad: N("ADM"), str: N("STR"), set: N("LOY") };
const dl = (g, turn = g.s.turn) => { const k = g.s.month0 + turn; return dateLabel(k % 12, g.s.year0 + Math.floor(k / 12)); };
const scTitle = (s) => tk(`${s.id}.title`, s.title.split("·")[1]?.trim() || s.title);
const scBlurb = (s) => tk(`${s.id}.blurb`, s.blurb);
const scPM = (s, pm) => tk(`${s.id}.pm`, pm);
const edate = (g, e) => (e.t != null ? dl(g, e.t) : e.date);
const langSeg = () => `<div class="seg lang-seg">${LANGS.map((l) => `<button data-act="lang" data-l="${l.id}" aria-pressed="${getLang() === l.id}" title="${esc(l.name)}">${esc(l.label)}</button>`).join("")}</div>`;
function logo(code, size = 20) {
  if (logoFiles.has(code)) return `<span class="logo"><img src="${esc(asset(`assets/logos/${code}.svg`))}" width="${size}" height="${size}" alt=""></span>`;
  return `<span class="logo" title="${esc(pname(code))}">${partyLogoSVG(code, size)}</span>`;
}
const ptag = (p, size = 18) => `<span class="party-tag">${logo(p, size)}${esc(pname(p))}</span>`;
function avatar(g, idx, party, size = 56) {
  const p = g.person(idx);
  return `<span class="ava">${avatarSVG({ id: p.id, name: p.name, sex: p.sex, ethnicity: ETH[p.eth] || "Other", age: g.ageNow(p), party, year: g.year() }, { size, bg: partyColor(party), ring: true })}</span>`;
}
const statRow = (lab, v, title) => `<div class="stat-row" title="${esc(title)}"><span>${lab}</span><div class="bar"><i style="width:${v}%"></i></div><span class="num">${v}</span></div>`;
function toast(msg, bad = false) {
  const t = $("#toast");
  t.textContent = msg; t.classList.toggle("bad", bad); t.hidden = false;
  sound.play(bad ? "bad" : "note");
  replay(t);
  clearTimeout(toast.h); toast.h = setTimeout(() => (t.hidden = true), 3200);
}
// restart an element's CSS entrance animation
function replay(el) { if (!el) return; el.style.animation = "none"; void el.offsetWidth; el.style.animation = ""; }
function modal(html, { wide = false, onClose = null } = {}) {
  const m = $("#modal"), card = m.querySelector(".modal-card");
  const fresh = !modal.open;
  card.classList.toggle("wide", wide);
  card.innerHTML = html;
  m.hidden = false;
  modal.open = true;
  modal.onClose = onClose;
  card.scrollTop = 0;
  card.querySelector('.tabs [aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  if (fresh) { replay(m); replay(card); sound.play("page"); }
}
function closeModal() {
  const m = $("#modal");
  if (!modal.open) return;
  m.hidden = true; modal.open = false;
  clearInterval(modal.timer); cancelAnimationFrame(modal.raf); modal.timer = modal.raf = 0;
  const f = modal.onClose; modal.onClose = null;
  if (f) f();
  // a first game: once the opening card is out of the way, the guided tour begins
  if (app.pendingTour && app.game) setTimeout(() => { if (app.pendingTour && !modal.open && app.game && !tour.active) { app.pendingTour = false; startGameTour(); } }, 60);
}
// ---- animation settings and small helpers
function setAnim(mode) {
  app.anim = ANIM_SPEED[mode] === undefined ? "on" : mode;
  if (app.anim !== "rec") try { localStorage.setItem(ANIM_KEY, app.anim); } catch { /* ignore */ }
  if (app.view) app.view.speed = ANIM_SPEED[app.anim];
  if (app.sparks) app.sparks.speed = ANIM_SPEED[app.anim];
  document.body.classList.toggle("anim-off", app.anim === "off");
}
// Rich graphics: WebGL terrain and sea under the map, and sparks over it. Simple: the plain 2D map.
function setGfx(mode) {
  const v = app.view;
  app.gfx = mode === "simple" ? "simple" : "rich";
  if (app.gfx === "rich" && !v.gl) {
    try {
      if (!app.terrain || app.terrain.lost) app.terrain = new Terrain($("#map-gl"));
      $("#map-gl").hidden = false; v.attachGL(app.terrain);
    } catch (e) { console.warn("WebGL unavailable: simple graphics", e); app.gfx = "simple"; }
  }
  if (app.gfx === "rich" && !app.sparks) { try { app.sparks = new Sparks($("#sparks")); } catch (e) { console.warn("no sparks", e); } }
  if (app.gfx === "simple") { v.detachGL(); app.sparks?.clear(); }
  if (app.sparks) app.sparks.speed = ANIM_SPEED[app.anim];
  v.sparks = app.gfx === "rich" ? app.sparks || null : null;
  $("#sparks").hidden = !v.sparks;
  try { if (mode) localStorage.setItem(GFX_KEY, app.gfx); } catch { /* ignore */ }
}
// fireworks over the screen in the winners' colours
function celebrate(colors, n = 6) {
  const s = app.view.sparks;
  if (!s || !animOn()) return;
  for (let i = 0; i < n; i++) setTimeout(() => sound.play("pop"), i * 280 + 900);
  for (let i = 0; i < n; i++) s.firework(innerWidth * (0.12 + 0.76 * Math.random()), innerHeight * (0.12 + 0.3 * Math.random()), colors, { delay: i * 280 + Math.random() * 120, scale: innerWidth < 600 ? 0.7 : 1 });
}
const animOn = () => ANIM_SPEED[app.anim] > 0;
const wait = (ms) => new Promise((r) => setTimeout(r, animOn() ? ms / ANIM_SPEED[app.anim] : 0));
function beginBusy() { app.busy = true; app.view.skipAll = false; document.body.classList.add("busy"); }
function endBusy() { app.busy = false; app.view.skipAll = false; document.body.classList.remove("busy"); }
function skipAnim() { app.view.skipFx(); app.stage?.finish(); app.scene?.finish(); app.bt?.next?.(); }
function screenIn() {
  const el = $("#screen").firstElementChild;
  if (!el) return;
  el.classList.add("screen-in");
  el.querySelectorAll(".scn, .pty").forEach((c, i) => c.style.setProperty("--i", Math.min(i, 16)));
  $("#screen").scrollTop = 0;
}
function monthBanner(text) {
  sound.play("month");
  if (!animOn()) return;
  document.querySelector(".month-banner")?.remove();
  const el = document.createElement("div");
  el.className = "month-banner"; el.innerHTML = `<span>${esc(text)}</span>`;
  document.body.appendChild(el);
  el.addEventListener("animationend", (e) => { if (e.target === el) el.remove(); });
  setTimeout(() => el.remove(), 2600);
}
// numbers in the top bar roll to their new value
function rollNumbers() {
  document.querySelectorAll("#topbar [data-roll]").forEach((el) => {
    const key = el.dataset.roll, to = Number(el.dataset.v), from = app.nums[key];
    app.nums[key] = to;
    const show = (v) => (el.textContent = el.dataset.fmt === "rm" ? rm(v) : fmt(v));
    if (from === undefined || from === to || !animOn()) return show(to);
    const t0 = performance.now(), dur = 520 / ANIM_SPEED[app.anim];
    el.classList.add(to > from ? "up" : "down");
    const step = (now) => {
      if (!el.isConnected) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      show(from + (to - from) * e);
      if (p < 1) requestAnimationFrame(step); else el.classList.remove("up", "down");
    };
    show(from); requestAnimationFrame(step);
  });
}
function seatFx(code, text, color) { if (code && app.view.onScreen(code, 0)) app.view.addFx(pulseFx(app.view, code, { text, color })); }
const demoBar = (demo) => `<div class="stack">${R.COMMUNITIES.map((c, i) => `<i style="width:${demo[i]}%;background:${c.color}" title="${T(c.name)} ${demo[i]}%"></i>`).join("")}</div>
  <div class="legend-row">${R.COMMUNITIES.map((c, i) => (demo[i] >= 0.5 ? `<span><i class="sw" style="background:${c.color}"></i>${T(c.name)} <b>${demo[i] < 10 ? demo[i].toFixed(1) : Math.round(demo[i])}%</b></span>` : "")).join("")}</div>`;
const unitIcons = (types) => types.map((t) => `<span title="${esc(unitName(t).main)}">${UNIT_ICON[t] || "•"}</span>`).join("");

// ------------------------------------------------------------------ map colouring
const CONTEST_COL = ["#e8c56a", "#3f8fb5", "#e08a2e", "#c0392b"];   // unopposed, straight, three-cornered, more
const LENSES = [
  { id: "contests", name: N("Contests"), camp: true },
  { id: "control", name: N("Control") }, { id: "bloc", name: N("Coalitions") }, { id: "support", name: N("My support") }, { id: "culaan", name: N("Culaan") },
  { id: "community", name: N("Communities") }, { id: "dev", name: N("Development") }, { id: "stategov", name: N("State governments") },
  { id: "type", name: N("Urban / rural") },
];
// culaan: the canvasser's colours for a seat that is safe, in play, or out of reach
const SHADE = { putih: "#efe6cf", kelabu: "#8f979f", hitam: "#23272d" };
const SHADE_NAME = { putih: N("Putih"), kelabu: N("Kelabu"), hitam: N("Hitam") };
// coalition colours for the Gabungan lens; a party that stands alone keeps its own colour
const COAL_COL = { PERIKATAN: "#2b4aa8", BN: "#1c2f8c", SF: "#b33a3a", HAK: "#7a5bb5", APU: "#2e9b4f", GR: "#e0861f", BA: "#13908c", PR: "#e0861f", PH: "#d7262e", GS: "#1f8a3c", PN: "#17847f", GTA: "#8b5a2b" };
const blocColor = (b) => COAL_COL[b] || partyColor(b);
function fillFor(g, code) {
  const st = g.st(code), seat = g.seat(code);
  switch (app.lens) {
    case "support": { const v = st.sup[g.s.player] || 0; return mix("#1b2733", partyColor(g.s.player), Math.min(1, v / 60)); }
    case "culaan": return SHADE[g.standing(code, g.s.player).shade];
    case "bloc": return mix("#1b2733", blocColor(g.blocOf(st.owner)), 0.66 + Math.min(0.34, (st.sup[st.owner] || 0) / 160));
    case "contests": { const l = g.contests(code); return l.length ? CONTEST_COL[Math.min(3, l.length - 1)] : "#2a3440"; }
    case "community": { const i = seat.demo.indexOf(Math.max(...seat.demo)); return mix("#27313b", R.COMMUNITIES[i].color, Math.min(1, 0.25 + (seat.demo[i] - 35) / 60)); }
    case "dev": { const d = st.dev[0] + st.dev[1] + st.dev[2]; return mix("#232d38", "#e8c56a", d / 15); }
    case "stategov": { const gov = g.govOf(seat.state); return gov?.lead ? partyColor(gov.lead) : "#55606b"; }
    case "type": return { urban: "#c98a4a", semi: "#8f9a5a", rural: "#3f7a4f" }[seat.cls];
    default: return mix("#1b2733", partyColor(st.owner), 0.62 + Math.min(0.38, (st.sup[st.owner] || 0) / 160));
  }
}
function legendHTML(g) {
  if (app.lens === "bloc") {
    const by = {};
    for (const [p, n] of Object.entries(g.seatCounts())) { const b = g.blocOf(p); (by[b] ||= { n: 0, ps: [] }).n += n; by[b].ps.push(p); }
    return Object.entries(by).sort((a, b) => b[1].n - a[1].n).map(([b, x]) => `<span title="${esc(x.ps.map(pname).join(" · "))}"><i class="sw" style="background:${blocColor(b)}"></i>${esc(x.ps.length > 1 || b !== x.ps[0] ? blocName(b) : pname(b))} <b>${x.n}</b>${x.ps.length > 1 ? `<em class="muted">${x.ps.map((p) => logo(p, 13)).join("")}</em>` : ""}</span>`).join("");
  }
  if (app.lens === "contests") { const k = g.s.camp?.kinds || {}; return [[N("Won unopposed"), k.unopposed], [N("Straight fight"), k.straight], [N("Three-cornered fight"), k.three], [N("Multi-cornered fight"), k.multi]].map(([n, v], i) => `<span><i class="sw" style="background:${CONTEST_COL[i]}"></i>${T(n)} <b>${v || 0}</b></span>`).join("") + (app.bg?.length ? `<span>🚩 ${T("Battlegrounds")} <b>${app.bg.length}</b></span>` : ""); }
  if (app.lens === "community") return R.COMMUNITIES.map((c) => `<span><i class="sw" style="background:${c.color}"></i>${T(c.name)}</span>`).join("");
  if (app.lens === "type") return [[N("Urban"), "#c98a4a"], [N("Semi-urban"), "#8f9a5a"], [N("Rural"), "#3f7a4f"]].map(([n, c]) => `<span><i class="sw" style="background:${c}"></i>${T(n)}</span>`).join("");
  if (app.lens === "dev") return `<span><i class="sw" style="background:#232d38"></i>${T("Undeveloped")}</span><span><i class="sw" style="background:#e8c56a"></i>${T("Fully developed")}</span>`;
  if (app.lens === "support") return `<span><i class="sw" style="background:#1b2733"></i>${T("No support")}</span><span><i class="sw" style="background:${partyColor(g.s.player)}"></i>${T("60% or more for {party}", { party: esc(pname(g.s.player)) })}</span>`;
  if (app.lens === "culaan") return `<span><i class="sw" style="background:${SHADE.putih}"></i>${T("Putih: you lead by 10 points or more")}</span><span><i class="sw" style="background:${SHADE.kelabu}"></i>${T("Kelabu: within 10 points either way")}</span><span><i class="sw" style="background:${SHADE.hitam}"></i>${T("Hitam: you trail by 10 or more")}</span>`;
  const counts = app.lens === "stategov" ? Object.values(g.s.stateGov).reduce((a, x) => ((a[x.lead] = (a[x.lead] || 0) + 1), a), {}) : g.seatCounts();
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<span><i class="sw" style="background:${partyColor(p)}"></i>${esc(pname(p))} <b>${n}</b></span>`).join("");
}
function bindMap(g) {
  const v = app.view;
  v.fill = (c) => fillFor(g, c);
  v.label = (c) => { const st = g.st(c); return { name: g.seat(c).name, color: partyColor(st.owner), ink: partyInk(st.owner), units: st.units.length || "", star: st.owner === g.s.player, flag: !!app.bgSet?.has(c) }; };
  v.invalidate();
}

// ------------------------------------------------------------------ title and setup screens
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch { return false; } }
// A published page (/en/, /ms/, /zh/, /ta/) arrives with its title screen and the text below it already in the
// HTML, written by scripts/build_pages.mjs, so it reads without JavaScript and search engines see it. The game
// keeps that page as it is and only adds what depends on this browser (the Continue button, sound, full screen).
const LANDING = (() => { const el = document.querySelector("#screen [data-landing]"); return el ? { html: $("#screen").innerHTML, lang: el.dataset.landing } : null; })();
function titleExtras() {
  // a row of its own, with its height kept free in the page, so that nothing moves when it fills in
  const box = $("#screen [data-title-extras]");
  if (!box) return;
  box.innerHTML = `${hasSave() ? `<button class="btn gold" data-act="continue">${T("Continue")}</button>` : ""}${sndBtn()}${fs.can ? `<button class="btn" data-act="fullscreen" aria-pressed="${fs.on}" title="${fs.on ? T("Exit full screen (F)") : T("Full screen (F)")}">${fsLabel()}</button>` : ""}`;
}
function showTitle() {
  sound.setMood("calm"); sound.setTheme(null);
  if (tour.active) tour.end(false);
  app.pendingTour = false;
  app.game = null; document.body.classList.remove("opening"); hud(false); app.screen = showTitle;
  if (LANDING && LANDING.lang === getLang()) {
    if (!$("#screen [data-landing]")) $("#screen").innerHTML = LANDING.html;
    titleExtras();
    return;
  }
  $("#screen").innerHTML = `<div class="title-wrap"><div class="title-card">
    <div class="title-seal">三</div>
    <div class="kicker">${T("Semenanjung Malaysia · 1955 – 2022")}</div>
    <h1>Tiga Negara</h1>
    <div class="sub">${T("Three Kingdoms of the Peninsula")}</div>
    <div class="rule"></div>
    <div class="lang-row">${langSeg()}</div>
    <p>${T("A grand strategy game in the tradition of <i>Romance of the Three Kingdoms</i>, played on the real parliamentary seats of Peninsular Malaysia. Choose a general election, take charge of a real party with its real candidates, build up your seats, raise your <i>jentera</i> and go <i>turun padang</i> from constituency to constituency, then fight the campaign when the rakyat are called to vote. One round is one to three months, as you choose; the rakyat vote for their state governments and for Parliament in turn, every two and a half years.")}</p>
    <div class="title-actions">
      <button class="btn gold" data-act="new">${T("New game")}</button>
      ${hasSave() ? `<button class="btn" data-act="continue">${T("Continue")}</button>` : ""}
      <button class="btn" data-act="help">${T("How to play")}</button>
      ${sndBtn()}
      ${fs.can ? `<button class="btn" data-act="fullscreen" aria-pressed="${fs.on}" title="${fs.on ? T("Exit full screen (F)") : T("Full screen (F)")}">${fsLabel()}</button>` : ""}
    </div>
    <div class="foot-note">${T("A civic-education project built on open data: election results and boundaries from the Malaysian Election Corpus (electiondata.my), electoral-roll composition from TindakMalaysia, household income from DOSM (data.gov.my). Portraits are cartoons, emblems are simplified redrawings, and everything after the opening month is fiction.")}</div>
  </div></div>`;
}
function showScenarios() {
  app.screen = showScenarios;
  $("#screen").innerHTML = `<div class="setup"><div class="setup-head"><div><div class="kicker">${T("Step 1 of 2")}</div><h1>${T("Choose your election")}</h1></div><button class="btn" data-act="title">${T("Back")}</button></div>
    <div class="scn-grid">${app.index.scenarios.map((s) => {
      const top = Object.entries(s.won).slice(0, 6);
      return `<button class="scn panel" data-act="scenario" data-id="${s.id}">
        <div class="yr">${s.year}</div><div class="ttl">${esc(scTitle(s))}</div>
        <div class="blurb">${esc(scBlurb(s))}</div>
        <div class="stack">${top.map(([p, n]) => `<i style="width:${(n * 100) / s.seats}%;background:${partyColor(p)}" title="${esc(pname(p))} ${n}"></i>`).join("")}</div>
        <div class="meta"><span>${T("{n} seats", { n: s.seats })} · PRU ${Number(s.id.slice(3)) || "1955"}</span><span>${esc(scPM(s, s.pm).split(/[,，(（]/)[0].trim())}</span></div></button>`;
    }).join("")}</div></div>`;
  setupTour("elections", [{ target: () => $(".scn-grid .scn"), pad: 6, title: T("Choose an election"), doneLabel: T("Got it"),
    body: T("Each card is a real general election, from 1955 to 2022. The game opens the month after polling day, with every seat held by the candidate who really won it and every state government as it was.") }]);
}
const rulesNote = (r = app.rules) => (r === "real"
  ? T("Seats change hands only at elections and by-elections, or when an MP crosses the floor. Turun padang wins you support for polling day.")
  : T("A seat falls at once when turun padang leaves you {n} points ahead, as a province falls to an army.", { n: R.FLIP_MARGIN }));
const paceSeg = (cur) => `<div class="seg">${[1, 2, 3].map((n) => `<button data-act="pace" data-n="${n}" aria-pressed="${cur === n}">${n === 1 ? T("1 month") : T("{n} months", { n })}</button>`).join("")}</div>`;
const endLabel = (g) => g.step > 1 ? T("Next {n} months", { n: g.step }) : T("End month");
const gmodeNote = (m = app.gmode) => (m === "history"
  ? T("Real events arrive when their conditions are met, politicians keep their real loyalties and rivalries, and a party's flag travels only as far as it really does: PAS struggles in the cities, the DAP in the kampung.")
  : T("No scripted history, no old loyalties, and any party can win anywhere."));
function difficultyOf(g, p) {
  const n = g.seatsOf(p).length, total = g.codes.length;
  const fed = g.s.federal.lead === p || g.s.federal.partners.includes(p);
  const score = n / total + (fed ? 0.25 : 0) + (g.s.federal.lead === p ? 0.2 : 0);
  return score > 0.55 ? 1 : score > 0.3 ? 2 : score > 0.14 ? 3 : score > 0.05 ? 4 : 5;
}
async function showParties(id) {
  if (app.screen?.id !== id) track("election_selected", { e: id });
  app.screen = Object.assign(() => showParties(id), { id });
  $("#screen").innerHTML = `<div class="setup"><p class="muted">${T("Opening the returns…")}</p></div>`;
  const sc = await loadScenario(id), map = await loadMap(sc.delim);
  setNames(sc);
  const first = Object.keys(sc.parties).find((p) => sc.parties[p].won && p !== "BEBAS");
  const g = new Game(sc, map, null, { player: first });
  app.preview = { id, g };
  app.geo = decodeMap(map); app.view.setGeo(app.geo); bindMap(g);
  const parties = Object.entries(sc.parties).filter(([p, m]) => m.won && p !== "BEBAS").sort((a, b) => b[1].won - a[1].won);
  $("#screen").innerHTML = `<div class="setup"><div class="setup-head"><div><div class="kicker">${T("Step 2 of 2")} · ${sc.year} · ${esc(scTitle(sc))}</div><h1>${T("Choose your party")}</h1></div><button class="btn" data-act="new">${T("Back")}</button></div>
    <p class="note" style="max-width:900px;margin:0 0 10px">${esc(scBlurb(sc))} ${T("The game opens the month after polling day, with every seat held by the candidate who really won it. Prime Minister: <b>{pm}</b>.", { pm: esc(scPM(sc, sc.federal.pm)) })}</p>
    <div class="setup-opts"><span class="kicker">${T("Rivals")}</span><div class="seg">${[N("Gentle"), N("Standard"), N("Ruthless")].map((n, i) => `<button data-act="difficulty" data-d="${i}" aria-pressed="${app.difficulty === i}">${T(n)}</button>`).join("")}</div>
      <span class="muted">${sc.demoEstimated ? T("Community figures for this era are estimates.") : esc(T(sc.demoSource))}</span></div>
    <div class="setup-opts"><span class="kicker">${T("Rules")}</span><div class="seg">${[["real", N("Realistic")], ["classic", N("Three Kingdoms")]].map(([k, n]) => `<button data-act="rules" data-r="${k}" aria-pressed="${app.rules === k}">${T(n)}</button>`).join("")}</div>
      <span class="muted" id="rules-note">${rulesNote()}</span></div>
    <div class="setup-opts"><span class="kicker">${T("History")}</span><div class="seg">${[["history", N("As it happened")], ["free", N("Free play")]].map(([k, n]) => `<button data-act="gmode" data-r="${k}" aria-pressed="${app.gmode === k}">${T(n)}</button>`).join("")}</div>
      <span class="muted" id="gmode-note">${gmodeNote()}</span></div>
    <div class="setup-opts"><span class="kicker">${T("Pace")}</span>${paceSeg(app.step)}<span class="muted">${T("Months per turn. Polling day and nomination day still fall in their own month.")}</span></div>
    <div class="party-grid">${parties.map(([p, m]) => {
      const ld = g.leaderOf(p), mp = ld.i, per = g.person(mp), d = difficultyOf(g, p);
      const bloc = g.blocOf(p), states = Object.entries(g.s.stateGov).filter(([, x]) => x.lead === p).map(([s]) => s);
      const fed = g.s.federal.lead === p ? T("Leads the federal government") : g.s.federal.partners.includes(p) ? T("In the federal government") : T("Opposition");
      const full = pfull(p), alt = getLang() === "en" ? m.bm : m.en;
      return `<button class="pty panel" style="--accent:${partyColor(p)}" data-act="start" data-id="${id}" data-party="${esc(p)}">
        ${logo(p, 56)}<div><div class="nm">${esc(pname(p))}</div><div class="full">${esc(full)}${alt && alt !== full ? ` · ${esc(alt)}` : ""}</div>
        <div class="row"><span class="chip">${TN(m.won, "<b>1</b> seat", "<b>{n}</b> seats")}</span>${bloc !== p ? `<span class="chip">${esc(blocName(bloc))}</span>` : `<span class="chip">${T("Stands alone")}</span>`}<span class="chip">${fed}</span></div>
        ${states.length ? `<div class="row note">${T("Governs {states}", { states: esc(states.map(stateName).join(", ")) })}</div>` : ""}
        <div class="leader">${avatar(g, mp, p, 38)}<span><b>${esc(per.ballot)}</b><br><span class="muted">${esc(T(ld.title))} · ${ld.seat ? esc(g.seat(ld.seat).name) : T("not in Parliament")}</span></span></div>
        <div class="row"><span class="muted">${T("Challenge")}</span> <span class="diff">${"★".repeat(d)}${"☆".repeat(5 - d)}</span></div></div></button>`;
    }).join("")}</div></div>`;
  setupTour("parties", [
    { target: () => $(".party-grid .pty"), pad: 6, title: T("Choose your party"),
      body: T("Any party that won a seat that year, led by its real leader. More stars mean a harder start: a small opposition party is a long climb.") },
    { target: () => $('[data-act="rules"]')?.closest(".setup-opts"), title: T("Rules"),
      body: T("<b>Realistic</b>: seats change hands only when the rakyat vote, or when an MP crosses the floor. <b>Three Kingdoms</b>: a successful turun padang can also take a seat at once.") },
    { target: () => $('[data-act="difficulty"]')?.closest(".setup-opts"), title: T("Rivals"), doneLabel: T("Got it"),
      body: T("How hard the computer-run parties play. Then pick a party to begin.") },
  ]);
}
// The real election the player picked, as an election night: every seat's real winner and margin, and,
// where the seat existed at the election before, who held it then, so the real gains show as gains.
async function historicNight(g, sc) {
  const k = app.index.scenarios.findIndex((x) => x.id === sc.id), prevMeta = k > 0 ? app.index.scenarios[k - 1] : null;
  let prevHolder = new Map();
  if (prevMeta) {
    try {
      const prev = await loadScenario(prevMeta.id), norm = (x) => x.toUpperCase().replace(/[^A-Z]/g, "");
      const byName = new Map(Object.values(prev.seats).map((st) => [`${st.state}|${norm(st.name)}`, st.res.find((r) => r[4])?.[1]]));
      for (const c of g.codes) { const h = byName.get(`${g.seat(c).state}|${norm(g.seat(c).name)}`); if (h) prevHolder.set(c, h); }
    } catch (e) { console.warn("previous election unavailable", e); }
  }
  const results = [], changes = [], deposits = {};
  for (const c of g.codes) {
    const res = g.seat(c).res.slice().sort((a, b) => (b[2] || 0) - (a[2] || 0));
    const win = res.find((r) => r[4]) || res[0], second = res.find((r) => r !== win);
    const margin = win[2] ? win[3] - (second?.[3] || 0) : 100;
    const from = prevHolder.get(c) || win[1];
    results.push({ c, party: win[1], from, pct: win[3] || 100, margin });
    if (from !== win[1]) changes.push({ c, from, to: win[1], pct: win[3], margin });
    for (const r of res) if (r !== win && r[1] !== "BEBAS" && r[3] >= 2 && r[3] < R.DEPOSIT_SHARE) deposits[r[1]] = (deposits[r[1]] || 0) + 1;
  }
  const after = g.seatCounts(), f = g.s.federal, seats = [f.lead, ...f.partners].reduce((a, q) => a + (after[q] || 0), 0);
  const before = prevMeta ? { ...prevMeta.won } : {};
  // a tsunami: the biggest party of the last Parliament is thrown out of government, or loses a quarter of its seats
  const top = Object.keys(before).sort((a, b) => before[b] - before[a])[0];
  const tsunami = !!top && (![f.lead, ...f.partners].includes(top) || (after[top] || 0) <= before[top] * 0.75);
  return { type: "national", historic: true, date: dateLabel(Number(sc.date.slice(5, 7)) - 1, sc.year), before, after, changes, results, deposits,
    gov: { lead: f.lead, partners: f.partners.slice(), seats, majority: seats * 2 > g.codes.length, hung: false }, total: g.codes.length, wave: false, tsunami };
}
async function startGame(id, party) {
  track("game_start", { e: id, p: party, r: app.rules, m: app.gmode });
  const sc = await loadScenario(id), map = await loadMap(sc.delim);
  setNames(sc);
  app.game = new Game(sc, map, null, { player: party, difficulty: app.difficulty, rules: app.rules, mode: app.gmode, step: app.step, seed: (Date.now() % 2147483647) | 0 });
  enterGame(map);
  const g = app.game, night = await historicNight(g, sc);
  // polling day: the map goes dark, and the count fills it in seat by seat
  if (animOn()) for (const c of g.codes) app.view.held.set(c, { fill: "#27323f", label: { ...app.view.label(c), color: "#3a4655", ink: "#cfd6de", units: "", star: false } });
  app.view.invalidate();
  document.body.classList.add("opening"); // keep the result a surprise until the count is done
  modal(`<div class="modal-head"><div><div class="kicker">${esc(night.date)} · ${T("Polling day")}</div><h2>${T("The rakyat have voted")}</h2></div></div>
    <div class="modal-body help"><p>${esc(scBlurb(sc))}</p>
    <p>${T("The polls have closed in {n} seats across the Peninsula. Tonight the count comes in, seat by seat. When it is done, you take charge of <b>{party}</b>.", { n: g.codes.length, party: esc(pfull(party)) })}</p></div>
    <div class="modal-foot"><button class="btn gold" data-act="watch-count">${T("Watch the count")}</button></div>`);
  app.opening = { g, night, party };
}
function openingCount() {
  const o = app.opening; if (!o) return;
  app.opening = null;
  closeModal();
  electionNight(o.g, o.night, () => takeTheField(o.g, o.party));
}
function takeTheField(g, party) {
  document.body.classList.remove("opening");
  if (app.game !== g) return;
  const sc = g.sc, hq = g.strongholdOf(party);
  selectSeat(hq, true);
  modal(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))}</div><h2>${T("{party} takes the field", { party: esc(pname(party)) })}</h2></div></div>
    <div class="modal-body help">
    <p>${T("You lead <b>{party}</b> with <b>{n}</b> of {total} peninsular seats. Your stronghold is <b>{seat}</b>.", { party: esc(pfull(party)), n: g.seatsOf(party).length, total: g.codes.length, seat: esc(g.seat(hq).name) })}</p>
    <ul><li>${T("Each month you have <b>action points</b> to develop seats, raise jentera, hold ceramah, win over rival MPs and go turun padang in neighbouring seats.")}</li>
    <li>${g.s.rules === "real" ? T("A successful turun padang swings voters towards you. Seats change hands at elections and by-elections, or when an MP crosses the floor.") : T("A successful turun padang swings voters. Lead a rival by {n} points and the seat falls to you at once.", { n: R.FLIP_MARGIN })}</li>
    <li>${T("State elections come in <b>{a}</b>. The general election is due by <b>{b}</b>, sooner if the Prime Minister dissolves Parliament. Lead the federal government to win.", { a: esc(dl(g, 30)), b: esc(dl(g, 60)) })}</li></ul></div>
    <div class="modal-foot"><button class="btn" data-act="help">${T("How to play")}</button>${tourSeen("game") ? `<button class="btn" data-act="tour">${T("Guided tour")}</button>` : ""}<button class="btn gold" data-act="close">${T("Begin")}</button></div>`);
  app.pendingTour = !tourSeen("game");
}
function enterGame(map) {
  app.screen = null;
  $("#screen").innerHTML = "";
  app.geo = decodeMap(map); app.view.userMoved = false;
  $("#seat-panel").hidden = true; app.sheet = "half"; hud(true); syncPad();
  app.view.setGeo(app.geo); bindMap(app.game);
  app.sel = null; app.mode = null; app.selUnits.clear(); app.lens = "control"; app.nums = {}; endBusy();
  hud(true); refresh();
  if (animOn()) { const c = document.createElement("div"); c.className = "curtain"; document.body.appendChild(c); c.addEventListener("animationend", () => c.remove()); setTimeout(() => c.remove(), 1500); }
}
function hud(on) { for (const id of ["#topbar", "#news", "#lens-dock", "#legend", "#bottombar", "#mapctl"]) $(id).hidden = !on; if (!on) document.body.classList.remove("lens-open"); if (!on) { $("#seat-panel").hidden = true; $("#mode-banner").hidden = true; } }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(app.game.s)); } catch { /* storage full or blocked */ } }
async function continueGame() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    const sc = await loadScenario(s.scenario), map = await loadMap(sc.delim);
    setNames(sc);
    app.game = new Game(sc, map, s);
    enterGame(map);
    toast(T("Welcome back. {date}.", { date: dl(app.game) }));
    if (app.game.s.camp?.desk) nominationDay(app.game, refresh);
  } catch (e) { console.error(e); toast(T("That save could not be loaded."), true); }
}

// ------------------------------------------------------------------ HUD
// the music under the game: kompang in a campaign, the gamelan otherwise
const moodFor = () => (app.game?.s.camp ? "campaign" : "calm");
function refresh() {
  sound.setMood(moodFor()); sound.setTheme(app.game?.s.player);
  const g = app.game;
  if (!g) return;
  app.bg = g.s.camp && !g.s.camp.desk ? g.battlegrounds() : [];
  app.bgSet = new Set(app.bg.map((x) => x.c));
  app.view.pulse = app.bgSet.size > 0;
  renderTopbar(); renderNews(); renderLens(); renderSeat(); app.view.invalidate();
}
// ------------------------------------------------------------ the campaign period: focus, battlegrounds, countdown
const daysLeft = (g) => (R.CAMPAIGN.weeks - g.s.camp.week + 1) * 7;
const FOCUS = {
  economy: { icon: "🛒", name: N("Bread and butter"), text: N("Prices, jobs and wages. Strongest in the towns, weakest in the kampung.") },
  pledges: { icon: "🏗️", name: N("Local pledges"), text: N("Roads, clinics and clean water, promised in the states your party governs.") },
  online: { icon: "📱", name: N("Online war room"), text: N("Cyber troopers and short videos: a small lift in every seat you contest.") },
  debate: { icon: "📺", name: N("The TV debate"), text: N("Your leader goes on live television. Win, and your whole coalition lifts; stumble, and it sags.") },
};
function campChips(g) {
  if (g.s.camp.desk) return "";
  const f = g.focusOf(g.s.player), F = f && FOCUS[f.id], n = app.bg?.length || 0;
  return `<div class="camp-chips"><button class="camp-chip focus-chip ${f ? "" : "todo"}" data-act="focus" title="${T("This week's campaign focus")}">${F ? F.icon : "🎯"}<span class="chip-lab">${F ? esc(T(F.name)) : T("Pick a focus")}</span></button>
    <button class="camp-chip bg-chip" data-act="battlegrounds" title="${T("Battleground seats: a projected margin under {n} points", { n: R.CAMPAIGN.battleground })}">🚩<b class="num">${n}</b><span class="chip-lab">${T("Battlegrounds")}</span></button></div>`;
}
function focusHTML(g) {
  const me = g.s.player, camp = g.s.camp, cur = g.focusOf(me), funds = g.s.parties[me].funds, L = g.leaderOf(me);
  const meta = (o) => o.id === "debate" ? T("{name} · chance of winning {n}%", { name: esc(L ? g.person(L.i).name : pname(me)), n: Math.round(o.chance * 100) })
    : o.off ? T("You govern no state where you are in a contest.")
    : (o.id === "economy" ? T("{n} town and mixed seats", { n: o.n }) : TN(o.n, "1 seat", "{n} seats")) + " · " + (o.cost ? rm(o.cost) : T("Free"));
  return `<div class="modal-head"><div><div class="kicker">${T("Campaign · week {w} of {n}", { w: camp.week, n: R.CAMPAIGN.weeks })} · ${T("{n} days to polling day", { n: daysLeft(g) })}</div><h2>${T("This week's campaign focus")}</h2></div></div>
    <div class="modal-body">
      <p>${cur ? T("This week your campaign leads on: {x}.", { x: `<b>${FOCUS[cur.id].icon} ${esc(T(FOCUS[cur.id].name))}</b>` }) : T("Pick what your campaign leads on this week. Your rivals are choosing theirs too. One a week.")}</p>
      <div class="choices focus-choices">${g.focusOptions(me).map((o) => { const F = FOCUS[o.id], dis = cur || o.off || funds < o.cost;
        return `<button class="choice focus-choice${cur?.id === o.id ? " picked" : ""}" data-act="focus-pick" data-f="${o.id}" ${dis ? "disabled" : ""}><span class="fc-icon">${F.icon}</span><span class="fc-main"><b>${esc(T(F.name))}</b><span>${esc(T(F.text))}</span><span class="fc-meta">${meta(o)}</span></span></button>`; }).join("")}</div>
    </div>
    <div class="modal-foot"><button class="btn ${cur ? "gold" : ""}" data-act="close">${cur ? T("Back to the campaign") : T("Decide later")}</button></div>`;
}
function focusPick(g, next) {
  const camp = g.s.camp;
  if (!camp || camp.desk || g.focusOf(g.s.player)) return next?.();
  modal(focusHTML(g), { wide: true, onClose: next });
}
function rivalFocus(g, week) {
  const me = g.s.player, f = g.s.camp.focus || {};
  const list = Object.keys(f).filter((p) => p !== me && f[p].w === week && g.s.parties[p]).sort((a, b) => g.campSeats(b).length - g.campSeats(a).length).slice(0, 6);
  if (!list.length) return "";
  return `<div class="section">${T("What your rivals campaigned on")}</div><div class="rival-focus">${list.map((p) => { const F = FOCUS[f[p].id]; return `<span>${ptag(p, 16)} ${F.icon} ${esc(T(F.name))}${f[p].id === "debate" ? ` <em class="${f[p].won ? "good" : "bad"}">${f[p].won ? T("won") : T("lost")}</em>` : ""}</span>`; }).join("")}</div>`;
}
function battlegroundHTML(g) {
  const me = g.s.player, list = app.bg || [];
  return `<div class="modal-head"><div><div class="kicker">${T("Campaign · week {w} of {n}", { w: g.s.camp.week, n: R.CAMPAIGN.weeks })}</div><h2>🚩 ${T("Battleground seats")}</h2></div></div>
    <div class="modal-body"><p>${T("Seats where the top two are projected within {n} points of each other. A few days' work can tip them either way.", { n: R.CAMPAIGN.battleground })}</p>
      ${list.length ? `<table class="t hot"><tr><th>${T("Seat")}</th><th>${T("Leading")}</th><th class="r">${T("Margin")}</th></tr>${list.map((x) => `<tr data-act="goto" data-seat="${x.c}" class="${x.party === me ? "me" : x.second === me ? "near" : ""}"><td>${esc(g.seat(x.c).name)} <span class="muted">${esc(stateName(g.seat(x.c).state))}</span></td><td>${ptag(x.party, 16)} <span class="muted">${T("over")}</span> ${ptag(x.second, 16)}</td><td class="r num">${x.margin.toFixed(1)}</td></tr>`).join("")}</table>` : `<p class="note">${T("No seat is that close right now.")}</p>`}</div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${T("Back to the campaign")}</button></div>`;
}
function renderTopbar() {
  const g = app.game, p = g.s.player, P = g.s.parties[p], inc = g.income(p), counts = g.seatCounts(), ne = g.nextElection();
  const max = g.maxAP(p), proj = g.projected(p);
  $("#topbar").innerHTML = `<button class="brand" data-act="menu" title="${T("Menu")}"><span class="brand-emblem">三</span><span class="brand-text">Tiga Negara</span></button>
    <button class="tb-party" data-act="party" title="${T("Party headquarters")}">${logo(p, 26)}<span class="nm">${esc(pname(p))}</span></button>
    <div class="yields" data-act="yields">
      <span class="yield" title="${T("Party funds. Monthly: seats {a}, state governments {b}, federal government {c}, jentera {d}, upkeep −{e}", { a: rm(inc.seats + inc.base), b: rm(inc.state), c: rm(inc.federal), d: rm(inc.units), e: rm(inc.upkeep) })}"><span class="lab">${T("Funds")}</span><span class="val" data-roll="funds" data-fmt="rm" data-v="${Math.round(P.funds)}">${rm(P.funds)}</span><span class="sub ${inc.net >= 0 ? "good" : "bad"}">${inc.net >= 0 ? "+" : "−"}${fmt(Math.abs(inc.net))}</span></span>
      <span class="yield" title="${T("Influence: spent on winning over MPs and on pacts")}"><span class="lab">${T("Influence")}</span><span class="val" data-roll="inf" data-v="${Math.round(P.inf)}">${fmt(P.inf)}</span></span>
      <span class="yield seats-yield" title="${T("Seats held in the Peninsula")}"><span class="lab">${T("Seats")}</span><span class="val" data-roll="seats" data-v="${counts[p] || 0}">${counts[p] || 0}</span><span class="sub muted">/ ${g.codes.length}</span></span>
      <span class="yield ap-yield" title="${T("Action points left this month")}"><span class="lab">${T("Actions")}</span><span class="ap-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < P.ap ? (i >= (app.nums.ap ?? 99) ? "gain" : "") : i < (app.nums.ap ?? 0) ? "off spent" : "off"}"></i>`).join("")}</span></span>
      <span class="yield hide-m" title="${T("Culaan: the seats you would win if the rakyat voted today")}"><span class="lab">${T("Culaan")}</span><span class="val" data-roll="proj" data-v="${proj}">${proj}</span></span>
    </div><div class="spacer"></div>
    ${g.s.camp ? `${campChips(g)}<div class="turn camp-turn"><b>${esc(dl(g))}</b><br><span class="soon"><span class="long">${T("Week {w} of {n}", { w: g.s.camp.week, n: R.CAMPAIGN.weeks })} · </span><span class="countdown" title="${T("Days to polling day")}">${T("{n} days to polling day", { n: `<b class="num">${daysLeft(g)}</b>` })}</span></span></div>` : `<div class="turn"><b>${esc(dl(g))}</b><br><span class="${ne.in <= 6 ? "soon" : ""}"><span class="long">${ne.called ? TN(ne.in, "Parliament dissolved: polling day in 1 month", "Parliament dissolved: polling day in {n} months") : ne.type === "national" ? TN(ne.in, "General election due in 1 month", "General election due in {n} months") : TN(ne.in, "State elections in 1 month", "State elections in {n} months")}</span><span class="short">${ne.called ? T("Polling day in {n} mo", { n: ne.in }) : ne.type === "national" ? T("General election in {n} mo", { n: ne.in }) : T("State polls in {n} mo", { n: ne.in })}</span></span></div>`}
    <span class="turn-ap" title="${T("Action points left this month")}"><span class="lab">${T("Actions")}</span><span class="ap-pips">${Array.from({ length: max }, (_, i) => `<i class="${i < P.ap ? "" : "off"}"></i>`).join("")}</span></span>
    <div class="tb-buttons"><button class="btn" data-act="auto" title="${T("Let your organising secretary spend the remaining action points on defence and development")}">${T("Delegate")}</button>
      ${fs.can ? `<button class="btn hide-m fs-icon" data-act="fullscreen" aria-pressed="${fs.on}" title="${fs.on ? T("Exit full screen (F)") : T("Full screen (F)")}">${FS_ICON(fs.on)}</button>` : ""}
      ${sndBtn("hide-m fs-icon snd-icon")}
      <button class="btn hide-m" data-act="help" title="${T("How to play")}">?</button>
      <button class="btn only-m" data-act="news-modal" title="${T("News")}">${T("News")}</button>
      ${g.s.camp ? `<button class="btn gold camp-end" data-act="end" title="${T("End the campaign week (E)")}">${g.s.camp.week < R.CAMPAIGN.weeks ? T("End week") : T("To the polls")}</button>` : `<button class="btn gold" data-act="end" title="${T("End the month (E)")}">${endLabel(g)}</button>`}</div>`;
  renderBottombar();
  document.body.classList.toggle("campaign", !!g.s.camp);
  const date = dl(g);
  if (app.nums.date !== undefined && app.nums.date !== date) $("#topbar .turn b")?.classList.add("tick");
  app.nums.date = date; app.nums.ap = P.ap;
  rollNumbers();
}
// ---- phones held upright: the main buttons sit at the bottom, in reach of a thumb
const BB_ICON = {
  hq: '<path d="M4 20V9l8-5 8 5v11M9 20v-6h6v6M3 20h18"/>',
  map: '<path d="M12 3 3 8l9 5 9-5-9-5zM3 12.5l9 5 9-5M3 17l9 5 9-5"/>',
  news: '<path d="M5 5h11v14H6a2 2 0 0 1-2-2V5zM16 9h3v8a2 2 0 0 1-2 2M8 9h5M8 12.5h5M8 16h3"/>',
  auto: '<path d="M9 4h6v3H9zM7 5.5H5.5V20h13V5.5H17M8.5 13.5l2.5 2.5 4.5-5"/>',
  end: '<path d="M6 5l8 7-8 7zM17 5v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  next: '<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
};
const bbIcon = (k) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${BB_ICON[k]}</svg>`;
function renderBottombar() {
  const g = app.game, camp = g.s.camp, me = g.s.player, P = g.s.parties[me];
  const lens = LENSES.find((l) => l.id === app.lens) || LENSES[1];
  const end = camp ? (camp.week < R.CAMPAIGN.weeks ? T("End week") : T("To the polls")) : g.step > 1 ? T("{n} months", { n: g.step }) : T("End month");   // short: the icon says "next"
  $("#bottombar").innerHTML = `<button class="bb-btn" data-act="party">${bbIcon("hq")}<span>${T("HQ")}</span></button>
    <button class="bb-btn" data-act="lens-menu" aria-expanded="${document.body.classList.contains("lens-open")}">${bbIcon("map")}<span>${T(lens.name)}</span></button>
    <button class="bb-btn" data-act="news-modal">${bbIcon("news")}<span>${T("News")}</span></button>
    <button class="bb-btn" data-act="auto">${bbIcon("auto")}<span>${T("Delegate")}</span></button>
    <button class="bb-btn end ${camp ? "camp-end" : ""}" data-act="end">${bbIcon("end")}<span>${end}</span>${P.ap > 0 ? `<i class="bb-ap num" title="${T("Action points left this month")}">${P.ap}</i>` : ""}</button>`;
  if (!$("#mapctl").innerHTML) $("#mapctl").innerHTML = `<button data-act="zoom-in" aria-label="${T("Zoom in")}">${bbIcon("plus")}</button><button data-act="zoom-out" aria-label="${T("Zoom out")}">${bbIcon("minus")}</button>
    <button data-act="zoom-home" aria-label="${T("Whole map")}">${bbIcon("fit")}</button><button data-act="next-ready" aria-label="${T("Next seat with units ready")}">${bbIcon("next")}</button>`;
}
// the next seat of yours with jentera that have not acted, nearest the front first
function nextReady() {
  const g = app.game, me = g.s.player;
  const list = g.seatsOf(me).filter((c) => g.st(c).units.some((u) => u.p === me && !u.moved))
    .sort((a, b) => (g.hostileNeighbours(me, b).length > 0) - (g.hostileNeighbours(me, a).length > 0) || a.localeCompare(b));
  if (!list.length) return toast(T("No units ready to march."), true);
  selectSeat(list[(list.indexOf(app.sel) + 1) % list.length], true);
}
function renderNews() {
  const g = app.game, el = $("#news");
  el.classList.toggle("collapsed", !app.newsOpen);
  const items = g.s.log.slice(-40).reverse();
  // wide screens carry a standing summary above the news: the House, and who runs each state
  const counts = g.seatCounts(), me = g.s.player, total = g.codes.length, maj = Math.floor(total / 2) + 1;
  const govSet = new Set(g.s.federal ? g.govParties() : []);
  const ps = Object.keys(counts).filter((p) => counts[p] > 0).sort((a, b) => govSet.has(b) - govSet.has(a) || counts[b] - counts[a]);
  const govN = ps.filter((p) => govSet.has(p)).reduce((a, p) => a + counts[p], 0);
  const dash = `<div class="dash">
    <div class="dash-card"><div class="dash-title"><span>${T("Parliament")}</span><span class="muted">${T("{n} seats for a majority", { n: maj })}</span></div>
      <div class="en-bar"><div class="stack">${ps.map((p) => `<i style="width:${(counts[p] * 100) / total}%;background:${partyColor(p)}" title="${esc(pname(p))} ${counts[p]}"></i>`).join("")}</div><span class="en-maj" style="left:${(maj * 100) / total}%"></span></div>
      <div class="dash-sides"><span><i class="dot gov"></i>${T("Government")} <b class="num">${govN}</b></span><span>${T("Opposition")} <b class="num">${total - govN}</b></span></div>
      <div class="dash-parties">${ps.map((p) => `<span class="${p === me ? "me" : ""} ${govSet.has(p) ? "gov" : ""}">${logo(p, 16)}<span class="nm">${esc(pname(p))}</span><b class="num">${counts[p]}</b></span>`).join("")}</div></div>
    <div class="dash-card"><div class="dash-title"><span>${T("State governments")}</span></div>
      <div class="dash-states">${Object.entries(g.s.stateGov).map(([st, x]) => `<span title="${x.lead ? esc(pname(x.lead)) : ""}">${x.lead ? logo(x.lead, 16) : ""}<span class="nm">${esc(stateName(st))}</span><b class="num ${g.stateSeats[st].some((c) => g.st(c).owner === me) ? "" : "muted"}">${g.stateSeats[st].filter((c) => g.st(c).owner === me).length}<span class="muted">/${g.stateSeats[st].length}</span></b></span>`).join("")}</div></div>
  </div>`;
  el.innerHTML = `${dash}<div class="news-head" data-act="news"><span>${T("Berita · News")}</span><span>${app.newsOpen ? "▾" : "▸"}</span></div>
    <div class="news-list">${items.map((it) => `<div class="news-item ${it.type}" ${it.seats?.length === 1 ? `data-act="goto" data-seat="${it.seats[0]}"` : ""}><span class="when">${esc(dl(g, it.t))}</span>${esc(say(it.text))}</div>`).join("")}</div>`;
}
function renderLens() {
  if (app.lens === "contests" && !app.game?.s.camp) app.lens = "control";
  $("#lens-dock").innerHTML = LENSES.filter((l) => !l.camp || app.game?.s.camp).map((l) => `<button class="lens-btn" data-act="lens" data-id="${l.id}" aria-pressed="${app.lens === l.id}">${T(l.name)}</button>`).join("");
  $("#legend").innerHTML = `<div class="legend-row">${legendHTML(app.game)}</div>`;
  if (app.game && $("#bottombar").innerHTML) renderBottombar();
  placeLegend();
}
// the legend sits just above the lens buttons, however many rows they wrap to
function placeLegend() {
  const d = $("#lens-dock"), l = $("#legend");
  if (!d || !l) return;
  l.style.bottom = "";
  if (d.hidden || l.hidden || getComputedStyle(l).bottom === "auto" || getComputedStyle(d).display === "none") return;
  const dr = d.getBoundingClientRect(), lr = l.getBoundingClientRect();
  if (dr.height && lr.bottom > dr.top - 6 && lr.left < dr.right && lr.right > dr.left) l.style.bottom = `${Math.round(innerHeight - dr.top + 6)}px`;
}
addEventListener("resize", () => requestAnimationFrame(placeLegend));
// the seat sheet on a phone: half the screen, all of it, or just its title
function setSheet(state) {
  const el = $("#seat-panel");
  app.sheet = state;
  el.classList.toggle("sheet-full", state === "full"); el.classList.toggle("sheet-peek", state === "peek");
  setTimeout(syncPad, 280);
}
// ...and it follows the finger: swipe its heading up for more, down for less, down again to put it away
function bindSheet() {
  const el = $("#seat-panel");
  let y0 = null, dy = 0, id = null;
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" || !isPhone() || isLandPhone() || !e.target.closest(".ip-head") || e.target.closest(".close")) return;
    y0 = e.clientY; dy = 0; id = e.pointerId;
  });
  el.addEventListener("pointermove", (e) => {
    if (y0 === null || e.pointerId !== id) return;
    dy = e.clientY - y0;
    if (Math.abs(dy) > 6) { el.style.transition = "none"; el.style.transform = `translateY(${Math.max(dy, dy * 0.15)}px)`; }
  });
  const end = (e) => {
    if (y0 === null || e.pointerId !== id) return;
    y0 = null; el.style.transition = ""; el.style.transform = "";
    if (e.type === "pointercancel" || Math.abs(dy) < 28) return;
    app.sheetDragged = performance.now();
    if (dy < 0) setSheet(app.sheet === "peek" ? "half" : "full");
    else if (app.sheet === "full") setSheet("half");
    else selectSeat(null);
  };
  el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
}
// the map-view chooser on phones: a card of big buttons over the bottom bar
function lensMenu(open) {
  document.body.classList.toggle("lens-open", !!open);
  $('#bottombar [data-act="lens-menu"]')?.setAttribute("aria-expanded", !!open);
}
function selectSeat(code, focus = false) {
  const changed = code !== app.sel, wasOpen = !$("#seat-panel").hidden;
  app.sel = code; app.selUnits.clear();
  app.view.selected = code;
  renderSeat();
  if (code && focus) app.view.focus(code, true);
  if (code && changed && wasOpen) { const el = $("#seat-panel"); el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap"); }
  app.view.invalidate();
}

// Tell the map how much of the screen the HUD covers, so "centre on this seat" means the part you can see.
// a phone on its side (any width): the same test as the stylesheet's landscape layout
const isLandPhone = () => !!window.matchMedia?.("(orientation: landscape) and (max-height: 520px)").matches;
const isPhone = () => window.innerWidth <= 900 || isLandPhone();
function syncPad() {
  const v = app.view, el = $("#seat-panel"), open = app.game && !el.hidden && getComputedStyle(el).display !== "none";
  const land = isLandPhone();
  // portrait phones carry the lens strip under the top bar; on their side it sits at the bottom
  const bb = $("#bottombar"), bar = app.game && !bb.hidden && getComputedStyle(bb).display !== "none" ? bb.offsetHeight : 0;
  const top = app.game ? ($("#topbar").offsetHeight || 44) + (isPhone() && !land ? 34 : 0) : 0;
  const side = open && el.getBoundingClientRect().top < top + 30;      // docked at the right rather than a bottom sheet
  const nw = $("#news"), dashW = app.game && !nw.hidden && window.innerWidth > 1180 && !isPhone() ? nw.offsetWidth + 10 : 0;   // the summary column on wide screens
  v.pad = { left: dashW, top, right: open && side ? el.offsetWidth + 10 : 0, bottom: open && !side ? el.offsetHeight + 8 + bar : land && app.game ? 40 : bar };
}
// one click, a whole state: the leadership's jelajah negeri
function jnBtn(g, state) {
  const me = g.s.player, P = g.s.parties[me], wait = g.jelajahNegeriWait(me, state);
  const n = g.stateSeats[state].filter((c) => (g.st(c).sup[me] || 0) >= 2 || g.st(c).owner === me).length;
  if (!n) return "";
  return `<button class="btn block jn-btn" data-act="jelajah-negeri" data-state="${esc(state)}" ${wait || P.ap < R.JELAJAH_NEGERI.ap || P.inf < R.JELAJAH_NEGERI.inf ? "disabled" : ""} title="${T("Your leaders tour the state: support rises in every seat where you have a following. {inf} influence, 1 action.", { inf: R.JELAJAH_NEGERI.inf })}">${wait ? T("Jelajah {st}: again in {n} months", { st: esc(stateName(state)), n: wait }) : T("Jelajah {st} · {n} seats · {inf} influence", { st: esc(stateName(state)), n, inf: R.JELAJAH_NEGERI.inf })}</button>`;
}
function renderSeat() {
  const g = app.game, el = $("#seat-panel"), c = app.sel;
  if (!g || !c) { el.hidden = true; syncPad(); return; }
  const seat = g.seat(c), st = g.st(c), me = g.s.player, own = st.owner === me, ally = !own && g.allied(me, st.owner);
  const mp = g.person(st.mp), ms = g.stats(st.mp), P = g.s.parties[me];
  const gov = g.govOf(seat.state);
  const sups = Object.entries(st.sup).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const myUnits = st.units.filter((u) => u.p === me), others = st.units.filter((u) => u.p !== me);
  const adjMine = g.adj[c].filter((a) => g.st(a).owner === me);
  const inGov = g.inGov(me, c), sd = g.standing(c, me), mfb = g.manifestoBonus(me, c), yr = g.year();
  const camp = g.s.camp, list = g.contests(c);
  const corners = camp && list.length ? (list.length === 1 ? T("Won unopposed") : list.length === 2 ? T("Straight fight") : list.length === 3 ? T("Three-cornered fight") : T("Multi-cornered fight"))
    : sd.corners <= 1 ? T("No contest") : sd.corners === 2 ? T("Straight fight") : sd.corners === 3 ? T("Three-cornered fight") : T("Multi-cornered fight");
  // the campaign period: who is on the ballot, and the campaign-only orders
  const campHTML = camp && list.length ? `<div class="contest-line"><span class="kicker">${T("On the ballot")}</span>${list.map((q) => ptag(q, 16)).join(`<span class="muted"> vs </span>`)}</div>
      ${list.includes(me) && list.length > 1 ? `<button class="btn gold block rally-btn" data-act="rally" ${camp.rally[me] === camp.week || P.ap < R.CAMPAIGN.rally.ap || P.funds < R.CAMPAIGN.rally.cost ? "disabled" : ""} title="${T("Your party leader holds a mega-rally here; the neighbouring seats you contest feel it too. Once a week.")}">📢 ${camp.rally[me] === camp.week ? T("Ceramah perdana: held this week") : T("Ceramah perdana · {x} · {n} actions", { x: rm(R.CAMPAIGN.rally.cost), n: R.CAMPAIGN.rally.ap })}</button>` : ""}
      ${own && !g.canDrop(me, c) ? `<button class="btn block" data-act="drop" title="${T("Replace the sitting MP with a fresh face. A dropped MP with little loyalty may stand as an independent.")}">${T("Field a new candidate ({a} {k} · {b} {l})", { a: T(STAT.kar), k: Math.round(ms.kar), b: T(STAT.set), l: Math.round(g.loyalty(st.mp)) })}</button>` : ""}` : "";
  el.style.setProperty("--accent", partyColor(st.owner));
  let actions = "";
  if (own) {
    const avail = myUnits.filter((u) => !u.moved);
    actions = `<div class="section">${T("Orders")}</div>${campHTML}<div class="actions">
      <button class="btn" data-act="recruit-open" ${P.ap < 1 ? "disabled" : ""}>${T("Raise jentera")}</button>
      <button class="btn" data-act="ceramah" ${P.ap < 1 || P.funds < R.COST.ceramah ? "disabled" : ""} title="${T("Rally the faithful: raises your support here")}">${T("Ceramah")} · ${rm(R.COST.ceramah)}</button>
      <button class="btn gold" style="grid-column:1/-1" data-act="target" ${avail.length ? "" : "disabled"}>${camp ? TN(app.selUnits.size || avail.length, "March out: move or campaign (1 unit)", "March out: move or campaign ({n} units)") : TN(app.selUnits.size || avail.length, "March out: move or turun padang (1 unit)", "March out: move or turun padang ({n} units)")}</button></div>
      <div class="note" style="margin-top:6px">${T("Tap units below to choose who marches. Unselected: everyone who has not acted.")}</div>
      <div class="division-line" data-act="party-tab" data-tab="divisions" role="button" tabindex="0"><span>${R.DIVISION_ORDERS[g.orderFor(me, seat.state)].icon}</span><span>${T("Division: <b>{order}</b> (standing order for {st})", { order: esc(T(R.DIVISION_ORDERS[g.orderFor(me, seat.state)].en)), st: esc(stateName(seat.state)) })}${st.ground ? ` · ${T("groundwork +{x} on polling day", { x: st.ground.toFixed(1) })}` : ""}</span><span class="muted">›</span></div>`;
  } else if (!ally) {
    const canCer = g.ceramahTargets(me).has(c) || list.includes(me);
    const chance = adjMine.length && !g.antiHop() ? Math.round(g.pujukChance(me, c)) : 0;
    actions = `<div class="section">${T("Orders")}</div>${campHTML}
      ${camp?.unopposed[c] ? `<div class="note">${T("Won unopposed on nomination day: there is no contest here.")}</div>` : adjMine.length ? adjMine.map((a) => { const n = g.st(a).units.filter((u) => u.p === me && !u.moved).length; return `<button class="btn gold block" style="margin-bottom:6px" data-act="attack-from" data-from="${a}" ${n && P.ap >= 1 ? "" : "disabled"}>${T(camp ? "Campaign from {seat} ({n} ready)" : "Turun padang from {seat} ({n} ready)", { seat: esc(g.seat(a).name), n })}</button>`; }).join("") : `<div class="note">${T("You hold no neighbouring seat, so you cannot go turun padang here yet.")}</div>`}
      <div class="actions"><button class="btn" data-act="ceramah" ${canCer && P.ap >= 1 && P.funds >= R.COST.ceramah ? "" : "disabled"}>${T("Ceramah")} · ${rm(R.COST.ceramah)}</button>
      <button class="btn" data-act="pujuk" ${chance && P.ap >= 1 && P.inf >= R.COST.pujukInfluence && P.funds >= R.COST.pujukFunds ? "" : "disabled"} title="${g.antiHop() ? T("Blocked by the anti-hopping law") : T("Invite the MP to cross the floor. Costs {funds} and {inf} influence.", { funds: rm(R.COST.pujukFunds), inf: R.COST.pujukInfluence })}">${g.antiHop() ? T("Anti-hopping law") : T("Win over the MP · {n}%", { n: chance })}</button></div>`;
  } else {
    actions = `<div class="section">${T("Orders")}</div>${campHTML}<div class="note">${T("Held by your ally {party}. You may station units here by marching from a neighbouring seat of yours.", { party: esc(pname(st.owner)) })}</div>
      <div class="actions"><button class="btn" data-act="ceramah" ${g.ceramahTargets(me).has(c) && P.ap >= 1 && P.funds >= R.COST.ceramah ? "" : "disabled"}>${T("Ceramah")} · ${rm(R.COST.ceramah)}</button></div>`;
  }
  const devHTML = st.dev.map((lv, k) => `<div class="dev-row" title="${esc(T(R.DEV_TEXT[k]))}"><span>${devName(k).main} <span class="muted">${devName(k).sub}</span></span>
      <span class="pips">${Array.from({ length: R.DEV_MAX }, (_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("")}</span>
      ${own ? (lv < R.DEV_MAX ? `<button class="btn small" data-act="develop" data-k="${k}" ${P.ap < 1 || P.funds < g.developCost(me, c, k) ? "disabled" : ""}>${rm(g.developCost(me, c, k))}</button>` : `<span class="muted">${T("max")}</span>`) : ""}</div>`).join("");
  const unitRow = (u, mine) => { const U = R.UNITS[u.type], un = unitName(u.type, u.p, yr); const pw = Math.round(R.unitPower(u, seat, u.p)); return `<div class="unit ${mine && !u.moved ? "clickable" : ""} ${u.moved ? "spent" : ""} ${app.selUnits.has(u.id) ? "sel" : ""}" ${mine && !u.moved ? `data-act="unit" data-id="${u.id}"` : ""} title="${esc(T(U.text))}">
      <span class="ic">${UNIT_ICON[u.type] || "•"}</span><div><div class="nm">${esc(un.main)}<small>${esc(un.sub)}</small></div><div class="bar"><i style="width:${u.str}%;background:${partyColor(u.p)}"></i></div></div>
      <span class="num muted" title="${T("Pull in this seat")}">${mine ? "" : esc(pname(u.p)) + " · "}${pw}${u.moved ? ` · ${T("acted")}` : ""}</span></div>`; };
  const res = seat.res.map((r) => { const per = g.person(r[0]); return `<div class="res-row ${r[4] ? "won" : ""}">${logo(r[1], 20)}<span class="nm">${esc(per.ballot)} <span class="muted">${esc(pname(r[1]))}</span></span><span class="num">${r[2] ? fmt(r[2]) : T("unopposed")}${r[2] ? ` · ${r[3]}%` : ""}</span></div>`; }).join("");
  el.innerHTML = `<div class="ip-head"><button class="sheet-grip" data-act="sheet" aria-label="${T("Make the panel taller or shorter")}"></button><button class="icon-btn close" data-act="deselect" aria-label="${T("Close")}">✕</button>
      <div class="kicker">${T("Parliament")} · ${c} · ${esc(stateName(seat.state))}</div><h2>${esc(seat.name)}</h2>
      <div class="ip-sub">${ptag(st.owner, 18)} · ${own ? T("your seat") : ally ? T("ally") : T("rival")}</div>
      <div class="ip-chips">${g.hist() && !own ? `<span class="chip terrain-${g.terrain(me, c).grade}" title="${T("How well your party's flag travels among the voters of this seat")}">${T(TERRAIN_NAME[g.terrain(me, c).grade])}</span>` : ""}${g.s.prk?.c === c ? `<span class="chip prk">${T("By-election: {date}", { date: esc(dl(g, g.s.prk.turn)) })}</span>` : ""}<span class="chip culaan-${sd.shade}" title="${T("Culaan: how the seat stands for your side today")}">${T(SHADE_NAME[sd.shade])}</span><span class="chip" title="${T("Parties polling above one-eighth of the vote here")}">${corners}</span><span class="chip">${T(R.CLS_NAME[seat.cls])}</span>${seat.tags.map((tg) => `<span class="chip" title="${esc(T(R.TAG_INFO[tg]?.note || ""))}">${esc(T(R.TAG_INFO[tg]?.name || tg))}</span>`).join("")}</div></div>
    <div class="ip-body">
      <div class="mp-card">${avatar(g, st.mp, st.owner, 76)}<div class="who"><div class="kicker">${T("Member of Parliament")}</div><div class="name">${esc(mp.ballot)}</div>
        <div class="muted" style="font-size:12px">${mp.fictional ? T("Fictional candidate") : esc(mp.name)}${g.ageNow(mp) ? ` · ${g.ageNow(mp)}` : ""}${mp.wins ? ` · ${TN(mp.wins, "1 earlier term", "{n} earlier terms")}` : ""}</div>
        ${statRow(T(STAT.kar), ms.kar, T("Karisma: turun padang, campaigning and ceramah"))}${statRow(T(STAT.tad), ms.pen, T("Pentadbiran: income and cheaper development"))}${statRow(T(STAT.str), ms.str, T("Strategi: fewer losses in the field"))}${statRow(T(STAT.set), Math.round(g.loyalty(st.mp)), T("Kesetiaan: loyalty to the party"))}${bondsHTML(g, mp)}${mp.fictional || !mp.id ? "" : `<button class="btn small bio-btn" data-act="bio" data-i="${st.mp}">${T("Biography")}</button>`}</div></div>
      <div class="ip-actions">${actions}</div>
      <div class="section">${T("Support")}</div>
      ${sups.map(([p, v]) => `<div class="sup-row"><span class="party-tag">${logo(p, 16)}${esc(pname(p))}</span><div class="bar"><i style="width:${Math.min(100, v * 1.4)}%;background:${partyColor(p)}"></i></div><b class="num">${pct(v)}</b></div>`).join("")}
      ${jnBtn(g, seat.state)}
      ${!own && !ally ? `<div class="note">${g.s.rules === "real" ? T("You trail the incumbent by <b>{x}</b>. What you win here is counted at the next election or by-election.", { x: pct(Math.max(0, -sd.lead)) }) : T("You trail the incumbent by <b>{x}</b>. A lead of {n} points after a successful turun padang takes the seat.", { x: pct(Math.max(0, -g.lead(c, me))), n: R.FLIP_MARGIN })}</div>` : ""}
      ${mfb ? `<div class="note">${T("Your manifesto, {name}, is worth <b>{x}</b> points here on polling day.", { name: `<i>${esc(manifestoName(g.s.parties[me].manifesto).main)}</i>`, x: `${mfb > 0 ? "+" : "−"}${Math.abs(mfb)}` })}</div>` : ""}
      <div class="section">${T("Jentera in the seat")}</div>
      ${myUnits.map((u) => unitRow(u, true)).join("")}${others.map((u) => unitRow(u, false)).join("")}
      ${st.units.length ? "" : `<div class="note">${T("No organised machinery here, only the incumbent's local supporters.")}</div>`}
      <div class="section">${T("Electorate")}</div>
      <div class="kv"><span>${T("Registered voters")}</span><b class="num">${fmt(seat.electors)}</b></div>
      ${seat.income ? `<div class="kv"><span>${T("Median household income")}</span><b class="num">${T("RM{x} / mo", { x: fmt(seat.income) })}</b></div>` : ""}
      ${seat.poverty != null ? `<div class="kv"><span>${T("Absolute poverty")}</span><b class="num">${seat.poverty}%</b></div>` : ""}
      <div style="margin-top:9px">${demoBar(seat.demo)}</div>
      ${g.sc.demoEstimated ? `<div class="note" style="margin-top:6px">${T("Community mix is an estimate for this era.")}</div>` : ""}
      <div class="section">${T("Development")}</div>${devHTML}
      <div class="kv"><span>${T("Income for the holder")}</span><b class="num">${T("{x} / month", { x: rm(g.seatIncome(c)) })}</b></div>
      <div class="section">${seat.state.startsWith("W.P.") ? T("Federal Territory") : T("State government")}</div>
      <div class="kv"><span>${esc(stateName(seat.state))}</span><b>${gov?.lead ? ptag(gov.lead, 16) : "—"}</b></div>
      ${gov?.partners?.length ? `<div class="note">${T("with {parties}", { parties: gov.partners.map((x) => esc(pname(x))).join(", ") })}</div>` : ""}
      ${inGov ? `<div class="note">${seat.tags.includes("capital") ? T("Government allocation (peruntukan): development here is 15% cheaper, and civil servants can be rallied.") : T("Government allocation (peruntukan): development here is 15% cheaper.")}</div>` : `<div class="note">${T("No government allocation: you are in opposition here, so development costs full price.")}</div>`}
      ${st.last ? `<div class="section">${st.last.kind === "by" ? T("By-election result, {date}", { date: esc(dl(g, st.last.t)) }) : T("General election result, {date}", { date: esc(dl(g, st.last.t)) })}</div>${seatResultHTML(g, c, st.last, false)}` : ""}
      <details><summary class="section">${T("Result in {year}", { year: g.sc.year })}</summary>${res}
        <div class="note" style="margin-top:6px">${seat.turnout ? `${T("Turnout {n}%.", { n: seat.turnout })} ` : ""}${T("Source: Malaysian Election Corpus.")}</div></details>
    </div>`;
  el.hidden = false;
  el.classList.toggle("sheet-full", app.sheet === "full"); el.classList.toggle("sheet-peek", app.sheet === "peek");
  syncPad();
}

// ------------------------------------------------------------------ orders
function report(r) { if (!r.ok) { toast(say(r.msg), true); return false; } if (r.msg) toast(say(r.msg)); save(); refresh(); return true; }
function openRecruit() {
  const g = app.game, c = app.sel, seat = g.seat(c), me = g.s.player, P = g.s.parties[me];
  const types = R.recruitable(seat, g.year(), me, g.inGov(me, c));
  const aff = R.PARTY_AFFINITY[me] || [];
  const card = (t) => { const U = R.UNITS[t], un = unitName(t, me, g.year()); const pw = Math.round(R.unitPower({ type: t, str: 100 }, seat, me));
    return `<button class="recruit-card" data-act="recruit" data-type="${t}" ${P.funds < U.cost ? "disabled" : ""}><span class="ic">${UNIT_ICON[t] || "•"}</span><div>
      <div class="nm">${esc(un.main)}</div><div class="muted" style="font-size:12px">${esc(un.sub)}</div><div class="txt">${esc(T(U.text))}</div>
      <div>${U.tiger ? `<span class="badge tiger">${T("🐯 Tiger's Heart +30% in Johor · Roar −7% to rivals")}</span>` : ""}${aff.includes(t) ? `<span class="badge">${T("Party speciality +20%")}</span>` : ""}${U.defBonus ? `<span class="badge">${T("Defence +{n}%", { n: Math.round(U.defBonus * 100) })}</span>` : ""}${U.morale ? `<span class="badge">${T("Morale")}</span>` : ""}${U.income ? `<span class="badge">${T("+{x}/mo", { x: rm(U.income) })}</span>` : ""}</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:6px"><span class="eff" title="${T("Pull with Malay, Chinese, Indian, Orang Asli and other voters")}">${U.eff.map((e, i) => `<i style="height:${Math.min(20, e * 7)}px;background:${R.COMMUNITIES[i].color}"></i>`).join("")}</span>
      <span class="num"><b>${rm(U.cost)}</b> <span class="muted">${T("· {a}/mo · pull {b}", { a: U.upkeep, b: pw })}</span></span></div></div></button>`; };
  const groups = [["community", N("Community")], ["livelihood", N("Livelihood")], ["core", N("Party machine")]];
  modal(`<div class="modal-head"><div><div class="kicker">${esc(seat.name)} · ${T(R.CLS_NAME[seat.cls])}</div><h2>${T("Raise jentera")}</h2></div><button class="icon-btn" data-act="close">✕</button></div>
    <div class="modal-body"><div style="margin-top:10px">${demoBar(seat.demo)}</div>
    <p class="note">${T(`What you can raise depends on who lives here and how they make a living. "Pull" is the unit's strength among this seat's voters. An army that speaks to every large community earns the <b>muhibbah</b> bonus.`)}</p>
    ${groups.map(([k, n]) => { const list = types.filter((t) => R.UNITS[t].group === k); return list.length ? `<div class="section">${T(n)}</div><div class="recruit-grid">${list.map(card).join("")}</div>` : ""; }).join("")}</div>`, { wide: true });
}
function enterTargeting() {
  const g = app.game, c = app.sel, me = g.s.player;
  const ids = app.selUnits.size ? [...app.selUnits] : g.st(c).units.filter((u) => u.p === me && !u.moved).map((u) => u.id);
  if (!ids.length) return toast(T("No units ready to march."), true);
  const targets = new Map();
  for (const a of g.adj[c]) { if (g.s.camp?.unopposed[a] && !g.allied(me, g.st(a).owner)) continue; targets.set(a, g.allied(me, g.st(a).owner) ? "move" : "attack"); }
  app.mode = { from: c, ids };
  app.view.targets = targets; app.view.canvas.classList.add("targeting"); document.body.classList.add("targeting"); syncPad();
  if (isPhone()) app.view.frame([c, ...targets.keys()]);
  $("#mode-banner").innerHTML = `<span>${g.s.camp ? T(`Choose a neighbouring seat: <b style="color:#8fd3ff">blue</b> to move, <b style="color:#ff9a80">red</b> to campaign`) : T(`Choose a neighbouring seat: <b style="color:#8fd3ff">blue</b> to move, <b style="color:#ff9a80">red</b> to go turun padang`)}</span><button class="btn small" data-act="cancel-target">${T("Cancel")}</button>`;
  $("#mode-banner").hidden = false;
}
function leaveTargeting() { app.mode = null; app.view.targets = null; app.view.canvas.classList.remove("targeting"); document.body.classList.remove("targeting"); $("#mode-banner").hidden = true; syncPad(); app.view.invalidate(); }
function openCampaign(from, to, ids) {
  const g = app.game, me = g.s.player, dst = g.st(to), seat = g.seat(to), src = g.st(from);
  const all = src.units.filter((u) => u.p === me && !u.moved);
  const chosen = new Set(ids ?? all.map((u) => u.id));
  app.pending = { from, to, chosen };
  const pv = g.previewCampaign(me, from, to, [...chosen]);
  const cost = 15 * pv.att.length, lead = g.lead(to, me), after = lead + pv.swing * 1.75;
  const odds = pv.ratio > 0.62 ? T("Strong") : pv.ratio > 0.52 ? T("Favourable") : pv.ratio > 0.45 ? T("Even") : T("Risky");
  const mb = R.muhibbahBonus(pv.att, seat);
  modal(`<div class="modal-head"><div><div class="kicker">${T(g.s.camp ? "Campaign" : "Turun padang")} · ${esc(g.seat(from).name)} → ${esc(seat.name)}</div><h2>${T("Take the fight to {seat}", { seat: esc(seat.name) })}</h2></div><button class="icon-btn" data-act="close">✕</button></div>
    <div class="modal-body">
      <div class="versus"><div class="side">${avatar(g, src.mp, me, 64)}<div>${ptag(me)}</div><div class="pw num">${Math.round(pv.A)}</div><div class="unit-icons">${unitIcons(pv.att.map((u) => u.type))}</div></div>
        <div class="vs">${T("vs")}</div>
        <div class="side">${avatar(g, dst.mp, dst.owner, 64)}<div>${ptag(dst.owner)}</div><div class="pw num">${Math.round(pv.D)}</div><div class="unit-icons">${unitIcons(pv.def.map((u) => u.type))} <span title="${T("Local supporters")}">🏠</span></div></div></div>
      <div class="ratio"><i style="width:${pv.ratio * 100}%;background:${partyColor(me)}"></i><i style="flex:1;background:${partyColor(dst.owner)}"></i></div>
      <div class="result-line">${T("{odds} · about {n}%", { odds, n: Math.round(pv.ratio * 100) })}</div>
      ${aidLine(g, pv.aidA.groups, me)}${aidLine(g, pv.aidD.groups, dst.owner)}
      <div class="kv"><span>${T("Expected swing if you win")}</span><b class="num">${T("{x} pts", { x: `+${pv.swing.toFixed(1)}` })}</b></div>
      <div class="kv"><span>${T("Your position in the seat now")}</span><b class="num">${T("{x} pts vs {party}", { x: `${lead >= 0 ? "+" : ""}${lead.toFixed(1)}`, party: esc(pname(dst.owner)) })}</b></div>
      ${g.hist() && pv.terrain.grade > 0 ? `<div class="kv"><span>${T("Ground")}</span><b class="terrain-${pv.terrain.grade}">${T(TERRAIN_NAME[pv.terrain.grade])} · ${T("your units fight at {x}%", { x: Math.round(pv.terrain.mult * 100) })}</b></div>` : ""}
      ${g.s.rules === "real" || g.s.camp ? `<div class="kv"><span>${T("If you win")}</span><b>${T("support shifts now; the seat is decided at the ballot box")}</b></div>`
        : `<div class="kv"><span>${T("Seat falls if you lead by")}</span><b class="num">${T("{x} pts", { x: R.FLIP_MARGIN })} ${pv.ratio > 0.5 && after >= R.FLIP_MARGIN ? `<span class="good">· ${T("within reach")}</span>` : ""}</b></div>`}
      <div class="kv"><span>${T("Muhibbah bonus")}</span><b>${mb ? `<span class="good">${T("+{n}% (every large community covered)", { n: Math.round(mb * 100) })}</span>` : `<span class="muted">${T("none")}</span>`}</b></div>
      <div class="kv"><span>${T("Cost")}</span><b class="num">${T("{x} · 1 action", { x: rm(cost) })}</b></div>
      <div class="section">${T("Who marches")}</div>${all.map((u) => { const un = unitName(u.type, me, g.year()); return `<div class="unit clickable ${chosen.has(u.id) ? "sel" : ""}" data-act="pick" data-id="${u.id}"><span class="ic">${UNIT_ICON[u.type] || "•"}</span><div><div class="nm">${esc(un.main)}<small>${esc(un.sub)}</small></div><div class="bar"><i style="width:${u.str}%"></i></div></div><span class="num muted">${T("pull {n}", { n: Math.round(R.unitPower(u, seat, me)) })}</span></div>`; }).join("")}
      <div class="section">${esc(seat.name)}</div>${demoBar(seat.demo)}</div>
    <div class="modal-foot"><button class="btn" data-act="close">${T("Call it off")}</button><button class="btn gold" data-act="campaign-go" ${pv.att.length ? "" : "disabled"}>${T(g.s.camp ? "Launch campaign" : "Go turun padang")}</button></div>`, { onClose: () => (app.pending = null) });
}
// allies who sent machinery from a bordering seat, for one side of a fight
function aidLine(g, groups, party) {
  if (!groups?.length) return "";
  return `<div class="kv aid"><span>${T("Allied support for {party}", { party: esc(pname(party)) })}</span><b>${groups.map((x) => `<span class="aid-g">${ptag(x.p, 16)} <span class="muted">${T("from {seat}", { seat: esc(g.seat(x.from).name) })}</span> <span class="unit-icons">${unitIcons(x.types)}</span></span>`).join("")}</b></div>`;
}
// the allies' units march in alongside the main army (attackers) or into the seat (defenders)
function aidFx(v, b) {
  return [...(b.aidA || []).map((x) => marchFx(v, x.from, b.to, { color: partyColor(x.p), ink: partyInk(x.p), icons: x.types.map((t) => UNIT_ICON[t]), attack: true })),
    ...(b.aidD || []).map((x) => marchFx(v, x.from, b.to, { color: partyColor(x.p), ink: partyInk(x.p), icons: x.types.map((t) => UNIT_ICON[t]), attack: false }))];
}
const aidSeats = (b) => [...(b.aidA || []), ...(b.aidD || [])].map((x) => x.from);
// support in the seat before and after a fight: each party's bar, with what it gained lit up and what it lost struck out
function supChange(g, b) {
  if (!b.sup0 || !b.sup1) return "";
  const all = [...new Set([...Object.keys(b.sup0), ...Object.keys(b.sup1)])];
  const keep = all.sort((x, y) => (b.sup1[y] || 0) - (b.sup1[x] || 0)).filter((q, i) => i < 4 || q === b.attacker || q === b.defender);
  const top = Math.max(50, ...keep.map((q) => Math.max(b.sup0[q] || 0, b.sup1[q] || 0)));
  const w = (v) => `${(v * 100) / top}%`;
  return `<div class="section">${T("Support in {seat}: before → after", { seat: esc(g.seat(b.to).name) })}</div><div class="sup-chg">${keep.map((q) => {
    const a = b.sup0[q] || 0, z = b.sup1[q] || 0, d = Math.round((z - a) * 10) / 10, col = partyColor(q);
    const seg = d > 0 ? `<i class="gain" style="left:${w(a)};width:${w(z - a)};background:${col}"></i>` : d < 0 ? `<i class="lost" style="left:${w(z)};width:${w(a - z)}"></i>` : "";
    return `<div class="sc-row ${q === b.attacker ? "att" : q === b.defender ? "def" : ""} ${d ? "moved" : ""}">${ptag(q, 16)}
      <span class="sc-bar"><i class="now" style="width:${w(Math.min(a, z))};background:${col}"></i>${seg}</span>
      <span class="sc-num num">${a.toFixed(1)}% → <b>${z.toFixed(1)}%</b></span><span class="sc-d num ${d > 0 ? "good" : d < 0 ? "bad" : "muted"}">${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d).toFixed(1)}</span></div>`;
  }).join("")}</div>`;
}
// the same, in one line: attacker and defender, before → after
function supMini(b) {
  if (!b.sup0 || !b.sup1 || b.pujuk) return "";
  return `<span class="sc-mini">${[b.attacker, b.defender].map((q) => { const a = b.sup0[q] || 0, z = b.sup1[q] || 0, d = z - a;
    return `<span class="num">${logo(q, 13)} ${a.toFixed(1)}→<b class="${d > 0.05 ? "good" : d < -0.05 ? "bad" : ""}">${z.toFixed(1)}%</b></span>`; }).join(" ")}</span>`;
}
function battleHTML(g, b, title) {
  const seat = g.seat(b.to), me = g.s.player;
  if (b.pujuk) return `<div class="kv"><span>${esc(seat.name)}</span><b>${esc(say(b.msg))}</b></div>`;
  const headline = b.flipped ? T("{seat} falls to {party}", { seat: esc(seat.name), party: esc(pname(b.attacker)) }) : b.win ? T(g.s.camp ? "{party} wins the campaign" : "{party} wins the ground", { party: esc(pname(b.attacker)) }) : T("{party} holds firm", { party: esc(pname(b.defender)) });
  return `${title ? `<div class="section">${title}</div>` : ""}
    <div class="versus"><div class="side"><div>${ptag(b.attacker)}</div>${b.from ? `<div class="from muted">${T("from {seat}", { seat: esc(g.seat(b.from).name) })}</div>` : ""}<div class="pw num">${b.A}</div><div class="unit-icons">${unitIcons(b.attTypes)}</div></div><div class="vs">${T("vs")}</div>
      <div class="side"><div>${ptag(b.defender)}</div><div class="pw num">${b.D}</div><div class="unit-icons">${unitIcons(b.defTypes)} 🏠</div></div></div>
    <div class="ratio"><i style="width:${b.ratio * 100}%;background:${partyColor(b.attacker)}"></i><i style="flex:1;background:${partyColor(b.defender)}"></i></div>
    <div class="result-line" style="${(b.attacker === me) === b.win ? "" : "color:var(--bad)"}">${headline}</div>
    ${aidLine(g, b.aidA, b.attacker)}${aidLine(g, b.aidD, b.defender)}
    <div class="kv"><span>${T("Swing in {seat}", { seat: esc(seat.name) })}</span><b class="num">${T("{x} pts to {party}", { x: b.swing.toFixed(1), party: esc(pname(b.attacker)) })}</b></div>
    ${supChange(g, b)}
    ${b.flipped ? `<div class="kv"><span>${T("How")}</span><b>${b.how === "defect" ? T("{name} crosses the floor", { name: esc(g.person(b.newMp).ballot) }) : T("By-election: {name} is the new MP", { name: esc(g.person(b.newMp).ballot) })}</b></div>` : ""}
    <div class="kv"><span>${T("Losses")}</span><b class="num">${T("attackers −{a} · defenders −{b} strength", { a: Math.round(b.lossA), b: Math.round(b.lossD) })}</b></div>`;
}
// history mode: the real ties between this politician and others who are in the game
function bondsHTML(g, mp) {
  if (!g.hist() || !mp?.id) return "";
  const rows = bondsOf(mp.id, g.year()).map((b) => ({ ...b, i: g.pidx(b.id) })).filter((b) => b.i >= 0).slice(0, 4);
  if (!rows.length) return "";
  return `<div class="bonds">${rows.map((b) => `<span class="bond ${b.kind}" title="${esc(b.note)}">${T(BOND_NAME[b.kind])}: ${esc(g.person(b.i).name)}</span>`).join("")}</div>`;
}
// 列传: the written biography where one has been researched, and always the real election record.
// "Title" is English Wikipedia; "ms:Title" / "zh:Title" are the Malay and Chinese editions
const wikiURL = (w) => { const m = /^(ms|zh):(.*)$/.exec(w); return `https://${m ? m[1] : "en"}.wikipedia.org/wiki/${encodeURIComponent((m ? m[2] : w).replace(/ /g, "_"))}`; };
async function bioModal(i) {
  const g = app.game, per = g.person(+i); if (!per || !per.id) return;
  const L = getLang();
  const [car, bios, texts] = await Promise.all([loadJSON("data/careers.json").catch(() => null), loadJSON("data/bios.json").catch(() => ({})), loadJSON(`data/bios-${L}.json`).catch(() => ({}))]);
  const b = (bios || {})[per.id] || {};
  const runs = car?.runs[per.id] || [], lead = car?.lead[per.id] || [];
  const local = L === "zh" ? b.zh : L === "ta" ? b.ta : null;
  const born = b.born || (per.age != null ? g.sc.year - per.age : null);
  const life = b.died ? `${b.born || "?"} – ${b.died}` : born ? (b.born ? T("born {year}", { year: born }) : T("born about {year}", { year: born })) : "";
  const text = (texts || {})[per.id] || "";
  const won = runs.filter((r) => r[5]).length;
  const ledBy = {}; for (const [y, p] of lead) (ledBy[p] ||= []).push(y);
  const ties = REL.filter((r) => r[0] === per.id || r[1] === per.id).map((r) => { const o = r[0] === per.id ? r[1] : r[0], oi = g.pidx(o); const nm = oi >= 0 ? g.person(oi).ballot : car?.names?.[o]; return nm ? `<span class="bond ${r[2]}">${T(BOND_NAME[r[2]])}: ${esc(nm)}${r[4] ? ` <span class="muted">${r[4]}–${r[5] || ""}</span>` : ""}</span>` : ""; }).join("");
  modal(`<div class="modal-head"><div><div class="kicker">${T("Biography")}${life ? ` · ${esc(life)}` : ""}</div><h2>${esc(per.ballot)}${local ? ` <span class="bio-local">${esc(local)}</span>` : ""}</h2></div><button class="icon-btn close" data-act="close" aria-label="${T("Close")}">✕</button></div>
    <div class="modal-body bio">
      <div class="bio-top">${avatar(g, per.idx, runs.length ? runs[runs.length - 1][3] : "BEBAS", 84)}<div><div class="muted">${esc(per.name)}</div>
        ${text ? `<p class="bio-text">${esc(text)}</p>` : `<p class="muted">${T("No written biography yet. The record below comes from the election results.")}</p>`}
        ${b.wiki ? `<a class="bio-link" href="${wikiURL(b.wiki)}" target="_blank" rel="noopener">${T("Read more on Wikipedia")} ↗</a>` : ""}</div></div>
      ${ties ? `<div class="section">${T("Family, allies and rivals")}</div><div class="bonds">${ties}</div>` : ""}
      ${Object.keys(ledBy).length ? `<div class="section">${T("Party leader")}</div><div class="bio-led">${Object.entries(ledBy).map(([p, ys]) => `<span class="party-tag">${logo(p, 16)}${esc(pname(p))} <span class="muted">${ys.join(", ")}</span></span>`).join("")}</div>` : ""}
      <div class="section">${T("Election record")}</div>
      <div class="kv"><span>${T("General elections contested")}</span><b class="num">${runs.length}</b></div><div class="kv"><span>${T("Won")}</span><b class="num">${won}</b></div>
      ${runs.map((r) => `<div class="bio-run ${r[5] ? "won" : ""}"><b class="num">${r[0]}</b>${logo(r[3], 18)}<span class="nm">${esc(car.seats[r[1]])} <span class="muted">${esc(stateName(car.states[r[2]]))} · ${esc(pname(r[3]))}</span></span><span class="num">${r[4] >= 100 ? T("unopposed") : r[4] + "%"}</span><span class="res">${r[5] ? "✓" : "✗"}</span></div>`).join("")}
      <p class="note">${T("General elections for Parliament only; by-elections and state seats are not in the data. This is the real record: your game may turn out differently.")}</p>
    </div>`);
}
function partyModal(tab = "overview") {
  const g = app.game, me = g.s.player, inc = g.income(me), counts = g.seatCounts();
  const bloc = g.blocOf(me);
  const tabs = [["overview", N("Overview")], ["divisions", N("Divisions")], ["strategy", N("Manifesto & government")], ["parliament", N("Parliament & pacts")], ["mps", N("Your MPs")], ["history", N("History")]];
  let body = "";
  if (tab === "history") body = historyTab(g);
  else if (tab === "overview") {
    const states = Object.entries(g.s.stateGov).map(([s, x]) => `<tr><td>${esc(stateName(s))}</td><td>${ptag(x.lead, 16)}</td><td class="muted">${x.partners.map((q) => esc(pname(q))).join(", ")}</td><td class="r">${g.stateSeats[s].filter((c) => g.st(c).owner === me).length} / ${g.stateSeats[s].length}</td></tr>`).join("");
    const ld = g.leaderOf(me);
    body = `${ld ? `<div class="leader" style="margin-bottom:10px">${avatar(g, ld.i, me, 46)}<span><b>${esc(g.person(ld.i).ballot)}</b><br><span class="muted">${esc(T(ld.title))} · ${ld.seat ? esc(g.seat(ld.seat).name) : T("not in Parliament")}</span></span></div>` : ""}
      <div class="section">${T("Monthly accounts")}</div>
      <div class="kv"><span>${T("Membership dues")}</span><b class="num">${rm(inc.base)}</b></div><div class="kv"><span>${T("Seats ({n})", { n: counts[me] || 0 })}</span><b class="num">${rm(inc.seats)}</b></div>
      <div class="kv"><span>${T("State governments")}</span><b class="num">${rm(inc.state)}</b></div><div class="kv"><span>${T("Federal government")}</span><b class="num">${rm(inc.federal)}</b></div>
      <div class="kv"><span>${T("Jentera fundraising")}</span><b class="num">${rm(inc.units)}</b></div><div class="kv"><span>${T("Upkeep of {n} units", { n: g.unitsOf(me).length })}</span><b class="num bad">−${rm(inc.upkeep)}</b></div>
      <div class="kv"><span><b>${T("Net")}</b></span><b class="num ${inc.net >= 0 ? "good" : "bad"}">${inc.net >= 0 ? "+" : "−"}${rm(Math.abs(inc.net))}</b></div>
      <div class="section">${T("Federal government")}</div><div class="kv"><span>${T("Leads")}</span><b>${ptag(g.s.federal.lead, 16)}</b></div><div class="note">${T("with {parties}", { parties: g.s.federal.partners.map((q) => esc(pname(q))).join(", ") || T("no partners") })}</div>
      <div class="section">${T("The states")}</div><table class="t"><tr><th>${T("State")}</th><th>${T("Government")}</th><th>${T("Partners")}</th><th class="r">${T("Your seats")}</th></tr>${states}</table>
      <div class="section">${T("Coalition")}</div><div class="note">${bloc === me ? T("You stand alone.") : T("You sit in <b>{bloc}</b> with {parties}. Allies do not contest each other and share one candidate per seat.", { bloc: esc(blocName(bloc)), parties: Object.keys(g.s.parties).filter((q) => q !== me && g.blocOf(q) === bloc && counts[q]).map((q) => esc(pname(q))).join(", ") || T("no other seated party") })}</div>
      ${bloc !== me ? `<button class="btn danger" style="margin-top:8px" data-act="leave-bloc">${T("Leave {bloc}", { bloc: esc(blocName(bloc)) })}</button>` : ""}`;
  } else if (tab === "divisions") {
    const states = [...new Set(g.seatsOf(me).map((c) => g.seat(c).state))].sort();
    const ids = Object.keys(R.DIVISION_ORDERS);
    const opt = (state, cur) => `<div class="seg order-seg">${ids.map((id) => { const o = R.DIVISION_ORDERS[id]; return `<button data-act="order" data-state="${esc(state)}" data-id="${id}" aria-pressed="${cur === id}" title="${esc(T(o.text, { n: R.GROUND.cap }))}"><span class="oi">${o.icon}</span><span class="on">${esc(T(o.en))}</span></button>`; }).join("")}</div>`;
    const all = states.length && states.every((st) => g.orderFor(me, st) === g.orderFor(me, states[0])) ? g.orderFor(me, states[0]) : null;
    body = `<p class="note">${T("Every seat you hold is a party division that works by itself each month, at no cost in actions. Give each state a standing order; your own actions are kept for turun padang, ceramah and the big decisions.")}</p>
      <div class="order-help">${ids.map((id) => { const o = R.DIVISION_ORDERS[id]; return `<div><b>${o.icon} ${esc(T(o.en))}</b> <span class="muted">${esc(o.name)}</span><br><span class="muted">${esc(T(o.text, { n: R.GROUND.cap }))}</span></div>`; }).join("")}</div>
      <p class="note">${T("Divisions never spend party funds below {x}, nor more than half of what is above it in one month.", { x: rm(R.DIVISION_RESERVE) })}</p>
      ${states.length ? `<table class="t orders"><tr><th>${T("State")}</th><th class="r">${T("Seats")}</th><th>${T("Standing order")}</th></tr>
        <tr class="all"><td><b>${T("All states")}</b></td><td class="r num">${g.seatsOf(me).length}</td><td>${opt("*", all)}</td></tr>
        ${states.map((st) => `<tr><td>${esc(stateName(st))}</td><td class="r num">${g.seatsOf(me).filter((c) => g.seat(c).state === st).length}</td><td>${opt(st, g.orderFor(me, st))}</td></tr>`).join("")}</table>`
        : `<p class="note">${T("You hold no seats, so you have no divisions yet.")}</p>`}`;
  } else if (tab === "strategy") {
    const P = g.s.parties[me], f = g.s.federal, lead = f.lead === me, ne = g.nextElection();
    const cards = Object.entries(R.MANIFESTOS).map(([id, m]) => {
      const nm = manifestoName(id); let up = 0, down = 0;
      for (const c of g.codes) { const b = m.bonus(g.seat(c), lead || f.partners.includes(me)); if (b > 0) up++; else if (b < 0) down++; }
      return `<button class="recruit-card manifesto" data-act="manifesto" data-id="${id}" aria-pressed="${P.manifesto === id}"><span class="ic">${P.manifesto === id ? "✔" : "○"}</span><div>
        <div class="nm">${esc(nm.main)}</div><div class="muted" style="font-size:12px">${esc(nm.sub)}</div><div class="txt">${esc(T(m.text))}</div>
        <div><span class="badge">${T("helps in {n} seats", { n: up })}</span>${down ? `<span class="badge bad-badge">${T("hurts in {n} seats", { n: down })}</span>` : ""}</div></div></button>`; }).join("");
    const since = g.s.turn - (g.s.lastNational?.turn ?? 0);
    body = `<div class="section">${T("Manifesto")}</div>
      <p class="note">${T("What the party promises decides where it gains and where it pays on polling day. The first choice is free; a change of course costs 40 influence, and none is possible in the last three months before a general election.")}</p>
      <div class="recruit-grid">${cards}</div>
      <div class="section">${T("The Prime Minister's prerogatives")}</div>
      ${lead ? `<p class="note">${g.s.dissolved ? T("Parliament is dissolved. Polling day is {date}.", { date: `<b>${esc(dl(g, g.s.nextNat))}</b>` }) : T("The Prime Minister picks the moment. Parliament must be dissolved by {date}; you may go to the country sooner, once it has sat for 18 months.", { date: `<b>${esc(dl(g, g.s.nextNat))}</b>` })}</p>
        <div class="actions"><button class="btn" data-act="dissolve-ask" ${g.s.dissolved || since < 18 || g.s.nextNat - g.s.turn <= 2 ? "disabled" : ""}>${T("Dissolve Parliament")}</button>
        <button class="btn" data-act="bantuan" ${P.funds < 200 || P.ap < 2 || g.s.turn - (g.s.cool.bantuan ?? -99) < 12 ? "disabled" : ""} title="${T("Cash aid for households, announced by the federal government. Once a year.")}">${T("Bantuan Rakyat")} · ${rm(200)} · ${T("2 actions")}</button></div>`
        : `<p class="note">${T("Only the party that leads the federal government can dissolve Parliament or announce Bantuan Rakyat. Today that is {party}; the general election is due by {date}.", { party: `<b>${esc(pname(f.lead))}</b>`, date: `<b>${esc(dl(g, g.s.nextNat))}</b>` })}</p>`}
      <div class="section">${T("Culaan")}</div>
      <div class="kv"><span>${T("Seats you hold")}</span><b class="num">${counts[me] || 0}</b></div>
      <div class="kv"><span>${T("Seats you would win if the rakyat voted today")}</span><b class="num">${g.projected(me)}</b></div>
      <div class="kv"><span>${T("Putih · Kelabu · Hitam")}</span><b class="num">${["putih", "kelabu", "hitam"].map((k) => g.codes.filter((c) => g.standing(c, me).shade === k).length).join(" · ")}</b></div>
      <p class="note">${ne.type === "state" ? T("Next: state elections, {date}.", { date: esc(dl(g, ne.turn)) }) : T("Next: the general election, {date}.", { date: esc(dl(g, ne.turn)) })}</p>`;
  } else if (tab === "parliament") {
    const rows = Object.keys(g.s.parties).filter((q) => counts[q] || q === me).sort((a, b) => (counts[b] || 0) - (counts[a] || 0)).map((q) => {
      const b = g.blocOf(q), mood = g.s.mood[b] || 0, same = b === bloc, pact = !same && g.allied(me, q);
      const act = q === me || q === "BEBAS" ? "" : same ? `<span class="muted">${T("partner")}</span> ${gwChip(g, me, q)}` : pact ? `${gwChip(g, me, q)} <button class="btn small danger" data-act="break-pact" data-party="${esc(q)}">${T("Break pact")}</button>` : `<button class="btn small" data-act="propose-pact" data-party="${esc(q)}" ${g.s.parties[me].inf < 40 ? "disabled" : ""}><span class="long">${T("Propose pact")}</span><span class="short">${T("Pact")}</span> · 40</button>`;
      const lc = q === me || same ? 0 : Math.round(g.lureChance(me, q));
      const lure = lc ? ` <button class="btn small" data-act="lure" data-party="${esc(q)}" ${g.s.parties[me].inf < 80 || g.s.parties[me].ap < 2 ? "disabled" : ""} title="${T("Draw this party out of its coalition and into yours. 80 influence, 2 actions.")}">${T("Lure")} · ${lc}%</button>` : "";
      return `<tr class="${q === me ? "me" : ""}"><td>${ptag(q, 18)}</td><td class="hide-m">${b === q ? `<span class="muted">${T("alone")}</span>` : esc(blocName(b))}</td><td class="r num">${counts[q] || 0}</td><td title="${T("National mood")}">${mood > 1.2 ? `<span class="good">▲<span class="long"> ${T("rising")}</span></span>` : mood < -1.2 ? `<span class="bad">▼<span class="long"> ${T("sliding")}</span></span>` : `<span class="muted"><span class="long">${T("steady")}</span><span class="short">–</span></span>`}</td><td class="r">${act}${lure}</td></tr>`; }).join("");
    const myMood = g.s.mood[bloc] || 0, P = g.s.parties[me];
    body = `<div class="section">${T("National mood")}</div>
      <div class="kv"><span>${T("The rakyat's mood towards {bloc}", { bloc: esc(blocName(bloc)) })}</span><b class="${myMood > 1.2 ? "good" : myMood < -1.2 ? "bad" : ""}">${myMood > 3.5 ? T("A wave is building") : myMood > 1.2 ? T("Warming") : myMood < -3.5 ? T("Angry") : myMood < -1.2 ? T("Cooling") : T("Steady")}</b></div>
      <p class="note">${T("The mood moves every seat a little each month and counts for much more on polling day. A <i>jelajah</i>, a national roadshow of your leaders, lifts it.")}</p>
      <button class="btn" data-act="jelajah" ${P.inf < 60 || P.ap < 2 || myMood >= 6 ? "disabled" : ""}>${T("Jelajah nasional · 60 influence · 2 actions")}</button>
      <div class="section">${T("Parties")}</div>
      <p class="note">${T("A pact is a promise not to campaign against each other and to govern together. It costs 40 influence to propose, and a party you have fought in the last 18 months will rarely agree.")}</p>
      <table class="t"><tr><th>${T("Party")}</th><th class="hide-m">${T("Coalition")}</th><th class="r">${T("Seats")}</th><th>${T("Mood")}</th><th class="r"></th></tr>${rows}</table>
      <p class="note">${T("Lure: draw a junior partner out of its coalition and into yours, for 80 influence and 2 actions. A government that loses its majority this way falls without an election.")}</p>`;
  } else {
    const rows = g.seatsOf(me).map((c) => ({ c, i: g.st(c).mp })).sort((a, b) => g.stats(b.i).kar - g.stats(a.i).kar).map(({ c, i }) => { const p = g.person(i), s = g.stats(i);
      return `<tr class="clickable" data-act="goto" data-seat="${c}"><td>${avatar(g, i, me, 34)}</td><td><b>${esc(p.ballot)}</b><br><span class="muted">${esc(g.seat(c).name)}, ${esc(stateName(g.seat(c).state))}</span></td><td class="r num hide-m">${g.ageNow(p) || "—"}</td><td class="r num">${s.kar}</td><td class="r num">${s.pen}</td><td class="r num">${s.str}</td><td class="r num">${Math.round(g.loyalty(i))}</td></tr>`; }).join("");
    body = `<table class="t"><tr><th></th><th>${T("Member")}</th><th class="r hide-m">${T("Age")}</th><th class="r" title="Karisma">${T(STAT.kar)}</th><th class="r" title="Pentadbiran">${T(STAT.tad)}</th><th class="r" title="Strategi">${T(STAT.str)}</th><th class="r" title="Kesetiaan">${T(STAT.set)}</th></tr>${rows}</table>`;
  }
  modal(`<div class="modal-head"><div><div class="kicker">${T("Party headquarters")} · ${esc(dl(g))}</div><h2>${logo(me, 30)} ${esc(pfull(me))}</h2>
      <div class="tabs">${tabs.map(([k, n]) => `<button class="lens-btn" data-act="party-tab" data-tab="${k}" aria-pressed="${k === tab}">${T(n)}</button>`).join("")}</div></div><button class="icon-btn" data-act="close">✕</button></div>
    <div class="modal-body">${body}</div>`, { wide: true });
}

// ------------------------------------------------------------------ end of month
const withPartners = (list) => (list.length ? `<br><span class="muted">${T("with {parties}", { parties: list.map((q) => esc(pname(q))).join(", ") })}</span>` : "");
const govLine = (e, me) => { const lost = e.deposits?.[me] || 0; return `${(e.historic ? e.tsunami : e.changes.length >= e.total * 0.2 || (e.wave && e.changes.length >= e.total * 0.12)) ? `<b>${T("A political tsunami.")}</b> ` : ""}${e.gov.hung ? `${T("A hung Parliament: no coalition won a majority on its own, and the government was settled at Istana Negara.")} ` : ""}${lost ? `${TN(lost, "Your candidate lost the deposit in 1 seat (−{x}).", "Your candidates lost their deposits in {n} seats (−{x}).", { x: rm(R.DEPOSIT * lost) })} ` : ""}${e.gov.majority ? T("{n} of {total} seats.", { n: e.gov.seats, total: e.total }) : T("{n} of {total} seats — a minority government.", { n: e.gov.seats, total: e.total })} ${e.gov.partners.length ? T("Partners: {parties}.", { parties: e.gov.partners.map((q) => esc(pname(q))).join(", ") }) : T("It governs alone.")} ${TN(e.changes.length, "1 seat changed hands.", "{n} seats changed hands.")}`; };
const changesHTML = (g, e, me) => (e.changes.length ? `<div class="section">${T("Seats that changed hands")}</div><div class="note">${e.changes.slice(0, 60).map((x) => `${esc(g.seat(x.c).name)} <span class="muted">(${esc(pname(x.from))} → </span><b style="color:${x.to === me ? "var(--good)" : x.from === me ? "var(--bad)" : "inherit"}">${esc(pname(x.to))}</b><span class="muted">)</span>`).join(" · ")}</div>` : "");
const stateNote = () => T("The party leading a state government collects most of that state's revenue. Seats in Parliament do not change hands in a state election.");
// ---- sharing a result. The link's preview is written by the server (worker/miss.js) from checked numbers and
// the real party and election names only, so a shared link cannot be made to say anything else.
const SHARE_NETS = [
  ["whatsapp", "WhatsApp", (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`],
  ["facebook", "Facebook", (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`],
  ["x", "X", (u, t) => `https://x.com/intent/post?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`],
  ["telegram", "Telegram", (u, t) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`],
  ["threads", "Threads", (u, t) => `https://www.threads.net/intent/post?text=${encodeURIComponent(`${t} ${u}`)}`],
];
function geLabel(g) {
  const ix = app.index.scenarios.find((x) => x.id === g.s.scenario), n = Number(g.s.scenario.slice(3));
  return n ? T("GE{n} ({year})", { n, year: ix.year }) : T("the 1955 election");
}
function shareLink(g, seats, gov, net) {
  const u = new URL(`/${getLang()}/share/`, location.origin);
  for (const [k, v] of [["e", g.s.scenario], ["p", g.s.player], ["s", seats], ["g", gov], ["utm_source", net], ["utm_medium", "social"], ["utm_campaign", "result_share"]]) u.searchParams.set(k, v);
  return u.href;
}
function shareText(g, seats, gov) {
  const v = { party: pname(g.s.player), n: seats, total: g.codes.length, election: geLabel(g) };
  return gov ? T("I led {party} to {n} of {total} seats and formed the government in Tiga Negara, starting from {election}. Can you beat that?", v)
    : T("I led {party} to {n} of {total} seats in Tiga Negara, starting from {election}. Can you beat that?", v);
}
// gov: 0 opposition, 1 in the government, 2 leading it
function shareHTML(g, seats, gov) {
  if (!seats) return "";
  const text = shareText(g, seats, gov);
  return `<div class="share-row"><span class="kicker">${T("Share your result")}</span><div class="share-btns">
    ${typeof navigator !== "undefined" && navigator.share ? `<button class="btn small" data-act="share-native" data-s="${seats}" data-g="${gov}">${T("Share")}</button>` : ""}
    ${SHARE_NETS.map(([id, name, make]) => `<a class="btn small" target="_blank" rel="noopener" data-act="share-click" data-net="${id}" href="${esc(make(shareLink(g, seats, gov, id), text))}">${name}</a>`).join("")}
    <button class="btn small" data-act="share-copy" data-s="${seats}" data-g="${gov}">${T("Copy link")}</button></div></div>`;
}
function electionHTML(g, e) {
  const me = g.s.player;
  if (e.type === "state") {
    return `<div class="modal-head"><div><div class="kicker">${esc(edate(g, e))}</div><h2>${T("State elections")}</h2></div></div><div class="modal-body">
      <table class="t"><tr><th>${T("State")}</th><th>${T("New government")}</th><th>${T("Seats won by party")}</th><th></th></tr>${e.results.map((r) => `<tr class="${r.gov.lead === me ? "me" : ""}"><td>${esc(stateName(r.state))}</td><td>${ptag(r.gov.lead, 18)}${withPartners(r.gov.partners)}</td>
        <td>${Object.entries(r.counts).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<span class="chip">${logo(p, 14)} ${n}</span>`).join(" ")}</td><td>${r.changed ? `<span class="badge">${T("changed from {party}", { party: esc(pname(r.prevLead)) })}</span>` : ""}</td></tr>`).join("")}</table>
      <p class="note">${stateNote()}</p></div>
      <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`;
  }
  const parties = [...new Set([...Object.keys(e.before), ...Object.keys(e.after)])].sort((a, b) => (e.after[b] || 0) - (e.after[a] || 0));
  const govSet = new Set([e.gov.lead, ...e.gov.partners]);
  return `<div class="modal-head"><div><div class="kicker">${esc(edate(g, e))} · ${T("General election")}</div><h2>${T("{party} forms the government", { party: esc(pname(e.gov.lead)) })}</h2></div></div><div class="modal-body">
    <div class="stack" style="height:16px;margin-top:12px">${parties.map((p) => `<i style="width:${((e.after[p] || 0) * 100) / e.total}%;background:${partyColor(p)}" title="${esc(pname(p))} ${e.after[p] || 0}"></i>`).join("")}</div>
    <p class="note">${govLine(e, me)}</p>
    <table class="t"><tr><th>${T("Party")}</th><th class="r hide-m">${T("Before")}</th><th class="r">${T("Now")}</th><th class="r">${T("Change")}</th><th></th></tr>${parties.map((p) => { const d = (e.after[p] || 0) - (e.before[p] || 0); return `<tr class="${p === me ? "me" : ""}"><td>${ptag(p, 18)}</td><td class="r num hide-m">${e.before[p] || 0}</td><td class="r num"><b>${e.after[p] || 0}</b></td><td class="r num ${d > 0 ? "good" : d < 0 ? "bad" : "muted"}">${d > 0 ? "+" : ""}${d}</td><td>${p === e.gov.lead ? `<span class="badge">${T("leads government")}</span>` : govSet.has(p) ? `<span class="badge">${T("in government")}</span>` : ""}</td></tr>`; }).join("")}</table>
    ${shareHTML(g, e.after[me] || 0, e.gov.lead === me ? 2 : e.gov.partners.includes(me) ? 1 : 0)}
    ${changesHTML(g, e, me)}${seatListHTML(g, e)}</div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`;
}
// One seat's count as declared: every candidate, votes on the seat's usual turnout, and the majority.
function seatResultHTML(g, c, last, head = true) {
  const seat = g.seat(c), res = last.res, w = res[0], cast = (seat.electors * (seat.turnout || 75)) / 100;
  const gain = w.p !== last.from, top = Math.max(...res.map((r) => r.v), 1);
  const rows = res.map((r, k) => `<div class="res-row ${k === 0 ? "won" : ""}">${logo(r.p, 20)}<span class="nm">${r.i != null && g.person(r.i) ? `${esc(g.person(r.i).ballot)} ` : ""}<span class="muted">${esc(pname(r.p))}</span></span><span class="num">${r.u ? T("unopposed") : `${fmt(Math.round((cast * r.v) / 100))} · ${r.v.toFixed(1)}%`}</span><div class="res-bar"><i style="width:${(r.v * 100) / top}%;background:${partyColor(r.p)}"></i></div></div>`).join("");
  const maj = res[1] ? `<div class="kv"><span>${T("Majority")}</span><b class="num">${fmt(Math.round((cast * (w.v - res[1].v)) / 100))} · ${(w.v - res[1].v).toFixed(1)}</b></div>` : "";
  return `${head ? `<div class="sr-head"><div><b>${esc(seat.name)}</b> <span class="muted">${c} · ${esc(stateName(seat.state))}</span></div>${gain ? `<span class="badge gain">${T("GAIN")} <span class="from">${T("from {party}", { party: esc(pname(last.from)) })}</span></span>` : `<span class="badge">${T("hold")}</span>`}</div>` : ""}${rows}${maj}`;
}
// every seat of a general election, state by state; a row opens the count
function seatListHTML(g, e) {
  if (!e.results?.[0]?.res) return "";
  const by = {}; for (const r of e.results) (by[g.seat(r.c).state] ||= []).push(r);
  return `<div id="en-seat" class="en-seat"><span class="muted">${T("Choose a seat, on the map or in the list, to see its count.")}</span></div>
    <details class="en-all"><summary class="section">${T("Every seat")}</summary>${Object.keys(by).sort().map((st) => `<div class="en-state">${esc(stateName(st))}</div>${by[st].sort((a, b) => a.c.localeCompare(b.c)).map((r) => `<button class="en-row ${r.party !== r.from ? "gain" : ""}" data-act="en-seat" data-c="${r.c}"><span class="c muted">${r.c}</span><span class="n">${esc(g.seat(r.c).name)}</span>${ptag(r.party, 15)}<span class="num">${r.pct.toFixed(0)}%</span><span class="num muted">+${r.margin.toFixed(0)}</span>${r.party !== r.from ? `<b class="g">${T("GAIN")}</b>` : "<b></b>"}</button>`).join("")}`).join("")}</details>`;
}
// Election night: seats are declared one at a time, safest first, on a small map of the peninsula.
function electionNight(g, e, onClose) {
  const me = g.s.player, v = app.view, geo = app.geo, speed = ANIM_SPEED[app.anim] || 1;
  const national = e.type === "national";
  const done = () => { v.crossfade(300); v.release(); refresh(); };
  // the player's verdict: in government (or running a state) or not
  const won = national ? [e.gov.lead, ...e.gov.partners].includes(me) : e.results.some((r) => r.gov.lead === me || r.gov.partners?.includes(me));
  if (!animOn()) { done(); sound.play(won ? "fanfare" : "sad"); return modal(electionHTML(g, e), { wide: true, onClose }); }
  sound.hold("tension");
  const colour = new Map(), flash = new Map(), BLANK = "#27323f";
  let steps, total, parties = [], counts = {}, majority = 0;
  if (national) {
    const jitter = (c) => (c.split("").reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) % 997, 7) / 997) * 14;
    steps = e.results.slice().sort((a, b) => (b.margin - (b.party !== b.from ? 18 : 0) + jitter(b.c)) - (a.margin - (a.party !== a.from ? 18 : 0) + jitter(a.c)));
    total = e.total; majority = Math.floor(total / 2) + 1;
    parties = [...new Set([...Object.keys(e.before), ...Object.keys(e.after)])].filter((p) => (e.before[p] || 0) + (e.after[p] || 0) > 0).sort((a, b) => (e.after[b] || 0) - (e.after[a] || 0));
  } else { steps = e.results; total = steps.length; }
  const govSet = national ? new Set([e.gov.lead, ...e.gov.partners]) : null;
  const side = national
    ? `<div class="en-count">${T(`<b id="en-n">0</b> of {total} seats declared`, { total })}</div>
       <div class="en-bar"><div class="stack" id="en-stack">${parties.map((p) => `<i data-p="${esc(p)}" style="width:0;background:${partyColor(p)}" title="${esc(pname(p))}"></i>`).join("")}</div><span class="en-maj" style="left:${(majority * 100) / total}%"></span></div>
       <div class="en-majlab">${T("{n} seats for a majority", { n: majority })}</div>
       <table class="t en-table"><tr><th>${T("Party")}</th><th class="r hide-m">${T("Before")}</th><th class="r">${T("Now")}</th><th class="r">${T("Change")}</th><th></th></tr>${parties.map((p) => `<tr data-p="${esc(p)}" class="${p === me ? "me" : ""}"><td>${ptag(p, 18)}</td><td class="r num hide-m">${e.before[p] || 0}</td><td class="r num"><b class="now">0</b></td><td class="r num chg muted">·</td><td class="tag"></td></tr>`).join("")}</table>
       <div class="en-ticker" id="en-ticker"></div>
       <div id="en-seat" class="en-seat"><span class="muted">${T("Choose a seat, on the map or in the list, to see its count.")}</span></div>`
    : `<table class="t en-table"><tr><th>${T("State")}</th><th>${T("New government")}</th><th>${T("Seats won")}</th></tr>${steps.map((r, i) => `<tr data-i="${i}" class="pending ${r.gov.lead === me ? "me" : ""}"><td>${esc(stateName(r.state))}</td><td>${ptag(r.gov.lead, 18)}${withPartners(r.gov.partners)}${r.changed ? `<br><span class="badge">${T("changed from {party}", { party: esc(pname(r.prevLead)) })}</span>` : ""}</td>
        <td>${Object.entries(r.counts).sort((a, b) => b[1] - a[1]).map(([p, n]) => `<span class="chip">${logo(p, 14)} ${n}</span>`).join(" ")}</td></tr>`).join("")}</table>`;
  modal(`<div class="modal-head"><div><div class="kicker">${esc(edate(g, e))} · ${national ? T("General election") : T("State elections")}</div><h2 id="en-title">${national ? T("Election night") : T("The states decide")}</h2></div></div>
    <div class="modal-body"><div class="en-grid ${national ? "" : "state"}"><canvas id="en-map" class="en-map"></canvas><div class="en-side">${side}</div></div>
      <div id="en-final" class="en-final" hidden></div></div>
    <div class="modal-foot"><button class="btn" data-act="en-skip" id="en-skip">${T("Skip to the result")}</button><button class="btn gold" data-act="close" id="en-continue" hidden>${T("Continue")}</button></div>`, { wide: true, onClose: () => { modal.finish = null; sound.release(); if (!finished) { finished = true; done(); } onClose?.(); } });
  const cv = $("#en-map");
  if (national) cv.addEventListener("click", (ev) => {
    const c = miniMapHit(cv, geo, ev.clientX, ev.clientY); if (!c) return;
    $("#en-seat").innerHTML = colour.has(c) && g.st(c).last ? seatResultHTML(g, c, g.st(c).last) : `<div class="sr-head"><div><b>${esc(g.seat(c).name)}</b> <span class="muted">${c} · ${esc(stateName(g.seat(c).state))}</span></div></div><span class="muted">${T("Not declared yet.")}</span>`;
    flash.set(c, performance.now()); paint();
  });
  const paint = () => drawMiniMap(cv, geo, (c) => colour.get(c) || BLANK, flash);
  let i = 0, finished = false, nextAt = performance.now() + 500 / speed;
  const declare = (k, quiet) => {
    const now = performance.now();
    if (national) {
      const r = steps[k], gain = r.party !== r.from;
      counts[r.party] = (counts[r.party] || 0) + 1;
      colour.set(r.c, partyColor(r.party)); if (!quiet) flash.set(r.c, now);
      v.release([r.c]);
      if (quiet) return;
      sound.play("tick", { gain });
      const row = document.querySelector(`.en-table tr[data-p="${CSS.escape(r.party)}"]`);
      if (row) { row.querySelector(".now").textContent = counts[r.party]; if (gain) { row.classList.remove("bump"); void row.offsetWidth; row.classList.add("bump"); } }
      const seg = document.querySelector(`#en-stack i[data-p="${CSS.escape(r.party)}"]`); if (seg) seg.style.width = `${(counts[r.party] * 100) / total}%`;
      $("#en-n").textContent = k + 1;
      const tk2 = $("#en-ticker");
      tk2.insertAdjacentHTML("afterbegin", `<div class="${gain ? "gain" : ""}" data-act="en-seat" data-c="${r.c}">${gain ? `<b>${T("GAIN")}</b> ` : ""}${esc(g.seat(r.c).name)} — ${logo(r.party, 14)} ${esc(pname(r.party))}${gain ? ` <span class="muted">${T("from {party}", { party: esc(pname(r.from)) })}</span>` : ` <span class="muted">${T("hold")}</span>`} <span class="muted num">${r.pct.toFixed(0)}%</span></div>`);
      while (tk2.children.length > 5) tk2.lastChild.remove();
    } else {
      const r = steps[k];
      for (const c of g.stateSeats[r.state]) { colour.set(c, r.gov.lead ? partyColor(r.gov.lead) : BLANK); if (!quiet) flash.set(c, now); }
      document.querySelector(`.en-table tr[data-i="${k}"]`)?.classList.remove("pending");
      if (!quiet) sound.play("stamp");
    }
  };
  const finish = () => {
    if (finished) return; finished = true;
    for (; i < steps.length; i++) declare(i, true);
    cancelAnimationFrame(modal.raf);
    if (national) {
      $("#en-n").textContent = total;
      for (const p of parties) {
        const row = document.querySelector(`.en-table tr[data-p="${CSS.escape(p)}"]`), n = e.after[p] || 0, d = n - (e.before[p] || 0);
        row.querySelector(".now").textContent = n;
        const chg = row.querySelector(".chg"); chg.textContent = `${d > 0 ? "+" : ""}${d}`; chg.className = `r num chg ${d > 0 ? "good" : d < 0 ? "bad" : "muted"}`;
        row.querySelector(".tag").innerHTML = p === e.gov.lead ? `<span class="badge"><span class="long">${T("leads government")}</span><span class="short">${T("leads")}</span></span>` : govSet.has(p) ? `<span class="badge"><span class="long">${T("in government")}</span><span class="short">${T("in gov")}</span></span>` : "";
        const seg = document.querySelector(`#en-stack i[data-p="${CSS.escape(p)}"]`); if (seg) seg.style.width = `${(n * 100) / total}%`;
      }
      $("#en-ticker").hidden = true;
      $("#en-title").textContent = T("{party} forms the government", { party: pname(e.gov.lead) });
      $("#en-final").innerHTML = `<p class="note">${govLine(e, me)}</p>${changesHTML(g, e, me)}${seatListHTML(g, e).replace(/<div id="en-seat"[^]*?<\/div>\s*/, "")}`;
    } else {
      document.querySelectorAll(".en-table tr.pending").forEach((r) => r.classList.remove("pending"));
      $("#en-title").textContent = T("State elections");
      $("#en-final").innerHTML = `<p class="note">${stateNote()}</p>`;
    }
    $("#en-title").classList.add("stamp");
    sound.play(won ? "fanfare" : "sad");
    if (national) celebrate([partyColor(e.gov.lead), ...e.gov.partners.slice(0, 2).map(partyColor), "#ffe9a8"], 7);
    else celebrate(["#ffe9a8", "#fff3cf", partyColor(me)], 3);
    $("#en-final").hidden = false; $("#en-skip").hidden = true; $("#en-continue").hidden = false;
    paint(); done();
  };
  modal.finish = finish;
  const tick = (now) => {
    if (finished || !cv.isConnected) return;
    while (i < steps.length && now >= nextAt) {
      declare(i, false); i++;
      const left = steps.length - i;
      nextAt += (national ? (left > total * 0.4 ? 26 : left > 12 ? 58 : 150) : 520) / speed;
    }
    paint();
    if (i >= steps.length && now >= nextAt + 250 / speed) return finish();
    modal.raf = requestAnimationFrame(tick);
  };
  paint();
  modal.raf = requestAnimationFrame(tick);
}
// The month plays out on the map: rival columns march, clash, and seats change colour.
// ---- the battle tour: at the end of a turn the camera visits each fight in turn and shows how it
// went. A tap or Space moves on to the next fight; Skip (or Esc) ends the tour and lists them all.
const TOUR_MAX = 6;
function tourPick(g, battles) {
  const me = g.s.player, v = app.view;
  const weight = (b) => (b.defender === me || b.attacker === me ? 1000 : 0) + (b.flipped || b.pujuk ? 500 : 0) + (g.allied(me, b.defender) || g.allied(me, b.attacker) ? 100 : 0) + (b.swing || 0);
  const list = battles.filter((b) => b.to && v.geo?.shapes[b.to] && (b.pujuk || (b.from && v.geo.shapes[b.from]))).sort((a, b) => weight(b) - weight(a)).slice(0, TOUR_MAX);
  // north to south, so the camera sweeps down the Peninsula instead of zigzagging
  return list.sort((a, b) => v.geo.shapes[a.to].pt[1] - v.geo.shapes[b.to].pt[1]);
}
function battleResult(g, b) {
  if (b.pujuk) return esc(say(b.msg));
  const seat = esc(g.seat(b.to).name);
  return b.flipped ? T("{seat} falls to {party}", { seat, party: esc(pname(b.attacker)) })
    : b.win ? T(g.s.camp ? "{party} wins the campaign" : "{party} wins the ground", { party: esc(pname(b.attacker)) }) : T("{party} holds firm", { party: esc(pname(b.defender)) });
}
// "+ PKR" after a side that allies came to help
const helpers = (groups) => { const ps = [...new Set((groups || []).map((x) => x.p))]; return ps.length ? ` <span class="muted">+</span> ${ps.map((p) => ptag(p, 14)).join(" ")}` : ""; };
// is the player in this fight, on either side or as a helper?
const inFight = (g, b) => { const me = g.s.player; return !b.pujuk && (b.attacker === me || b.defender === me || [...(b.aidA || []), ...(b.aidD || [])].some((x) => x.p === me)); };
const fromTag = (g, b) => (b.from ? ` <span class="muted from">${T("from {seat}", { seat: esc(g.seat(b.from).name) })}</span>` : "");
function tourRes(g, b, done, card = false) {
  const me = g.s.player, bad = !b.pujuk && (b.defender === me ? b.win : b.attacker === me ? !b.win : false);
  return `<div class="bc-res ${done ? "in" : ""} ${bad ? "bad" : ""}">${done ? `${battleResult(g, b)}${b.pujuk ? "" : ` <span class="num muted">· ${T("{x} pts to {party}", { x: b.swing.toFixed(1), party: esc(pname(b.attacker)) })}</span>${card ? "" : ` ${supMini(b)}`}`}` : "&nbsp;"}</div>`;
}
// The turun padang result card: each party's support in the seat before and after, the numbers rolling
// from one to the other and the bars growing or shrinking. Sits under the caption; a tap moves on.
function resPopHTML(g, b) {
  const ps = [...new Set([...Object.keys(b.sup1), ...Object.keys(b.sup0)])].sort((x, y) => (b.sup1[y] || 0) - (b.sup1[x] || 0)).slice(0, 4);
  const me = g.s.player, bad = b.defender === me ? b.win : b.attacker === me ? !b.win : false;
  return `<div class="rp-head"><span class="kicker">${T("Support in {seat}", { seat: esc(g.seat(b.to).name) })}</span>
      <div class="rp-title ${bad ? "bad" : ""}">${battleResult(g, b)}</div></div>
    ${ps.map((q) => { const a = b.sup0[q] || 0, z = b.sup1[q] || 0, d = z - a;
      return `<div class="rp-row ${q === me ? "me" : ""}" data-a="${a}" data-z="${z}" style="--c:${partyColor(q)}">
        ${logo(q, 34)}<div class="rp-mid"><div class="rp-name">${esc(pname(q))}</div><div class="rp-bar"><i style="width:${a}%"></i></div></div>
        <div class="rp-val"><b class="num rp-num">${a.toFixed(1)}%</b><span class="rp-d num ${d > 0.05 ? "good" : d < -0.05 ? "bad" : ""}">${Math.abs(d) < 0.05 ? "±0" : (d > 0 ? "+" : "−") + Math.abs(d).toFixed(1)}</span></div></div>`; }).join("")}`;
}
function resPop(g, b, cap) {
  if (b.pujuk || !b.sup0 || !b.sup1) return null;
  const el = document.createElement("div");
  el.className = "panel res-pop"; el.setAttribute("role", "status"); el.innerHTML = resPopHTML(g, b);
  document.body.appendChild(el);
  // under the caption; beside it when there is no room below (a phone on its side)
  const r = cap.getBoundingClientRect(), h = el.offsetHeight;
  if (r.bottom + 10 + h < innerHeight - 8) { el.style.top = `${r.bottom + 10}px`; el.style.left = `${r.left + r.width / 2}px`; el.style.width = `${Math.max(r.width, 300)}px`; }
  else { el.classList.add("side"); el.style.top = `${r.top}px`; el.style.left = `${Math.min(r.right + 10, innerWidth - el.offsetWidth - 8)}px`; }
  el.addEventListener("click", () => app.bt?.next?.());
  const speed = ANIM_SPEED[app.anim] || 1, dur = 1100 / speed, rows = [...el.querySelectorAll(".rp-row")];
  const run = () => {
    sound.play("note");
    rows.forEach((row) => { row.querySelector(".rp-bar i").style.width = `${row.dataset.z}%`; row.classList.add("go"); });
    const t0 = performance.now();
    const step = (now) => {
      if (!el.isConnected) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      for (const row of rows) { const a = +row.dataset.a, z = +row.dataset.z; row.querySelector(".rp-num").textContent = `${(a + (z - a) * e).toFixed(1)}%`; }
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  if (animOn()) { el.style.setProperty("--rp-dur", `${dur}ms`); setTimeout(run, 280 / speed); } else rows.forEach((row) => { row.querySelector(".rp-bar i").style.width = `${row.dataset.z}%`; row.querySelector(".rp-num").textContent = `${(+row.dataset.z).toFixed(1)}%`; row.classList.add("go"); });
  return () => { el.classList.add("out"); setTimeout(() => el.remove(), 200); };
}
function tourCap(g, b, kicker, stage) {
  const seat = esc(g.seat(b.to).name);
  return `<div class="bc-top"><span class="kicker">${kicker}</span><button class="btn small" data-act="bt-skip">${T("Skip")} ⏭</button></div>
    <div class="bc-line">${b.pujuk ? `${ptag(b.attacker)} <span class="muted">→</span> <b>${seat}</b>` : `${ptag(b.attacker)}${helpers(b.aidA)}${fromTag(g, b)} <span class="muted">${T("vs")}</span> ${ptag(b.defender)}${helpers(b.aidD)} <span class="muted">·</span> <b>${seat}</b>`}</div>
    ${stage ? `<canvas class="bc-stage" aria-hidden="true"></canvas>` : ""}${tourRes(g, b, false)}`;
}
// Keep the fight clear of the caption: the caption's box is added to the map's padding while it shows.
function capPad(v, cap) {
  const old = { ...v.pad }, r = cap.getBoundingClientRect();
  if (isLandPhone()) v.pad.left = Math.max(v.pad.left, r.right + 6); else v.pad.top = Math.max(v.pad.top, r.bottom + 6);
  return () => { v.pad = old; };
}
function stageFor(g, b, canvas) {
  if (!canvas) return null;
  const st = app.stage = new Stage(canvas), logo = (p) => { const im = new Image(); im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(partyLogoSVG(p, 64)); return im; };
  const side = (gr) => (gr || []).map((x) => ({ color: partyColor(x.p), ink: partyInk(x.p) }));
  st.play({ colorA: partyColor(b.attacker), inkA: partyInk(b.attacker), colorB: partyColor(b.defender), inkB: partyInk(b.defender), logoA: logo(b.attacker), logoB: logo(b.defender),
    typesA: (b.attTypes || []).map((t) => UNIT_ICON[t] || "•"), typesD: (b.defTypes || []).map((t) => UNIT_ICON[t] || "•"), aidA: side(b.aidA), aidD: side(b.aidD),
    win: b.win, flipped: b.flipped, ratio: b.ratio, cls: g.seat(b.to).cls, seed: g.s.turn * 977 + [...b.to].reduce((a, c) => a * 31 + c.charCodeAt(0), 7), speed: ANIM_SPEED[app.anim] || 1 });
  // horns and crowds while they march, drums at the clash, then a cheer or a groan from the player's side
  const me = g.s.player, att = b.attacker === me || (b.aidA || []).some((x) => x.p === me);
  sound.fight({ speed: ANIM_SPEED[app.anim] || 1 });
  st.decided.then(() => sound.play((att ? b.win : !b.win) ? "cheer" : "groan"));
  return st;
}
async function battleTour(battles, { kicker, home: goHome = true } = {}) {
  const g = app.game, v = app.view, cap = $("#battle-cap");
  const list = tourPick(g, battles);
  const out = { skipped: false, shown: 0, total: battles.filter((b) => b.to).length };
  if (!list.length) return out;
  const home = { ...v.cam }, bt = app.bt = { skip: false, next: null };
  // a pause that a tap cuts short
  const pause = (ms) => new Promise((done) => { bt.next = done; setTimeout(done, ms / (ANIM_SPEED[app.anim] || 1)); });
  // phones have no room for the seat panel and the fight at once: it steps aside while the tour plays
  document.body.classList.add("touring"); syncPad();
  sound.hold("battle");
  for (const [i, b] of list.entries()) {
    if (bt.skip) break;
    v.skipAll = false;
    const mine = inFight(g, b);
    cap.innerHTML = tourCap(g, b, kicker || T("Battle {i} of {n}", { i: i + 1, n: list.length }), mine); cap.hidden = false; cap.classList.toggle("has-stage", mine); replay(cap);
    const unpad = capPad(v, cap);
    const stage = stageFor(g, b, cap.querySelector(".bc-stage"));
    await v.spotlight(b.pujuk ? [b.to] : [b.from, b.to, ...aidSeats(b)], 560);
    if (bt.skip) { unpad(); break; }
    if (b.pujuk) { sound.play("flip"); await v.addFx(flipFx(v, b.to)); }
    else {
      if (!stage) sound.play("march");
      await Promise.all([v.addFx(marchFx(v, b.from, b.to, { color: partyColor(b.attacker), ink: partyInk(b.attacker), icons: b.attTypes.map((t) => UNIT_ICON[t]), attack: true })), ...aidFx(v, b).map((fx) => v.addFx(fx)), stage?.decided]);
      await v.addFx(clashFx(v, b.to, { colorA: partyColor(b.attacker), colorB: partyColor(b.defender), win: b.win }));
      if (b.flipped) { sound.play("flip"); await v.addFx(flipFx(v, b.to)); } else v.release([b.from, b.to]);
    }
    out.shown++;
    if (!bt.skip) {
      const hide = resPop(g, b, cap);
      cap.querySelector(".bc-res").outerHTML = tourRes(g, b, true, !!hide);
      v.skipAll = false;
      await pause(hide ? 3000 : stage ? 2000 : 1300);
      hide?.();
    }
    stage?.stop(); app.stage = null; unpad();
  }
  out.skipped = bt.skip;
  sound.release();
  app.stage?.stop(); app.stage = null;
  cap.hidden = true; cap.classList.remove("has-stage"); app.bt = null; v.skipAll = false;
  document.body.classList.remove("touring"); syncPad();
  if (!out.skipped && goHome) await v.flyTo(home, 480);
  return out;
}
function skipTour() { if (app.bt) { app.bt.skip = true; app.bt.next?.(); } app.stage?.finish(); app.scene?.finish(); app.view.skipFx(); }
// ---- a monthly event plays out: the camera flies over the seats it touches, they light up, and a
// small scene plays in the caption box (floods, a boom, a scandal, a new highway, protests)
const EV_ICON = { flood: ["🌧️", "#8fc3ff"], boom: ["💰", "#ffd45e"], scandal: ["📰", "#ff9a80"], highway: ["🛣️", "#9be39b"], protest: ["✊", "#ffb36b"] };
async function eventShow(g, ev) {
  const v = app.view, cap = $("#battle-cap"), kind = EV_ICON[ev.kind] ? ev.kind : "flood", [icon, tint] = EV_ICON[kind];
  const speed = ANIM_SPEED[app.anim] || 1, bt = app.bt = { skip: false, next: null };
  const pause = (ms) => new Promise((done) => { bt.next = done; setTimeout(done, ms / speed); });
  const where = ev.state ? stateName(ev.state) : ev.kind === "scandal" ? pname(ev.party) : T("Across the Peninsula");
  cap.innerHTML = `<div class="bc-top"><span class="kicker">${icon} ${T("Event")} · ${esc(where)}</span><button class="btn small" data-act="bt-skip">${T("Skip")} ⏭</button></div>
    <div class="bc-line"><b>${esc(say(ev.title))}</b></div><canvas class="bc-stage" aria-hidden="true"></canvas><div class="bc-res in ev-text">${esc(say(ev.text))}</div>`;
  cap.hidden = false; cap.classList.add("has-stage"); replay(cap);
  document.body.classList.add("touring"); syncPad();
  const unpad = capPad(v, cap), seats = (ev.seats || []).filter((c) => g.st(c));
  const logoImg = ev.party ? Object.assign(new Image(), { src: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(partyLogoSVG(ev.party, 64)) }) : null;
  const sc = app.scene = new EventScene(cap.querySelector(".bc-stage"));
  let ended = Promise.resolve();
  try { ended = sc.play({ kind, color: ev.party ? partyColor(ev.party) : null, ink: ev.party ? partyInk(ev.party) : null, logo: logoImg, speed, seed: g.s.turn * 131 + 7,
    labels: { aid: T("AID"), news: T("PENINSULA DAILY"), headline: T("SCANDAL!"), stamp: T("LEAKED"), place: where, placard: T("LOWER PRICES") } }); } catch (e) { console.warn("event scene", e); }
  sound.play("ev_" + kind, { speed });
  if (seats.length) await v.spotlight(seats, 620);
  if (!bt.skip) seats.filter((c) => v.onScreen(c, 0)).slice(0, 18).forEach((c, i) => setTimeout(() => { if (!bt.skip) seatFx(c, icon, tint); }, (i * 90) / speed));
  if (!bt.skip) await Promise.race([ended, new Promise((done) => (bt.next = done))]);
  if (!bt.skip) await pause(900);
  sc.stop(); app.scene = null; unpad();
  cap.hidden = true; cap.classList.remove("has-stage"); app.bt = null; v.skipAll = false;
  document.body.classList.remove("touring"); syncPad();
}
// every fight of the turn in one table: shown when the tour was skipped, cut short or not played
function battleSummaryHTML(g, battles, foot) {
  const me = g.s.player, rows = battles.filter((b) => b.to);
  return `<div class="modal-head"><div><div class="kicker">${esc(dl(g))}</div><h2>${T("Battles this month")}</h2></div></div>
    <div class="modal-body"><table class="t bt-sum"><tr><th>${T("Seat")}</th><th>${T("Rivals")}</th><th>${T("Result")}</th><th class="r">${T("Swing")}</th></tr>
    ${rows.map((b) => { const bad = !b.pujuk && (b.defender === me ? b.win : b.attacker === me ? !b.win : false), mine = b.defender === me || b.attacker === me;
      return `<tr class="${mine ? "me" : ""}"><td><b>${esc(g.seat(b.to).name)}</b>${b.from ? `<div class="muted from">${T("from {seat}", { seat: esc(g.seat(b.from).name) })}</div>` : ""}</td><td>${b.pujuk ? ptag(b.attacker, 16) : `${ptag(b.attacker, 16)}${helpers(b.aidA)} <span class="muted">${T("vs")}</span> ${ptag(b.defender, 16)}${helpers(b.aidD)}`}</td><td class="${bad ? "bad" : b.flipped || b.pujuk ? "good" : ""}">${battleResult(g, b)}</td><td class="r num">${b.pujuk ? "" : `${b.swing.toFixed(1)}<div>${supMini(b)}</div>`}</td></tr>`; }).join("")}</table></div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${foot || T("Continue")}</button></div>`;
}
function divisionToast(d) {
  const parts = [];
  if (d.kerja) parts.push(TN(d.kerja, "1 on groundwork", "{n} on groundwork"));
  if (d.bina) parts.push(TN(d.bina, "1 developed", "{n} developed"));
  if (d.jentera) parts.push(TN(d.jentera, "1 raised jentera", "{n} raised jentera"));
  if (d.pertahan) parts.push(TN(d.pertahan, "1 holding the line", "{n} holding the line"));
  if (!parts.length) return;
  toast(`${T("Your divisions: {list}", { list: parts.join(" · ") })}${d.spent ? ` · ${rm(d.spent)}` : ""}`);
}
// ---- the campaign period
const kindsRow = (k) => [[N("Straight fights"), k.straight, 1], [N("Three-cornered"), k.three, 2], [N("Multi-cornered"), k.multi, 3], [N("Won unopposed"), k.unopposed, 0]]
  .map(([n, v, i]) => `<div class="camp-stat"><b class="num" style="color:${CONTEST_COL[i]}">${v || 0}</b><span>${T(n)}</span></div>`).join("");
// the closest fights involving the player, from a poll
function hotSeats(g, poll, n = 6) {
  const me = g.s.player;
  const list = poll.close.filter((x) => x.party === me || x.second === me || g.allied(me, x.party) !== g.allied(me, x.second)).slice(0, n);
  if (!list.length) return `<p class="note">${T("No close fights involving you.")}</p>`;
  return `<table class="t hot"><tr><th>${T("Seat")}</th><th>${T("Leading")}</th><th class="r">${T("Margin")}</th></tr>${list.map((x) => `<tr data-act="goto" data-seat="${x.c}" class="${x.party === me ? "me" : ""}"><td>${esc(g.seat(x.c).name)}</td><td>${ptag(x.party, 16)} <span class="muted">${T("over")}</span> ${ptag(x.second, 16)}</td><td class="r num">${x.margin.toFixed(1)}</td></tr>`).join("")}</table>`;
}
function pollBars(g, poll, prev) {
  const total = Object.keys(g.s.camp.contests).length, need = Math.floor(total / 2) + 1, me = g.s.player;
  const rows = Object.entries(poll.seats).sort((a, b) => b[1] - a[1]).slice(0, 7);
  const max = Math.max(need, ...rows.map(([, n]) => n));
  return `<div class="poll">${rows.map(([p, n]) => { const d = prev ? n - (prev.seats[p] || 0) : 0; return `<div class="poll-row ${p === me ? "me" : ""}"><span class="nm">${ptag(p, 16)}</span><span class="bar"><i style="width:${(n / max) * 100}%;background:${partyColor(p)}"></i>${g.s.camp.type === "national" ? `<em style="left:${(need / max) * 100}%"></em>` : ""}</span><b class="num">${n}</b><span class="num delta ${d > 0 ? "good" : d < 0 ? "bad" : "muted"}">${d > 0 ? "▲" + d : d < 0 ? "▼" + -d : "·"}</span></div>`; }).join("")}
    ${g.s.camp.type === "national" ? `<div class="note">${T("{n} seats for a majority. Projected on today's support; polling day has its own luck.", { n: need })}</div>` : `<div class="note">${T("Projected on today's support; polling day has its own luck.")}</div>`}</div>`;
}
function lineupNote(g, L) {
  if (!L) return "";
  const names = (cs) => esc(cs.map((c) => g.seat(c).name).join(", "));
  const swapped = (L.swaps || []).flatMap((i) => [g.s.camp.talks[i].give]);
  const parts = [[swapped, N("Won in seat swaps: {seats}.")], [L.claim, N("Taken over from partners: {seats}.")], [L.clash, N("Standing against an ally: {seats}.")], [L.open, N("New seats contested: {seats}.")], [L.down, N("Stood down: {seats}.")], [L.conceded || [], N("Given up to partners: {seats}.")]]
    .filter(([cs]) => cs.length).map(([cs, k]) => T(k, { seats: names(cs) }));
  for (const x of L.spoilers || []) parts.push(`<span class="bad">${T("{ally} fields spoilers against you in {seats}.", { ally: esc(pname(x.q)), seats: names(x.seats) })}</span>`);
  return parts.length ? `<p class="note">${parts.join(" ")}</p>` : "";
}
function nominationHTML(g) {
  const camp = g.s.camp, me = g.s.player, k = camp.kinds;
  const mine = Object.keys(camp.contests).filter((c) => camp.contests[c].includes(me));
  const free = Object.entries(camp.unopposed).filter(([, p]) => p === me).map(([c]) => g.seat(c).name);
  const weak = g.weakIncumbents(me);
  return `<div class="modal-head"><div><div class="kicker">${esc(dl(g))} · ${T(camp.type === "national" ? "General election" : "State elections")}</div><h2>${T("Nomination day")}</h2></div></div>
    <div class="modal-body">
      <p>${camp.type === "national" ? T("Parliament is dissolved. At the nomination centres the candidates have filed their papers: the ballot is set in {n} seats.", { n: Object.keys(camp.contests).length }) : T("The state assemblies are dissolved and the candidates have filed their papers for {n} state contests.", { n: Object.keys(camp.contests).length })}</p>
      <div class="camp-stats">${kindsRow(k)}</div>
      ${camp.pacts ? `<p class="note">${TN(camp.pacts, "Partners in a pact stood down for each other in 1 seat, to keep it a one-on-one fight.", "Partners in a pact stood down for each other in {n} seats, to keep them one-on-one fights.")}</p>` : ""}
      <div class="section">${T("Your line-up")}</div>
      <p>${TN(mine.length, "{party} fields 1 candidate.", "{party} fields {n} candidates.", { party: `<b>${esc(pfull(me))}</b>` })} ${free.length ? T("Won unopposed: {seats}.", { seats: esc(free.join(", ")) }) : ""}</p>
      ${lineupNote(g, camp.lineup)}
      ${weak.length && camp.week === 1 ? `<div class="section">${T("Candidates to review")}</div><p class="note">${T("Sitting MPs whose karisma or loyalty ratings are low in this game. A fresh face lifts the seat, but a dropped MP may stand as an independent and split your vote.")}</p>
        <table class="t weak">${weak.map((x) => `<tr><td>${esc(g.seat(x.c).name)}</td><td>${esc(g.person(x.mp).ballot)}</td><td class="num">${T(STAT.kar)} ${Math.round(x.kar)} · ${T(STAT.set)} ${Math.round(x.loy)}</td><td class="r"><button class="btn small" data-act="drop" data-seat="${x.c}">${T("New face")}</button></td></tr>`).join("")}</table>` : ""}
      <div class="section">${T("The closest fights")}</div>${hotSeats(g, camp.polls[0])}
      <div class="section">${T("The campaign")}</div>
      <ul class="help-list"><li>${T("The campaign runs for {n} weeks. Each week you get a full set of actions, your rivals move, and the polls are published.", { n: R.CAMPAIGN.weeks })}</li>
        <li>${T("Marching jentera into a rival seat is now campaigning: bigger swings, lighter losses. Ceramah count for more, and you may hold one in any seat where you have a candidate.")}</li>
        <li>${T("Each week, pick the <b>campaign focus</b>: bread-and-butter issues, local pledges, an online war room or the TV debate. Seats marked with a red flag are <b>battlegrounds</b>, within 5 points.")}</li>
        <li>${T("Once a week your leader can hold a <b>ceramah perdana</b>. In the final week you can lay on buses so that outstation voters can go home to vote (<b>balik mengundi</b>).")}</li>
        <li>${T("Nothing changes hands until polling day.")}</li></ul></div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${T("Start campaigning")}</button></div>`;
}
// ---- the nomination desk: seat talks with the partners, then the papers are filed
const DESK_OPT = { stand: N("Contest"), down: N("Step aside"), leave: N("Leave to partner"), claim: N("Claim the seat"), clash: N("Stand against ally"), skip: N("Stay out") };
const DESK_TABS = [["talks", N("Talks")], ["mine", N("Your candidates")], ["ally", N("Partners' seats")], ["open", N("Open seats")]];
const pctW = (w) => `${Math.round(w * 100)}%`;
// goodwill with a partner, as a small chip
const gwChip = (g, p, q, d = 0) => { const v = Math.round(g.goodwill(p, q) + d); return `<span class="gw ${v >= 60 ? "good" : v < 35 ? "bad" : ""}" title="${T("Goodwill")}">🤝 <b class="num">${v}</b></span>`; };
// the person a party would put up in a seat, with the karisma that counts on polling day
function candLine(g, c, q) {
  const st = g.st(c), i = q === st.owner ? st.mp : g.s.camp?.desk ? g.previewCand(q, c) : g.candidateFor(q, c);
  return i == null ? `<span class="muted">${T("a new face")}</span>` : `${esc(g.person(i).ballot)} <span class="muted num">${T(STAT.kar)} ${Math.round(g.stats(i).kar)}</span>`;
}
// seats already settled by an accepted offer in the talks
function deskSettled(g) {
  const out = new Set();
  (g.s.camp.talks || []).forEach((o, i) => { if (app.desk.choices["talk" + i] === "accept") { out.add(o.take); if (o.give) out.add(o.give); } });
  return out;
}
function deskSum(g) {
  const me = g.s.player, plan = g.deskCost(me, app.desk.choices), P = g.s.parties[me], over = plan.inf > P.inf;
  const gws = Object.entries(plan.gw).filter(([, d]) => Math.round(d)).map(([q, d]) => `${ptag(q, 14)} <b class="num ${d > 0 ? "good" : "bad"}">${d > 0 ? "+" : "−"}${Math.abs(Math.round(d))}</b>`).join(" ");
  const spoil = plan.out.spoilers.map((x) => T("{ally} will field spoilers in {n} of your seats", { ally: esc(pname(x.q)), n: x.seats.length })).join(" · ");
  return `<span><b class="num">${plan.n}</b> ${TN(plan.n, "candidate", "candidates")}</span>
    <span><b class="num ${over ? "bad" : ""}">${plan.inf}</b> / ${Math.floor(P.inf)} ${T("influence")}</span>
    ${gws ? `<span>${T("Goodwill")}: ${gws}</span>` : ""}
    <span class="muted">${T("Deposit {x} a candidate, lost below one-eighth of the vote", { x: rm(R.DEPOSIT) })}</span>
    ${spoil ? `<span class="bad">⚠ ${spoil}</span>` : ""}
    ${over ? `<span class="bad">${T("Not enough influence: the last claims and clashes will not be filed.")}</span>` : ""}`;
}
function talkHTML(g, o, i) {
  const me = g.s.player, ans = app.desk.choices["talk" + i], seat = (c) => `<b>${esc(g.seat(c).name)}</b>`;
  const text = o.kind === "swap"
    ? T("{ally} proposes a swap: you take {give}, they take {take}.", { ally: ptag(o.q, 16), give: seat(o.give), take: seat(o.take) })
    : T("{ally} asks you to give up {take}.", { ally: ptag(o.q, 16), take: seat(o.take) });
  const odds = [`${seat(o.take)}: ${T("you")} <b class="num">${pctW(o.wp)}</b> · ${esc(pname(o.q))} <b class="num">${pctW(o.wq)}</b> <span class="muted">(${candLine(g, o.take, o.q)})</span>`];
  if (o.kind === "swap") odds.push(`${seat(o.give)}: ${T("you")} <b class="num">${pctW(o.gp)}</b> · ${esc(pname(o.q))} <b class="num">${pctW(o.gq)}</b> <span class="muted">(${candLine(g, o.give, me)})</span>`);
  const K = R.CAMPAIGN.talk, yes = o.kind === "swap" ? K.swap : K.concede, no = o.kind === "swap" ? K.decline : K.refuse;
  return `<div class="talk ${ans || ""}"><div class="talk-q">${text}</div>
    <div class="talk-sup"><div><span class="muted">${esc(g.seat(o.take).name)}</span>${supLine(g, o.take, [o.q])}</div>${o.kind === "swap" ? `<div><span class="muted">${esc(g.seat(o.give).name)}</span>${supLine(g, o.give, [o.q])}</div>` : ""}</div>
    <div class="desk-info">${T("Win chance")}: ${odds.join("<br>")}</div>
    <div class="talk-a"><div class="seg desk-seg"><button data-act="desk" data-seat="talk${i}" data-ch="accept" aria-pressed="${ans === "accept"}">${o.kind === "swap" ? T("Accept the swap") : T("Give up the seat")} <span class="good num">+${yes}</span></button><button data-act="desk" data-seat="talk${i}" data-ch="decline" aria-pressed="${ans === "decline"}" class="warn">${o.kind === "swap" ? T("Decline") : T("Refuse")} <span class="num">−${no}</span></button></div> ${gwChip(g, me, o.q)}</div></div>`;
}
// today's support in a seat: one stacked bar and the leading parties, the player's own (and a partner's) picked out
function supLine(g, c, mark = []) {
  const sup = Object.entries(g.st(c).sup).filter(([, v]) => v >= 0.5).sort((a, b) => b[1] - a[1]);
  const tot = sup.reduce((a, [, v]) => a + v, 0) || 1, me = g.s.player;
  const show = sup.filter(([q], i) => i < 3 || mark.includes(q));
  if (!show.some(([q]) => q === me)) show.push([me, g.st(c).sup[me] || 0]);
  return `<div class="sup-line"><span class="sup-bar">${sup.map(([q, v]) => `<i style="width:${(v * 100) / tot}%;background:${partyColor(q)}" title="${esc(pname(q))} ${v.toFixed(1)}%"></i>`).join("")}</span>
    ${show.map(([q, v]) => `<span class="sup-chip ${q === me ? "me" : mark.includes(q) ? "ally" : ""}">${logo(q, 12)} ${esc(pname(q))} <b class="num">${v.toFixed(1)}%</b></span>`).join("")}</div>`;
}
function deskRowHTML(g, r, settled) {
  const me = g.s.player, st = g.st(r.c), ch = app.desk.choices[r.c] || r.opts[0];
  const rivals = g.s.camp.defaults[r.c].filter((q) => q !== me && q !== r.ally && !g.allied(me, q));
  const vs = rivals.length ? `${T("vs")} ${rivals.map((q) => ptag(q, 14)).join(" ")}` : `<span class="good">${T("no rival yet")}</span>`;
  let info;
  if (r.kind === "ally") {
    const t = r.terms;
    const terms = !t.ok ? `<span class="bad">${t.why === "incumbent" ? T("{ally} defends its sitting MP here.", { ally: esc(pname(r.ally)) }) : T("{ally} will not hear of it: too little goodwill.", { ally: esc(pname(r.ally)) })}</span>`
      : `${T(t.fair ? "A fair claim" : "A greedy claim")}: <b class="num">${t.inf}</b> ${T("influence")}, ${T("goodwill")} <b class="num bad">${t.gw}</b>`;
    info = `${ptag(r.ally, 14)} ${candLine(g, r.c, r.ally)} · <b class="num">${pctW(r.wq)}</b><br>${T("You")}: ${candLine(g, r.c, me)} · <b class="num">${pctW(r.wp)}</b> · ${vs}<br>${terms}`;
  } else info = `${candLine(g, r.c, me)} · ${T("win chance")} <b class="num">${pctW(r.wp)}</b> · ${vs}`;
  const opts = settled.has(r.c) ? `<span class="muted">${T("Settled in the talks")}</span>`
    : `<div class="seg desk-seg">${r.opts.map((o) => `<button data-act="desk" data-seat="${r.c}" data-ch="${o}" aria-pressed="${ch === o}" class="${o === "clash" ? "warn" : ""}">${T(DESK_OPT[o])}</button>`).join("")}</div>`;
  return `<tr data-seat="${r.c}"><td><b>${esc(g.seat(r.c).name)}</b>${st.owner ? ` <span class="muted held">${T("held by")} ${ptag(st.owner, 14)}</span>` : ""}${supLine(g, r.c, r.ally ? [r.ally] : [])}<div class="desk-info">${info}</div></td><td class="r">${opts}</td></tr>`;
}
function deskTable(g) {
  const tab = app.desk.tab;
  if (tab === "talks") return `<p class="note">${T("On the eve of nomination your partners come to the table. An offer you leave unanswered counts as declined.")}</p>${(g.s.camp.talks || []).map((o, i) => talkHTML(g, o, i)).join("")}`;
  const settled = deskSettled(g);
  const rows = g.deskRows(g.s.player).filter((r) => r.kind === tab)
    .sort((a, b) => g.seat(a.c).state.localeCompare(g.seat(b.c).state) || g.seat(a.c).name.localeCompare(g.seat(b.c).name));
  let last = null, out = "";
  for (const r of rows) { const stt = g.seat(r.c).state; if (stt !== last) { out += `<tr class="grp"><td colspan="2">${esc(stateName(stt))}</td></tr>`; last = stt; } out += deskRowHTML(g, r, settled); }
  const note = {
    mine: T("Seats where your coalition has named you as its candidate. Stepping aside hands the seat to the partner best placed to win it, and earns goodwill."),
    ally: T("Seats your coalition gave to a partner: the sitting MP's party defends its seat, otherwise the partner with the best chance of winning carries the flag. You may claim a seat (a fair claim is cheap, a greedy one costs dear) or stand against your ally ({m} influence and {g} goodwill; the coalition vote splits, and an angry partner fields spoilers in your seats).", { m: R.CAMPAIGN.clashInf, g: R.CAMPAIGN.clashGw }),
    open: T("Seats where nobody on your side is standing, but you have a following. A weak candidate can lose the deposit."),
  }[tab];
  return `<p class="note">${note}</p><table class="t desk">${out}</table>`;
}
function deskHTML(g) {
  const camp = g.s.camp, me = g.s.player, rows = g.deskRows(me);
  const count = { talks: (camp.talks || []).length, mine: 0, ally: 0, open: 0 };
  for (const r of rows) count[r.kind]++;
  const tabs = DESK_TABS.filter(([k]) => count[k]);
  app.desk.tab ||= tabs[0]?.[0];
  const partners = [...new Set(Object.values(camp.defaults).flat())].filter((q) => q !== me && q !== "BEBAS" && g.s.parties[q] && g.allied(me, q));
  return `<div class="modal-head"><div><div class="kicker">${esc(dl(g))} · ${T(camp.type === "national" ? "General election" : "State elections")}</div><h2>${T("Nomination day: your candidates")}</h2></div></div>
    <div class="modal-body">
      <p>${T("The papers are filed this morning. Your coalition has drawn up a line-up for {party}; change any seat before you file.", { party: `<b>${esc(pfull(me))}</b>` })}</p>
      ${partners.length ? `<div class="desk-partners">${T("Goodwill with your partners")}: ${partners.map((q) => `<span>${ptag(q, 14)} ${gwChip(g, me, q)}</span>`).join(" ")}</div>` : ""}
      <div class="desk-sum" id="desk-sum">${deskSum(g)}</div>
      <div class="tabs desk-tabs">${tabs.map(([k, n]) => `<button class="lens-btn" data-act="desk-tab" data-tab="${k}" aria-pressed="${app.desk.tab === k}">${T(n)} <span class="num muted">${count[k]}</span></button>`).join("")}</div>
      <div id="desk-body">${deskTable(g)}</div></div>
    <div class="modal-foot"><button class="btn" data-act="desk-reset">${T("Coalition line-up")}</button><button class="btn gold" data-act="close">${T("File nomination papers")}</button></div>`;
}
async function nominationDay(g, next) {
  monthBanner(T("Nomination day"));
  app.view.crossfade(700); app.lens = "contests"; renderLens(); app.view.invalidate();
  refresh();
  await wait(900);
  const filed = () => { sound.play("stamp"); g.closeNomination(g.s.player, app.desk?.choices || {}); app.desk = null; save(); refresh(); renderLens(); app.view.invalidate(); modal(nominationHTML(g), { wide: true, onClose: () => focusPick(g, next) }); };
  if (g.s.camp?.desk && g.deskRows(g.s.player).length) { app.desk = { choices: {}, tab: null }; modal(deskHTML(g), { wide: true, onClose: filed }); }
  else filed();
}
function weekHTML(g, r) {
  const me = g.s.player, camp = g.s.camp, last = r.week === R.CAMPAIGN.weeks;
  const hits = r.battles.filter((b) => b.defender === me && !b.pujuk);
  const canBus = last && !camp.buses[me];
  return `<div class="modal-head"><div><div class="kicker">${T("Campaign · week {w} of {n}", { w: r.week, n: R.CAMPAIGN.weeks })}</div><h2>${T("The polls this week")}</h2></div></div>
    <div class="modal-body">${pollBars(g, r.poll, r.prev)}
      ${r.events.length ? `<div class="section">${T("On the campaign trail")}</div><ul class="help-list">${r.events.map((e) => `<li>${esc(say(e.msg))}</li>`).join("")}</ul>` : ""}
      ${hits.length ? `<div class="section">${T("Rivals in your seats")}</div><p class="note">${hits.map((b) => T(b.win ? "{party} won ground in {seat}" : "{party} was held off in {seat}", { party: esc(pname(b.attacker)), seat: esc(g.seat(b.to).name) })).join(" · ")}</p>` : ""}
      ${rivalFocus(g, r.week - 1)}
      <div class="section">${T("The closest fights")}</div>${hotSeats(g, r.poll)}
      ${last ? `<div class="section">${T("The final week")}</div><p>${T("This is the last week of the campaign. When you end it, the rakyat go to the polls.")}</p>
        ${canBus ? `<button class="btn gold block" data-act="buses" ${g.busTargets(me).length && g.s.parties[me].ap >= R.CAMPAIGN.buses.ap && g.s.parties[me].funds >= R.CAMPAIGN.buses.cost ? "" : "disabled"}>🚌 ${T("Balik mengundi: buses home for {n} marginal seats · {x} · {a} actions", { n: g.busTargets(me).length, x: rm(R.CAMPAIGN.buses.cost), a: R.CAMPAIGN.buses.ap })}</button>` : camp.buses[me] ? `<p class="note">${T("Your buses are booked.")}</p>` : ""}` : ""}</div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${T("Back to the campaign")}</button></div>`;
}
async function endWeek() {
  const g = app.game, v = app.view;
  leaveTargeting();
  if (animOn()) v.holdAll();
  const r = g.endWeek();
  save();
  if (animOn()) {
    beginBusy();
    monthBanner(T("Campaign · week {w} of {n}", { w: r.week, n: R.CAMPAIGN.weeks }));
    renderTopbar(); renderNews();
    var bt = await battleTour(r.battles);
    endBusy();
    v.crossfade(320); v.release();
  }
  refresh();
  const week = () => modal(weekHTML(g, r), { wide: true, onClose: () => setTimeout(() => focusPick(g), 0) });
  if (r.battles.some((b) => b.to) && (!bt || bt.skipped || bt.shown < bt.total)) modal(battleSummaryHTML(g, r.battles), { wide: true, onClose: () => setTimeout(week, 0) });
  else week();
}
// ------------------------------------------------------------ history mode and the issue of the day
const ymLabel = ([y, m]) => dateLabel(m - 1, y);
const needsHTML = (needs) => `<ul class="needs">${needs.map(([label, ok]) => `<li class="${ok ? "ok" : "no"}"><i>${ok ? "✓" : "✗"}</i>${esc(say(label))}</li>`).join("")}</ul>`;
function historyCard(g, h, next) {
  const e = EVENT[h.id]; if (!e) return next?.();
  const averted = h.out === "averted";
  if (!averted) sound.play("stamp");
  modal(`<div class="modal-head hist-head"><div><div class="kicker">${T("History")} · ${esc(ymLabel(e.at))}</div><h2>${esc(T(e.title))}</h2></div></div>
    <div class="modal-body help"><div class="hist-paper"><span class="kicker">${T("What happened")}</span><p>${esc(T(e.history))}</p></div>
      <div class="section">${averted ? T("In your game: history turns another way") : T("In your game")}</div>
      <p class="${averted ? "hist-alt" : ""}">${esc(say(h.text))}</p>
      ${h.before && h.after && h.before.lead !== h.after.lead ? `<p class="result-line">${T("{party} now leads the federal government.", { party: esc(pname(h.after.lead)) })}</p>` : ""}
      ${(h.parties || []).length ? `<div class="hist-parties">${h.parties.filter((p) => g.s.parties[p]).map((p) => `<span>${ptag(p, 18)} <b class="num">${h.after?.counts[p] || 0}</b>${h.before && (h.before.counts[p] || 0) !== (h.after.counts[p] || 0) ? ` <small class="${(h.after.counts[p] || 0) > (h.before.counts[p] || 0) ? "up" : "down"}">${(h.after.counts[p] || 0) > (h.before.counts[p] || 0) ? "+" : ""}${(h.after.counts[p] || 0) - (h.before.counts[p] || 0)}</small>` : ""}</span>`).join("")}</div>` : ""}</div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`, { wide: true, onClose: next });
}
function decisionCard(g, id, next) {
  const e = EVENT[id]; if (!e || g.s.pending?.id !== id) return next?.();
  app.afterCard = next;
  const list = g.eventChoices(e);
  modal(`<div class="modal-head hist-head"><div><div class="kicker">${T("History")} · ${esc(ymLabel(e.at))} · ${T("Your decision")}</div><h2>${esc(T(e.title))}</h2></div></div>
    <div class="modal-body help"><div class="hist-paper"><span class="kicker">${T("What happened")}</span><p>${esc(T(e.history))}</p></div>
      <div class="section">${T("Why it is happening now")}</div>${needsHTML(e.needs(g))}
      <div class="section">${T("What will you do?")}</div>
      <div class="choices">${list.map((c) => `<button class="choice${c.hist ? " hist" : ""}" data-act="decide" data-c="${c.id}"><b>${esc(T(c.label))}</b><span>${esc(T(c.note))}</span></button>`).join("")}</div>
      <p class="note">${T("Leave it unanswered and history takes its course next month.")}</p></div>`, { wide: true, onClose: next });
}
const ARROW = (v) => (v >= 2 ? "▲▲" : v > 0 ? "▲" : v <= -2 ? "▼▼" : "▼");
function reactions(eff) {
  const rows = [["m", N("Malay voters")], ["c", N("Chinese voters")], ["i", N("Indian voters")], ["oa", N("Orang Asli voters")], ["urban", N("The cities")], ["semi", N("The towns")], ["rural", N("The countryside")], ["all", N("Everyone")], ["base", N("Your own community")], ["rest", N("Other communities")]];
  const out = rows.filter(([k]) => eff[k]).map(([k, n]) => `<span class="${eff[k] > 0 ? "up" : "down"}">${T(n)} ${ARROW(k === "oa" ? eff[k] / 3 : eff[k])}</span>`);
  for (const [t, v] of Object.entries(eff.tag || {})) out.push(`<span class="${v > 0 ? "up" : "down"}">${T(R.TAG_INFO[t]?.name || t)} ${ARROW(v)}</span>`);
  for (const [st, v] of Object.entries(eff.st || {})) out.push(`<span class="${v > 0 ? "up" : "down"}">${esc(stateName(st))} ${ARROW(v)}</span>`);
  if (eff.inf) out.push(`<span class="${eff.inf > 0 ? "up" : "down"}">${T("Influence")} ${eff.inf > 0 ? "+" : "−"}${Math.abs(eff.inf)}</span>`);
  if (eff.funds && app.game.governs(app.game.s.player)) out.push(`<span class="${eff.funds > 0 ? "up" : "down"}">${T("Funds")} ${eff.funds > 0 ? "+" : "−"}RM${Math.abs(eff.funds)}k</span>`);
  return out.join("");
}
// "?" on each stand: why the voters react as they do
const whyBtn = (id) => `<span class="why-btn" data-act="why" data-c="${id}" role="button" tabindex="0" title="${T("Why do voters react this way?")}" aria-label="${T("Why do voters react this way?")}">?</span>`;
function whyHTML(g, id) {
  const q = ISSUE[g.s.issue?.id], c = q?.choices.find((x) => x.id === id);
  const eff = c ? c.eff : SILENT;
  return `<div class="modal-head issue-head"><div><div class="kicker">${T("Issue of the day")} · ${esc(T(q.title))}</div><h2>${c ? esc(T(c.label)) : T("Say nothing")}</h2></div></div>
    <div class="modal-body help">
      <div class="section">${T("Why voters react this way")}</div>
      <p class="why-text">${esc(T(c ? c.why : SILENT_WHY))}</p>
      <div class="section">${T("What it moves")}</div>
      <div class="choice why-react"><span class="react">${reactions(eff)}</span></div>
      <p class="note">${T("Each ▲ or ▼ is a shift in support wherever your party has a following, larger where more of those voters live. Two arrows mean a strong reaction.")}</p></div>
    <div class="modal-foot"><button class="btn" data-act="why-back">${T("Back to the question")}</button><button class="btn gold" data-act="stance" data-c="${id}">${c ? T("Take this stand") : T("Say nothing")}</button></div>`;
}
function issueCard(g, next, back = false) {
  const cur = g.s.issue, q = cur && ISSUE[cur.id]; if (!q) return next?.();
  app.afterCard = next;
  const by = {}; for (const [p, c] of cur.others || []) (by[c] ||= []).push(p);
  if (!back) sound.play("note");
  modal(`<div class="modal-head issue-head"><div><div class="kicker">${T("Issue of the day")} · ${esc(dl(g))}</div><h2>${esc(T(q.title))}</h2></div></div>
    <div class="modal-body help"><p class="issue-text">${esc(T(q.text))}</p>
      <div class="section">${T("Where does {party} stand?", { party: esc(pname(g.s.player)) })}</div>
      <div class="choices">${q.choices.map((c) => `<button class="choice" data-act="stance" data-c="${c.id}">${whyBtn(c.id)}<b>${esc(T(c.label))}</b><span class="react">${reactions(c.eff)}</span>${by[c.id] ? `<span class="with">${by[c.id].map((p) => ptag(p, 15)).join(" ")}</span>` : ""}</button>`).join("")}
        <button class="choice silent" data-act="stance" data-c="">${whyBtn("")}<b>${T("Say nothing")}</b><span class="react"><span class="down">${T("Everyone")} ▼</span><span class="down">${T("Influence")} −6</span></span></button></div>
      <p class="note">${T("A stand moves voters wherever your party has a following, and your partners notice whom you court. The other parties have already spoken.")}</p></div>`, { wide: true, onClose: next });
}
function stanceResult(g, r, next) {
  const q = ISSUE[r.id]; if (!q) return next?.();
  const ch = q.choices.find((c) => c.id === r.choice);
  modal(`<div class="modal-head issue-head"><div><div class="kicker">${T("Issue of the day")}</div><h2>${esc(T(q.title))}</h2></div></div>
    <div class="modal-body help"><p class="issue-text">${ch ? `“${esc(T(ch.label))}”` : T("You said nothing, and pleased nobody.")}</p>
      <div class="kv"><span>${T("Support rose")}</span><b class="num up">${TN(r.up, "in 1 seat", "in {n} seats")}</b></div>
      <div class="kv"><span>${T("Support fell")}</span><b class="num down">${TN(r.down, "in 1 seat", "in {n} seats")}</b></div>
      ${r.gw.length ? `<div class="kv"><span>${T("Partners")}</span><b>${r.gw.map(([p, d]) => `${esc(pname(p))} <span class="${d > 0 ? "up" : "down"}">${d > 0 ? "+" : "−"}${Math.abs(d)}</span>`).join(" · ")}</b></div>` : ""}</div>
    <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`, { onClose: next });
}
function openDecision() {
  const g = app.game; if (!g) return;
  const done = () => refresh();
  if (g.s.pending) decisionCard(g, g.s.pending.id, done); else if (g.s.issue) issueCard(g, done);
}
function historyTab(g) {
  if (!g.hist()) return `<p class="note">${T("This game is free play: no scripted history. Start a new game with 'As it happened' to play through the real events.")}</p>`;
  const rows = g.historyStatus();
  const OUT = { fired: N("Happened"), averted: N("Averted"), lapsed: N("Never came to pass") };
  return `<p class="note">${T("Real turning points arrive when the conditions that produced them hold in your game. Change the conditions and you change history.")}</p>
    ${rows.map((x) => `<div class="hist-row ${x.done ? x.done.out : x.due ? "due" : "soon"}"><div class="hist-when">${esc(ymLabel(x.at))}</div><div><b>${esc(T(x.title))}</b>
      ${x.done ? `<span class="chip">${T(OUT[x.done.out] || "Happened")}</span>` : x.pending ? `<button class="btn small gold" data-act="open-decision">${T("Decide")}</button>` : ""}
      <div class="muted">${esc(T(x.history))}</div>${!x.done && x.needs ? needsHTML(x.needs) : ""}</div></div>`).join("") || `<p class="muted">${T("No more recorded events lie ahead in this era.")}</p>`}`;
}

async function endMonth() {
  const g = app.game;
  if (!g || modal.open || app.busy) return;
  if (g.s.camp && g.s.camp.week < R.CAMPAIGN.weeks) return endWeek();
  if ((g.s.pending || g.s.issue) && !app.asked) { app.asked = true; return openDecision(); }      // one reminder; unanswered, history takes its course
  app.asked = false;
  leaveTargeting();
  const me = g.s.player, v = app.view;
  if (animOn()) v.holdAll();
  const r = g.endTurn();
  save();
  if (animOn()) {
    beginBusy();
    monthBanner(dl(g));
    renderTopbar(); renderNews();
    var bt = await battleTour(r.battles);
    if (r.battles.length) await wait(120);
    if (r.event) await eventShow(g, r.event);
    endBusy();
    if (!r.election) { v.crossfade(320); v.release(); }
  }
  const queue = [];
  // the fights the player did not watch, all in one table
  if (r.battles.some((b) => b.to) && (!bt || bt.skipped || bt.shown < bt.total)) queue.push(battleSummaryHTML(g, r.battles));
  const mine = r.battles.filter((b) => b.defender === me || (b.pujuk && g.s.log.slice(-30).some((l) => l.type === "flip" && l.seats?.[0] === b.to && l.parties?.includes(me))));
  const flips = r.battles.filter((b) => (b.flipped || b.pujuk) && !mine.includes(b));
  const by = r.byelection;
  if (mine.length || r.event || flips.length || r.vacancy || by) {
    queue.push(`<div class="modal-head"><div><div class="kicker">${T("Monthly report")}</div><h2>${esc(dl(g))}</h2></div></div><div class="modal-body">
      ${r.event ? `<div class="section">${T("Event")}</div><p>${T("<b>{title}.</b> {text}", { title: esc(say(r.event.title)), text: esc(say(r.event.text)) })}</p>` : ""}
      ${by ? `<div class="section">${T("By-election result")}</div><div class="result-line" style="${by.party === me ? "" : by.from === me ? "color:var(--bad)" : ""}">${by.gain ? T("{party} takes {seat} from {old}", { party: esc(pname(by.party)), seat: esc(g.seat(by.c).name), old: esc(pname(by.from)) }) : T("{party} holds {seat}", { party: esc(pname(by.party)), seat: esc(g.seat(by.c).name) })}</div>
        <div class="kv"><span>${T("New MP")}</span><b>${esc(g.person(by.mp).ballot)}</b></div><div class="kv"><span>${T("Share of the vote")}</span><b class="num">${T("{x}% · majority {y} pts", { x: by.pct.toFixed(1), y: by.margin.toFixed(1) })}</b></div>` : ""}
      ${r.vacancy ? `<div class="section">${T("By-election called")}</div><p>${T("The seat of <b>{seat}</b> has fallen vacant. Polling is in two months, and every party will treat it as a verdict on the national mood.", { seat: esc(g.seat(r.vacancy.c).name) })}</p>` : ""}
      ${mine.map((b) => battleHTML(g, b, T(g.s.camp ? "Rivals campaign in {seat}" : "Rivals go turun padang in {seat}", { seat: esc(g.seat(b.to).name) }))).join("")}
      ${flips.length ? `<div class="section">${T("Elsewhere")}</div><div class="note">${flips.map((b) => T("{seat} falls to {party}", { seat: esc(g.seat(b.to).name), party: esc(pname(b.attacker)) })).join(" · ")}</div>` : ""}</div>
      <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`);
  }
  for (const h of r.history || []) queue.push({ fn: (next) => (h.pending ? decisionCard(g, h.id, next) : historyCard(g, h, next)) });
  if (r.stances?.missed) queue.push({ fn: (next) => stanceResult(g, r.stances.missed, next) });
  if (r.stances?.id) queue.push({ fn: (next) => issueCard(g, next) });
  if (r.fall) {
    const f = r.fall;
    queue.push(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))} · Dewan Rakyat</div><h2>${f.reshuffle ? T("The government is rebuilt") : T("The government falls")}</h2></div></div><div class="modal-body help" style="text-align:center">
      <div style="margin:14px 0">${logo(f.lead, 84)}</div>
      <p style="font-size:16px">${f.reshuffle ? T("{party} lost its majority in the Dewan Rakyat and has rebuilt its government with new partners.", { party: esc(pname(f.old)) }) : T("{old} has lost its majority in the Dewan Rakyat. With statutory declarations from {n} of {total} MPs, {party} is sworn in at Istana Negara.", { old: esc(pname(f.old)), party: `<b>${esc(pname(f.lead))}</b>`, n: f.seats, total: f.total })}</p>
      <p class="muted">${f.partners.length ? T("Partners: {parties}.", { parties: f.partners.map((q) => esc(pname(q))).join(", ") }) : T("It governs alone.")}</p></div>
      <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`);
  }
  if (r.election && animOn()) queue.push(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))} · ${T("Polling day")}</div><h2>${T("The rakyat have voted")}</h2></div></div>
      <div class="modal-body help"><p>${r.election.type === "national" ? T("The campaign is over. The polls have closed in {n} seats across the Peninsula, and the count begins.", { n: g.codes.length }) : T("The campaign is over. The polls have closed in the state elections, and the count begins.")}</p></div>
      <div class="modal-foot"><button class="btn gold" data-act="close">${T("Watch the count")}</button></div>`);
  if (r.election) queue.push({ election: r.election });
  if (r.nomination) queue.push({ nomination: r.nomination });
  if (g.s.won && !g.s.wonShown) {
    g.s.wonShown = true; save();
    track("game_finish", { e: g.s.scenario, p: me, k: g.s.won.kind, t: g.s.turn, s: g.seatsOf(me).length });
    const kind = g.s.won.kind;
    queue.push(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))}</div><h2>${kind === "unify" ? T("The Peninsula is yours") : T("Seri Perdana awaits")}</h2></div></div><div class="modal-body help" style="text-align:center">
      <div style="margin:16px 0">${logo(me, 96)}</div><p style="font-size:16px">${kind === "unify" ? T("Every seat in the Peninsula flies the flag of {party}.", { party: esc(pname(me)) }) : kind === "supermajority" ? T("{party} leads the federal government with a two-thirds majority of its own.", { party: esc(pname(me)) }) : T("{party} leads the federal government. Your president is Prime Minister.", { party: esc(pname(me)) })}</p>
      <p class="muted">${T("Victory in {y} years and {m} months. You may keep playing.", { y: Math.floor(g.s.turn / 12), m: g.s.turn % 12 })}</p>
      ${shareHTML(g, g.seatsOf(me).length, 2)}</div><div class="modal-foot"><button class="btn gold" data-act="close">${T("Carry on governing")}</button></div>`);
  }
  if (g.s.lost && !g.s.lostTracked) { g.s.lostTracked = true; track("game_finish", { e: g.s.scenario, p: me, k: "lost", t: g.s.turn }); }
  if (g.s.lost) queue.push(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))}</div><h2>${T("Wiped out")}</h2></div></div><div class="modal-body help"><p>${T("{party} no longer holds a single seat. The party fades into the footnotes of history.", { party: esc(pname(me)) })}</p></div><div class="modal-foot"><button class="btn gold" data-act="title">${T("Back to the title")}</button></div>`);
  const next = () => { const h = queue.shift(); if (!h) { refresh(); if (r.divisions) divisionToast(r.divisions); return; } if (h.fn) h.fn(next); else if (h.election) electionNight(g, h.election, next); else if (h.nomination) nominationDay(g, next); else modal(h, { wide: true, onClose: next }); };
  if (app.sel && !g.st(app.sel)) app.sel = null;
  refresh(); next();
}

// ------------------------------------------------------------------ onboarding: the guided tour
const TOUR_KEY = "tiga-negara-tour-v1";
// the first of these that is actually on screen (phones and desktops keep some controls in different places)
const shown = (...sels) => sels.map((q) => $(q)).find((el) => el && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden") || null;
const tourSeen = (k) => { try { return !!JSON.parse(localStorage.getItem(TOUR_KEY) || "{}")[k]; } catch { return true; } };
const tourMark = (k) => { try { const o = JSON.parse(localStorage.getItem(TOUR_KEY) || "{}"); o[k] = true; localStorage.setItem(TOUR_KEY, JSON.stringify(o)); } catch { /* storage blocked */ } };
const tour = new Tour({ isBusy: () => app.busy, still: () => !animOn() });
const pause = (ms) => new Promise((r) => setTimeout(r, animOn() ? ms : 0));
// where a seat is on screen, as a box the spotlight can circle
function seatRect(code) {
  const s = app.view.geo?.shapes[code];
  if (!s) return null;
  const [x0, y0] = app.view.toScreen(s.bbox[0], s.bbox[1]), [x1, y1] = app.view.toScreen(s.bbox[2], s.bbox[3]);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(44, Math.abs(x1 - x0)), h = Math.max(44, Math.abs(y1 - y0));
  return { left: cx - w / 2, top: cy - h / 2, width: w, height: h };
}
function unionRect(list) {
  const rs = list.map((x) => (x?.getBoundingClientRect ? x.getBoundingClientRect() : x)).filter((r) => r && r.width > 0);
  if (!rs.length) return null;
  const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
  return { left: l, top: t, width: Math.max(...rs.map((r) => r.left + r.width)) - l, height: Math.max(...rs.map((r) => r.top + r.height)) - t };
}
const enabled = (sel) => { const el = $(sel); return el && !el.disabled && !el.closest("[hidden]") ? el : null; };
const tourArt = () => `<div class="tour-art"><span>🏛️</span><em>›</em><span>🥁</span><em>›</em><span>🗳️</span></div>
  <div class="tour-art-labels"><span>${T("Seats")}</span><span>${T("Jentera")}</span><span>${T("Rakyat")}</span></div>`;

function gameTourSteps() {
  const g = app.game, me = g.s.player;
  // show the ropes on a front-line seat with units ready, so the campaign step has a rival to campaign against
  const front = g.seatsOf(me).filter((c) => g.hostileNeighbours(me, c).length && g.st(c).units.some((u) => u.p === me && !u.moved));
  const hq = front.sort((a, b) => g.st(b).units.length - g.st(a).units.length)[0] || (g.seatsOf(me).length ? g.strongholdOf(me) : null);
  let marched = false;
  const showHQ = () => { if (hq && app.sel !== hq) selectSeat(hq, false); };
  return [
    { intro: true, wide: true, art: tourArt(), title: T("Welcome to Tiga Negara"),
      body: `<p>${T("You lead <b>{party}</b>. This short tour walks you through one month: reading a seat, raising jentera, going turun padang and ending the month.", { party: esc(pfull(me)) })}</p><p class="muted">${T("It takes about two minutes, and you can skip it at any time.")}</p>` },
    { never: () => !hq, skip: () => !hq, target: () => seatRect(hq), pad: 4,
      enter: async () => { selectSeat(null); app.view.focus(hq, true); await pause(520); },
      title: T("The map"), body: T("Every parliament seat in the Peninsula, on its real boundaries, coloured by the party that holds it. This is <b>{seat}</b>, one of your seats. Tap any seat to look inside; drag and pinch to move around.", { seat: esc(hq ? g.seat(hq).name : "") }) },
    { never: () => !hq, skip: () => !hq, target: () => $("#seat-panel .mp-card"),
      enter: async () => { showHQ(); $("#seat-panel .ip-body")?.scrollTo({ top: 0 }); await pause(360); },
      title: T("The seat and its MP"), body: T("Each seat is held by the candidate who really won it. <b>CHA</b> is charisma, <b>ADM</b> administration, <b>STR</b> strategy and <b>LOY</b> loyalty: a disloyal MP may cross the floor.") },
    { never: () => !hq, skip: () => !hq, target: () => unionRect([...document.querySelectorAll("#seat-panel .sup-row")]),
      enter: async () => { showHQ(); document.querySelector("#seat-panel .sup-row")?.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" }); await pause(380); },
      title: T("Support"), body: T("The share of voters each party holds here today. It moves every month with turun padang, ceramah, events and the national mood. On polling day it becomes votes.") },
    { target: () => unionRect([$("#topbar .yields"), shown("#topbar .turn-ap")].filter(Boolean).map((el) => el.getBoundingClientRect())),
      title: T("Your resources"), body: T("<b>Funds</b> pay for everything. <b>Influence</b> buys pacts and defections. <b>Actions</b> are your own orders this month; they refill every month, and you get more as the party grows. <b>Culaan</b> counts the seats you would win today.") },
    { never: () => !hq, skip: () => !hq, target: () => $("#seat-panel .division-line"),
      enter: async () => { showHQ(); $("#seat-panel .division-line")?.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" }); await pause(380); },
      title: T("Your divisions"), body: T("You do not have to give an order in every seat. Each seat you hold is a party division that works by itself; by default it does groundwork, which adds votes on polling day. At party headquarters you can give each state a standing order.") },
    { never: () => !hq, skip: () => !hq || !enabled("#seat-panel [data-act='recruit-open']"), tap: true,
      enter: async () => { showHQ(); $("#seat-panel [data-act='recruit-open']")?.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" }); await pause(380); },
      target: () => $("#seat-panel [data-act='recruit-open']"), wait: () => !!$("#modal:not([hidden]) .recruit-grid"),
      doIt: () => $("#seat-panel [data-act='recruit-open']")?.click(),
      title: T("Raise jentera"), body: T("Jentera are your campaign machinery: party workers, speakers, kompang troupes, lion dancers, cyber troopers. Tap <b>Raise jentera</b>.") },
    { sub: true, skip: () => !$("#modal:not([hidden]) .recruit-grid"), tap: true, pad: 4,
      target: () => $("#modal:not([hidden]) .recruit-card:not([disabled])"), wait: () => !modal.open,
      doIt: () => $("#modal .recruit-card:not([disabled])")?.click(), doLabel: T("Choose for me"),
      title: T("Who lives here decides who you can raise"), body: T("Units depend on the seat's communities and how they earn a living. The coloured bars show each unit's pull with Malay, Chinese, Indian, Orang Asli and other voters. Pick one.") },
    { never: () => !hq, skip: () => { marched = !!(hq && enabled("#seat-panel [data-act='target']")); return !marched; }, tap: true,
      enter: async () => { showHQ(); $("#seat-panel [data-act='target']")?.scrollIntoView({ block: "center", behavior: animOn() ? "smooth" : "auto" }); await pause(380); },
      target: () => $("#seat-panel [data-act='target']"), wait: () => !!app.mode,
      doIt: () => $("#seat-panel [data-act='target']")?.click(),
      title: T("March out"), body: T("Units march into a neighbouring seat. Into a friendly seat they reinforce it; into a rival's seat they go turun padang for its voters. Tap <b>March out</b>.") },
    { skip: () => marched, alt: true,
      title: T("Turun padang"), body: T("Units that have not acted this month can march into a neighbouring seat: into a friendly seat to reinforce it, into a rival's seat to go turun padang for its voters. Newly raised units are ready next month.") },
    { sub: true, skip: () => !app.mode, tap: true, pad: 2,
      target: () => unionRect([...(app.view.targets?.keys() || [])].map(seatRect)),
      wait: () => !!$("#modal:not([hidden]) [data-act='campaign-go']") || !app.mode,
      doIt: () => { const t = [...(app.view.targets || [])]; const pick = (t.find(([, k]) => k === "attack") || t[0])?.[0]; if (pick) onMapSelect(pick); },
      doLabel: T("Pick for me"),
      title: T("Choose a target"), body: T(`<b style="color:#ff9a80">Red</b> seats belong to rivals: tap one to go turun padang there. <b style="color:#8fd3ff">Blue</b> seats are friendly: tap one to move.`) },
    { sub: true, skip: () => !$("#modal:not([hidden]) [data-act='campaign-go']"), tap: true,
      target: () => $("#modal:not([hidden]) .modal-card"), wait: () => !$("#modal:not([hidden]) [data-act='campaign-go']"),
      doIt: () => $("#modal [data-act='campaign-go']")?.click(), doLabel: T("Launch it"),
      title: T("Before you commit"), body: T("The preview weighs your jentera against the defenders and shows the swing you can expect. Go turun padang.") },
    { sub: true, skip: () => !modal.open, tap: true,
      target: () => $("#modal:not([hidden]) .modal-card"), wait: () => !modal.open, doIt: () => closeModal(), doLabel: T("Close"),
      title: T("The turun padang report"), body: T("How much support swung, and what each side lost. Close it to carry on.") },
    { target: () => shown("#lens-dock", '#bottombar [data-act="lens-menu"]'),
      enter: async () => { if (app.lens !== "culaan") acts.lens({ id: "culaan" }); await pause(380); }, leave: () => { if (app.lens !== "control") acts.lens({ id: "control" }); },
      title: T("Lenses"), body: T("Lenses repaint the map. <b>Culaan</b> is the canvass: <i>putih</i> seats are safe, <i>kelabu</i> are in play, <i>hitam</i> are out of reach. Others show your support, communities, development and state governments.") },
    { target: () => $("#topbar .tb-party"),
      title: T("Party headquarters"), body: T("Your divisions' standing orders, the manifesto, pacts and coalition partners and, once you lead the government, the power to dissolve Parliament.") },
    { target: () => $("#topbar .turn"),
      title: T("The calendar"), body: T("One round is one to three months (Pace, in the menu). State elections come at mid-term, and the general election is due within five years. Elections and by-elections are when seats change hands.") },
    { target: () => shown("#topbar .tb-buttons", "#bottombar"),
      title: T("End the month"), body: T("<b>Delegate</b> hands your leftover actions to the organising secretary. When you are done, <b>End month</b>: rivals make their moves, your divisions do their work and the news arrives.") },
    { outro: true, wide: true, art: tourArt(), title: T("Ready"), doneLabel: T("Play"),
      body: `<p>${T("Win by leading the federal government. Hold your seats, win the <i>kelabu</i> ones, and choose your moment.")}</p><p class="muted">${T("The <b>?</b> button has the full rules, and the menu can replay this tour.")}</p>` },
  ];
}
function startGameTour() {
  if (!app.game) return;
  closeModal(); leaveTargeting();
  tour.run(gameTourSteps(), { onEnd: () => { tourMark("game"); refresh(); } });
}
function setupTour(key, steps) {
  if (tourSeen(key) || tour.active) return;
  setTimeout(() => { if (!tour.active) tour.run(steps, { onEnd: () => tourMark(key) }); }, animOn() ? 450 : 0);
}

// ------------------------------------------------------------------ full screen
const fs = {
  can: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  get on() { return !!(document.fullscreenElement || document.webkitFullscreenElement); },
  // installed to the home screen: already without browser chrome
  get app() { return !!(window.matchMedia?.("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone); },
  ios: /iPhone|iPod/.test(navigator.userAgent),
};
const FS_ICON = (on) => `<svg class="fs-ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">${on
  ? '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>' : '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'}</svg>`;
// sound: a speaker, struck through when muted
const SND_ICON = (on) => `<svg class="fs-ic" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/>${on
  ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M16 9l6 6M22 9l-6 6"/>'}</svg>`;
const sndTitle = () => (sound.on ? T("Mute sound (M)") : T("Turn sound on (M)"));
const sndBtn = (cls = "") => `<button class="btn ${cls}" data-act="mute" aria-pressed="${!sound.on}" title="${sndTitle()}">${SND_ICON(sound.on)}${cls.includes("snd-icon") ? "" : `<span>${sound.on ? T("Sound on") : T("Sound off")}</span>`}</button>`;
function toggleSound() {
  sound.setMute(sound.on);
  if (sound.on) sound.play("note");
  for (const b of document.querySelectorAll('[data-act="mute"]')) {
    b.setAttribute("aria-pressed", !sound.on); b.title = sndTitle();
    b.innerHTML = `${SND_ICON(sound.on)}${b.classList.contains("snd-icon") ? "" : `<span>${sound.on ? T("Sound on") : T("Sound off")}</span>`}`;
  }
  document.querySelectorAll('[data-act="snd-on"]').forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === "on") === String(sound.on)));
}
const sndRows = () => {
  const lv = (k) => [[0, N("Off")], [1, N("Soft")], [2, N("Full")]].map(([i, n]) => `<button data-act="snd-level" data-k="${k}" data-i="${i}" aria-pressed="${sound.cfg[k] === i}">${T(n)}</button>`).join("");
  return `<div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Sound")}</span><div class="seg"><button data-act="snd-on" data-m="on" aria-pressed="${sound.on}">${T("On")}</button><button data-act="snd-on" data-m="off" aria-pressed="${!sound.on}">${T("Off")}</button></div></div>
      <div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Music")}</span><div class="seg">${lv("music")}</div></div>
      <div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Sound effects")}</span><div class="seg">${lv("sfx")}</div></div>`;
};
const fsLabel = () => `${FS_ICON(fs.on)}<span>${fs.on ? T("Exit full screen") : T("Full screen")}</span>`;
async function toggleFullscreen() {
  const el = document.documentElement;
  try {
    if (fs.on) await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else await (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: "hide" });
  } catch { toast(T("Full screen is not available in this browser."), true); }
}
function fsSync() {
  document.body.classList.toggle("is-fullscreen", fs.on);
  for (const b of document.querySelectorAll('[data-act="fullscreen"]')) {
    b.setAttribute("aria-pressed", fs.on);
    b.title = fs.on ? T("Exit full screen (F)") : T("Full screen (F)");
    b.innerHTML = b.classList.contains("fs-icon") ? FS_ICON(fs.on) : fsLabel();
  }
}
for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, fsSync);
// the menu row: a toggle where the browser allows it, otherwise how to get the same on an iPhone
function fsRow() {
  if (fs.can) return `<div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Display")}</span><button class="btn" data-act="fullscreen" aria-pressed="${fs.on}">${fsLabel()}</button></div>`;
  if (fs.ios && !fs.app) return `<div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Display")}</span><span class="muted">${T("On iPhone, tap Share and then <b>Add to Home Screen</b> to play full screen.")}</span></div>`;
  return "";
}

// ------------------------------------------------------------------ input
const acts = {
  fullscreen: () => toggleFullscreen(),
  mute: () => toggleSound(),
  "snd-on": (d) => { if ((d.m === "on") !== sound.on) toggleSound(); },
  "snd-level": (d) => { sound.setLevel(d.k, Number(d.i)); document.querySelectorAll(`[data-act="snd-level"][data-k="${d.k}"]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset.i === d.i)); },
  new: () => showScenarios(), title: () => { closeModal(); showTitle(); }, continue: () => continueGame(),
  scenario: (d) => showParties(d.id), start: (d) => startGame(d.id, d.party),
  difficulty: (d) => { app.difficulty = Number(d.d); document.querySelectorAll('[data-act="difficulty"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.d === d.d)); },
  tour: () => { app.pendingTour = false; startGameTour(); },
  "watch-count": () => openingCount(),
  help: () => modal(helpHTML(app.game?.s.player, app.game?.year()), { wide: true }), close: () => closeModal(),
  menu: () => modal(`<div class="modal-head"><div><div class="kicker">Tiga Negara</div><h2>${T("Menu")}</h2></div><button class="icon-btn" data-act="close">✕</button></div>
    <div class="modal-body"><p class="note">${T("The game saves itself at the end of every month, in this browser.")}${app.game ? ` ${T("Rules: {name}.", { name: app.game.s.rules === "real" ? T("Realistic") : T("Three Kingdoms") })}` : ""}</p>
      <div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Language")}</span>${langSeg()}</div>
      ${app.game ? `<div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Pace")}</span>${paceSeg(app.game.step)}<span class="muted">${T("Months per turn. Polling day and nomination day still fall in their own month.")}</span></div>` : ""}
      <div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Animation")}</span><div class="seg">${[["on", N("Full")], ["fast", N("Fast")], ["off", N("Off")]].map(([k, n]) => `<button data-act="anim" data-m="${k}" aria-pressed="${app.anim === k}">${T(n)}</button>`).join("")}</div>
      <span class="muted">${T("Tap the map or press Space to skip one that is playing.")}</span></div>
      ${sndRows()}
      <div class="setup-opts" style="margin:12px 0 4px"><span class="kicker">${T("Graphics")}</span><div class="seg">${[["rich", N("Rich")], ["simple", N("Simple")]].map(([k, n]) => `<button data-act="gfx" data-m="${k}" aria-pressed="${app.gfx === k}">${T(n)}</button>`).join("")}</div></div>
      ${fsRow()}</div>
    <div class="modal-foot"><button class="btn" data-act="help">${T("How to play")}</button>${app.game ? `<button class="btn" data-act="tour">${T("Guided tour")}</button>` : ""}<button class="btn danger" data-act="title">${T("Quit to title")}</button><button class="btn gold" data-act="close">${T("Resume")}</button></div>`),
  lang: async (d) => {
    // on the title screen a language is its own page; in a game it changes in place and the game goes on
    if (!app.game && pathLang() && !modal.open) { location.href = `/${d.l}/${location.search}`; return; }
    await setLang(d.l); applyStatic();
    if (app.game) { refresh(); if (modal.open) acts.menu(); } else if (app.screen) app.screen();
  },
  gfx: (d) => { setGfx(d.m); document.querySelectorAll('[data-act="gfx"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === app.gfx)); },
  anim: (d) => { setAnim(d.m); document.querySelectorAll('[data-act="anim"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.m === d.m)); },
  "en-skip": () => modal.finish?.(),
  "en-seat": (d) => { const g = app.game, el = $("#en-seat"), last = g.st(d.c)?.last; if (!el || !last) return; el.innerHTML = seatResultHTML(g, d.c, last); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); },
  party: () => partyModal(), "party-tab": (d) => partyModal(d.tab),
  news: () => { app.newsOpen = !app.newsOpen; renderNews(); },
  "news-modal": () => { const g = app.game; modal(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))}</div><h2>${T("Berita · News")}</h2></div><button class="icon-btn" data-act="close">✕</button></div>
    <div class="modal-body"><div class="news-list" style="padding:6px 0">${g.s.log.slice(-60).reverse().map((it) => `<div class="news-item ${it.type}" ${it.seats?.length === 1 ? `data-act="goto" data-seat="${it.seats[0]}"` : ""}><span class="when">${esc(dl(g, it.t))}</span>${esc(say(it.text))}</div>`).join("")}</div></div>`); },
  sheet: () => { if (performance.now() - (app.sheetDragged || 0) > 400) setSheet(app.sheet === "full" ? "half" : "full"); },
  lens: (d) => { lensMenu(false); if (app.lens === d.id) return; app.view.crossfade(340); app.lens = d.id; renderLens(); app.view.invalidate(); },
  "lens-menu": () => lensMenu(!document.body.classList.contains("lens-open")),
  "zoom-in": () => app.view.zoomBy(1.7), "zoom-out": () => app.view.zoomBy(1 / 1.7), "zoom-home": () => { syncPad(); app.view.home(); },
  "next-ready": () => nextReady(),
  yields: () => { if (isPhone()) partyModal(); },
  goto: (d) => { closeModal(); selectSeat(d.seat, true); },
  deselect: () => selectSeat(null),
  unit: (d) => { const id = Number(d.id); app.selUnits.has(id) ? app.selUnits.delete(id) : app.selUnits.add(id); renderSeat(); },
  develop: (d) => { if (report(app.game.develop(app.game.s.player, app.sel, Number(d.k)))) seatFx(app.sel, `▲ ${devName(Number(d.k)).main}`, "#ecd08e"); },
  rally: () => { const g = app.game, r = g.rally(g.s.player, app.sel); if (report(r)) { seatFx(app.sel, `📢 ${(r.crowd / 1000).toFixed(0)}k`, "#ffd27a"); app.view.sparks && (() => { const s = app.view.geo.shapes[app.sel], [x, y] = app.view.toScreen(s.pt[0], s.pt[1]); app.view.sparks.confetti(x, y, [partyColor(g.s.player), "#ffe9a8"], { count: 50 }); })(); } },
  drop: (d) => {
    const g = app.game, c = d.seat || app.sel, r = g.dropCandidate(g.s.player, c);
    toast(say(r.msg), !r.ok || r.rebel); save(); refresh();
    if (modal.open && $("#modal .weak")) { const f = modal.onClose; modal(nominationHTML(g), { wide: true, onClose: f }); }
  },
  focus: () => { const g = app.game; if (g.s.camp && !g.s.camp.desk) modal(focusHTML(g), { wide: true }); },
  "focus-pick": (d) => {
    const g = app.game, me = g.s.player, r = g.campaignFocus(me, d.f);
    if (!r.ok) { toast(say(r.msg), true); return; }
    closeModal(); save(); refresh();
    sound.play(d.f === "debate" ? (r.won ? "cheer" : "groan") : "stamp");
    const F = FOCUS[d.f];
    toast(`${F.icon} ${T(F.name)}: ${say(r.msg)}`, d.f === "debate" && !r.won);
    const seats = g.campSeats(me).filter((c) => app.view.onScreen(c, 0)).slice(0, d.f === "debate" && !r.won ? 0 : 10);
    for (const c of seats) seatFx(c, F.icon, partyColor(me));
  },
  battlegrounds: () => modal(battlegroundHTML(app.game), { wide: true }),
  buses: () => { const g = app.game, r = g.buses(g.s.player); toast(say(r.msg), !r.ok); save(); refresh(); if (r.ok) { closeModal(); for (const c of r.seats.slice(0, 12)) seatFx(c, "🚌", "#ffd27a"); } },
  ceramah: () => { const r = app.game.ceramah(app.game.s.player, app.sel); if (report(r)) seatFx(app.sel, `📣 +${r.gain.toFixed(1)}`, "#9be29b"); },
  pujuk: () => {
    const g = app.game, c = app.sel, v = app.view;
    v.hold([c]);
    const r = g.pujuk(g.s.player, c);
    if (r.ok && r.success) { save(); refresh(); toast(say(r.msg)); sound.play("flip"); v.addFx(flipFx(v, c)); return; }
    v.release([c]);
    if (r.ok) { toast(say(r.msg), true); save(); refresh(); seatFx(c, "✗", "#ff9a80"); } else report(r);
  },
  "recruit-open": () => openRecruit(),
  recruit: (d) => { const r = app.game.recruit(app.game.s.player, app.sel, d.type); if (report(r)) { closeModal(); seatFx(app.sel, `${UNIT_ICON[d.type] || ""} ${unitName(d.type, app.game.s.player, app.game.year()).main}`, "#ecd08e"); } },
  target: () => enterTargeting(), "cancel-target": () => leaveTargeting(),
  "attack-from": (d) => openCampaign(d.from, app.sel),
  pick: (d) => { const p = app.pending; if (!p) return; const id = Number(d.id); p.chosen.has(id) ? p.chosen.delete(id) : p.chosen.add(id); const { from, to, chosen } = p; modal.onClose = null; openCampaign(from, to, [...chosen]); },
  desk: (d) => {
    if (!app.desk) return;
    app.desk.choices[d.seat] = d.ch;
    if (d.seat.startsWith("talk")) $("#desk-body").innerHTML = deskTable(app.game);
    else document.querySelectorAll(`#desk-body tr[data-seat="${d.seat}"] [data-act="desk"]`).forEach((b) => b.setAttribute("aria-pressed", b.dataset.ch === d.ch));
    $("#desk-sum").innerHTML = deskSum(app.game);
  },
  "desk-tab": (d) => { if (!app.desk) return; app.desk.tab = d.tab; document.querySelectorAll('[data-act="desk-tab"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.tab === d.tab)); $("#desk-body").innerHTML = deskTable(app.game); },
  "desk-reset": () => { if (!app.desk) return; app.desk.choices = {}; $("#desk-body").innerHTML = deskTable(app.game); $("#desk-sum").innerHTML = deskSum(app.game); },
  "campaign-go": async () => {
    const p = app.pending, g = app.game, v = app.view; if (!p || app.busy) return;
    const me = g.s.player, pair = [p.from, p.to];
    v.hold(pair);
    const r = g.campaign(me, p.from, p.to, [...p.chosen]);
    if (!r.ok) { v.release(pair); return toast(say(r.msg), true); }
    app.pending = null; modal.onClose = null; save();
    closeModal(); renderTopbar();
    if (animOn()) {
      beginBusy();
      await battleTour([r], { kicker: T(g.s.camp ? "Campaign" : "Turun padang"), home: false });
      endBusy();
    }
    v.release(pair);
    modal(`<div class="modal-head"><div><div class="kicker">${T(g.s.camp ? "Campaign report" : "Turun padang report")} · ${esc(dl(g))}</div><h2>${esc(g.seat(r.to).name)}</h2></div></div><div class="modal-body">${battleHTML(g, r)}</div>
      <div class="modal-foot"><button class="btn gold" data-act="close">${T("Continue")}</button></div>`, { onClose: () => { selectSeat(r.to); refresh(); } });
    refresh();
  },
  "propose-pact": (d) => { const r = app.game.proposePact(app.game.s.player, d.party); toast(say(r.msg), !r.ok || !r.success); save(); refresh(); partyModal("parliament"); },
  "break-pact": (d) => { const r = app.game.breakPact(app.game.s.player, d.party); toast(say(r.msg), !r.ok); save(); refresh(); partyModal("parliament"); },
  jelajah: () => { const r = app.game.jelajah(app.game.s.player); toast(say(r.msg), !r.ok); save(); refresh(); partyModal("parliament"); },
  pace: (d) => { const n = Number(d.n); if (app.game) { app.game.setStep(n); save(); refresh(); } else app.step = n; document.querySelectorAll('[data-act="pace"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.n === d.n)); },
  gmode: (d) => { app.gmode = d.r; document.querySelectorAll('[data-act="gmode"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.r === d.r)); const n = $("#gmode-note"); if (n) n.textContent = gmodeNote(); },
  decide: (d) => { const g = app.game, next = app.afterCard; const r = g.decide(d.c); save(); refresh(); if (r) historyCard(g, r, next); else { closeModal(); } },
  why: (d) => { const g = app.game, next = app.afterCard; if (!g.s.issue) return; sound.play("page"); modal(whyHTML(g, d.c), { wide: true, onClose: next }); },
  "why-back": () => { const g = app.game, next = app.afterCard; modal.onClose = null; issueCard(g, next, true); },
  stance: (d) => { const g = app.game, next = app.afterCard, id = g.s.issue?.id; const r = g.takeStance(d.c || null); save(); refresh(); if (r) stanceResult(g, r, next); else closeModal(); },
  "open-decision": () => openDecision(),
  bio: (d) => bioModal(d.i),
  rules: (d) => { app.rules = d.r; document.querySelectorAll('[data-act="rules"]').forEach((b) => b.setAttribute("aria-pressed", b.dataset.r === d.r)); const n = $("#rules-note"); if (n) n.textContent = rulesNote(); },
  order: (d) => { const g = app.game; g.setOrder(g.s.player, d.state, d.id); save(); refresh(); partyModal("divisions"); },
  "jelajah-negeri": (d) => { const g = app.game, r = g.jelajahNegeri(g.s.player, d.state); if (report(r)) for (const c of g.stateSeats[d.state]) if (g.st(c).sup[g.s.player] >= 2) seatFx(c, "📣", "#9be29b"); },
  manifesto: (d) => { const r = app.game.setManifesto(app.game.s.player, d.id); toast(say(r.msg), !r.ok); save(); refresh(); partyModal("strategy"); },
  "dissolve-ask": () => { const g = app.game; modal(`<div class="modal-head"><div><div class="kicker">${esc(dl(g))}</div><h2>${T("Dissolve Parliament?")}</h2></div></div>
    <div class="modal-body help"><p>${T("You will advise the Yang di-Pertuan Agong to dissolve Parliament. Polling day will be {date}, two months from now, and every seat will be contested.", { date: `<b>${esc(dl(g, g.s.turn + 2))}</b>` })}</p>
    <p class="muted">${T("Your culaan today: {n} of {total} seats.", { n: g.projected(g.s.player), total: g.codes.length })}</p></div>
    <div class="modal-foot"><button class="btn" data-act="party-tab" data-tab="strategy">${T("Not yet")}</button><button class="btn gold" data-act="dissolve">${T("Dissolve Parliament")}</button></div>`); },
  dissolve: () => { const r = app.game.dissolve(app.game.s.player); toast(say(r.msg), !r.ok); save(); refresh(); partyModal("strategy"); },
  bantuan: () => { const r = app.game.bantuan(app.game.s.player); toast(say(r.msg), !r.ok); save(); refresh(); partyModal("strategy"); },
  lure: (d) => { const r = app.game.lure(app.game.s.player, d.party); toast(say(r.msg), !r.ok || !r.success); save(); refresh(); partyModal("parliament"); },
  "leave-bloc": () => { const r = app.game.leaveBloc(app.game.s.player); toast(say(r.msg), !r.ok); save(); refresh(); partyModal("overview"); },
  auto: () => { const n = app.game.autoManage(app.game.s.player); toast(n ? TN(n, "Your organising secretary carried out 1 order.", "Your organising secretary carried out {n} orders.") : T("Nothing useful left to do this month.")); save(); refresh(); },
  end: () => endMonth(),
  "share-click": (d) => track("share_click", { net: d.net }),
  "share-native": (d) => {
    const g = app.game; track("share_click", { net: "native" });
    navigator.share({ title: "Tiga Negara", text: shareText(g, Number(d.s), Number(d.g)), url: shareLink(g, Number(d.s), Number(d.g), "native") }).catch(() => {});
  },
  "share-copy": (d) => {
    const g = app.game; track("share_click", { net: "copy" });
    navigator.clipboard?.writeText(`${shareText(g, Number(d.s), Number(d.g))} ${shareLink(g, Number(d.s), Number(d.g), "copy")}`).then(() => toast(T("Link copied"))).catch(() => {});
  },
};
document.addEventListener("click", (e) => {
  // until the game has loaded, the page's own small script keeps a press of Play for later
  if (!app.index) return;
  if (app.busy) { if (e.target.closest('[data-act="bt-skip"]')) skipTour(); else skipAnim(); return; }
  const el = e.target.closest("[data-act]");
  if (el) { if (el.disabled) return; if (el.dataset.act !== "mute" && el.dataset.act !== "snd-on") sound.play("click"); const f = acts[el.dataset.act]; if (f) f(el.dataset, el); return; }
  if (e.target.id === "modal" && !e.target.querySelector('[data-act="campaign-go"], #desk-body')) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.target.matches?.("input,textarea")) return;
  if (app.busy) { if (e.key === "Escape" && app.bt) { e.preventDefault(); skipTour(); } else if (["Escape", " ", "Enter"].includes(e.key)) { e.preventDefault(); skipAnim(); } return; }
  if (e.key === "Escape") { if (!$("#modal").hidden) { if (!$("#desk-body")) closeModal(); } else if (app.mode) leaveTargeting(); else if (app.sel) selectSeat(null); }
  else if ((e.key === "e" || e.key === "E") && app.game && $("#modal").hidden && !$("#screen").innerHTML) endMonth();
  else if ((e.key === "m" || e.key === "M") && !e.ctrlKey && !e.metaKey && !e.altKey) toggleSound();
  else if ((e.key === "f" || e.key === "F") && fs.can && !e.ctrlKey && !e.metaKey && !e.altKey) toggleFullscreen();
});
async function moveUnits(from, to, ids) {
  const g = app.game, v = app.view, me = g.s.player;
  const types = g.st(from).units.filter((u) => ids.includes(u.id)).map((u) => u.type);
  v.hold([from, to]);
  const r = g.move(me, from, to, ids);
  if (!r.ok) { v.release([from, to]); return toast(say(r.msg), true); }
  save();
  sound.play("march");
  if (animOn()) { beginBusy(); await v.addFx(marchFx(v, from, to, { color: partyColor(me), ink: partyInk(me), icons: types.map((t) => UNIT_ICON[t]), attack: false, dur: 620 })); endBusy(); }
  v.release([from, to]);
  toast(say(r.msg)); refresh(); selectSeat(to);
}
function onMapSelect(code) {
  const g = app.game;
  if (app.busy) return skipAnim();
  if (!g) return;
  if (app.mode) {
    const { from, ids } = app.mode;
    if (!code || !app.view.targets.has(code)) { leaveTargeting(); if (code) selectSeat(code); return; }
    const kind = app.view.targets.get(code);
    leaveTargeting();
    if (kind === "move") moveUnits(from, code, ids); else openCampaign(from, code, ids);
    return;
  }
  if (document.body.classList.contains("lens-open")) { lensMenu(false); if (!code) return; }
  selectSeat(code);
  if (code && isPhone()) app.view.reveal(code);
}
function onMapHover(code, x, y) {
  const tip = $("#tooltip"), g = app.game || app.preview?.g;
  if (!code || !g || !g.st(code)) { tip.hidden = true; return; }
  const st = g.st(code), seat = g.seat(code);
  const top = Object.entries(st.sup).sort((a, b) => b[1] - a[1]).slice(0, 3);
  tip.innerHTML = `<b>${esc(seat.name.toUpperCase())}</b> <span class="muted">${code} · ${esc(stateName(seat.state))}</span><br>${esc(pname(st.owner))} · ${esc(g.person(st.mp).ballot)}<br>
    <span class="muted">${top.map(([p, v]) => `${esc(pname(p))} ${Math.round(v)}%`).join(" · ")}</span>${app.mode && app.view.targets?.has(code) ? `<br><b>${app.view.targets.get(code) === "attack" ? T(g.s.camp ? "Click to campaign here" : "Click to go turun padang here") : T("Click to move here")}</b>` : ""}`;
  tip.hidden = false;
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = `${Math.min(window.innerWidth - w - 8, x + 14)}px`;
  tip.style.top = `${Math.min(window.innerHeight - h - 8, y + 16)}px`;
}

window.addEventListener("resize", () => { if (app.game) { syncPad(); app.view.invalidate(); } });

// ------------------------------------------------------------------ boot
function applyStatic() {
  const set = (sel, text) => { const el = $(sel); if (el) el.setAttribute("aria-label", text); };
  set("#map", T("Map of the parliamentary seats of Peninsular Malaysia"));
  set("#seat-panel", T("Seat details")); set("#news", T("News")); set("#lens-dock", T("Map lenses"));
  // a published page has its own title, written for search results in its language
  if (!LANDING) document.title = T("Tiga Negara: Semenanjung — a Three Kingdoms strategy game on Malaysia's parliament seats");
}
async function boot() {
  await setLang(preferredLang(), false); applyStatic();
  if ($("#loading")) $("#loading").textContent = T("Surveying the constituencies…");
  try { ({ avatarSVG } = await import("./avatar.js")); } catch (e) { console.warn("avatar module unavailable, using initials", e); }
  try { logoFiles = new Set((await loadJSON("assets/logos/manifest.json")).files || []); } catch { /* no overrides */ }
  app.index = await loadIndex();
  app.view = new MapView($("#map"), { onSelect: onMapSelect, onHover: onMapHover });
  let mode = null;
  try { mode = new URLSearchParams(location.search).get("anim") || localStorage.getItem(ANIM_KEY); } catch { /* ignore */ }
  setAnim(mode || (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "off" : "on"));
  let gfx = null;
  try { gfx = new URLSearchParams(location.search).get("gfx") || localStorage.getItem(GFX_KEY); } catch { /* ignore */ }
  setGfx(gfx || "rich");
  if (/[?&]debug=1/.test(location.search)) { window.__app = app; window.__sound = sound; }
  sound.init(); sound.setMood("calm");
  bindSheet();
  const covered = () => { app.view.covered = !!$("#screen").firstElementChild; };
  covered();
  new MutationObserver(() => { screenIn(); covered(); }).observe($("#screen"), { childList: true });
  // a living backdrop for the title screen: the most recent election
  const last = app.index.scenarios[app.index.scenarios.length - 1];
  const sc = await loadScenario(last.id), map = await loadMap(sc.delim);
  setNames(sc);
  const g = new Game(sc, map, null, { player: Object.keys(sc.parties)[0] });
  app.preview = { id: last.id, g };
  app.geo = decodeMap(map); app.view.setGeo(app.geo); bindMap(g);
  $("#loading")?.remove();
  showTitle();
  document.documentElement.classList.add("tn-ready");
  trackReturn();
  countPlayers(() => !!app.game);
  // a press of Play before the game had loaded (the published pages note it) is carried out now
  const queued = window.__tnQueued; window.__tnQueued = null;
  // ?play=GE-14, from an election's page: straight to choosing a party in that election
  const play = new URLSearchParams(location.search).get("play");
  if (play && app.index.scenarios.some((s) => s.id === play)) showParties(play);
  else if (queued && acts[queued]) acts[queued]({});
}
// offline play: sw.js keeps the whole game in the browser; a new version waits until the player reloads
function offline() {
  if (!("serviceWorker" in navigator) || /[?&]sw=0/.test(location.search)) return;
  const fresh = !navigator.serviceWorker.controller;
  const offer = (w) => {
    const el = $("#update");
    el.innerHTML = `${esc(T("A new version of the game is ready."))} <button class="btn small gold" data-act="sw-reload">${esc(T("Reload"))}</button>`;
    el.hidden = false; replay(el);
    el.querySelector("button").onclick = () => {
      if (app.game) save();
      navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
      w.postMessage("update");
    };
  };
  const installed = (w) => {
    if (navigator.serviceWorker.controller) offer(w);
    else if (fresh) caches.keys().then((ks) => { if (ks.some((k) => /^tiga-negara-[0-9a-f]+$/.test(k))) toast(T("Saved for offline play: the game now works without internet.")); }).catch(() => {});
  };
  // an update may already be downloading, or waiting, by the time registration resolves
  const watch = (w) => { if (!w) return; if (w.state === "installed") installed(w); else w.addEventListener("statechange", () => { if (w.state === "installed") installed(w); }); };
  navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((reg) => {
    if (reg.waiting) watch(reg.waiting); else watch(reg.installing);
    reg.addEventListener("updatefound", () => watch(reg.installing));
    // look for a newer version now (browsers do not always check on load) and every hour in a long-running tab
    if (navigator.serviceWorker.controller && navigator.onLine !== false) reg.update().catch(() => {});
    navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ keep: location.pathname })).catch(() => {});
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch((e) => console.warn("offline play unavailable", e));
}
boot().then(offline).catch((e) => {
  console.error(e);
  const el = $("#loading") || $("#screen [data-boot-status]");
  if (el) { el.hidden = false; el.textContent = T("Could not start: {error}", { error: e.message }); }
});
