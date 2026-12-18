// Runs only for requests that match no static file (wrangler.jsonc: assets.run_worker_first is off), so the
// game's files and pages never invoke it. It sends a visit to "/" on to a language, answers old addresses,
// and logs what is missing so that broken links can be found in Workers Logs. scripts/pack_worker.py builds
// the single-Worker deploy around the same route() function.
export const LANGS = ["ms", "en", "zh", "ta"];

// "/" is the x-default of every language version: the language the player chose before (cookie set by the
// game), else the browser's, else English. A temporary redirect, so search engines keep "/" as the entry point.
export function chooseLang(request) {
  const cookie = /(?:^|;\s*)tn_lang=(ms|en|zh|ta)\b/.exec(request.headers.get("Cookie") || "");
  if (cookie) return cookie[1];
  for (const part of (request.headers.get("Accept-Language") || "").split(",")) {
    const tag = part.trim().split(";")[0].toLowerCase(), base = tag.split("-")[0];
    if (LANGS.includes(base)) return base;
    if (base === "id") return "ms";     // Indonesian browsers read Malay more easily than English
  }
  return "en";
}

const redirect = (to, status, extra = {}) => new Response(null, { status, headers: { Location: to, "Cache-Control": status === 301 ? "public, max-age=86400" : "private, no-store", ...extra } });

const esc = (x) => String(x).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let SHARE = null;   // share-data.json, written by scripts/build_pages.mjs

// A shared result: /en/share/?e=GE-14&p=PAS&s=140&g=2. Every value is checked against the real election (its
// parties, its number of seats), so the preview can only ever say "I led <a real party> to <n> of <seats>
// seats, starting from <a real election>". Not for search engines: noindex.
async function sharePage(url, lang, asset) {
  SHARE ||= await (await asset("/share-data.json"))?.json();
  const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : null);   // never Object.prototype keys from the query
  const q = url.searchParams, E = own(SHARE?.elections, q.get("e")), L = own(SHARE?.lang, lang);
  const party = own(own(E?.parties, q.get("p")), lang), n = Number(q.get("s")), gov = Number(q.get("g"));
  if (typeof party !== "string") return redirect(`/${lang}/`, 302);
  if (!E || !L || !party || !Number.isInteger(n) || n < 1 || n > E.seats || ![0, 1, 2].includes(gov)) return redirect(`/${lang}/`, 302);
  const fill = (tpl, v) => tpl.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
  const election = E.n ? fill(L.ge, { n: E.n, year: E.year }) : L.first;
  const text = fill(gov ? L.ledGov : L.led, { party, n, total: E.seats, election });
  const canon = new URL(url); for (const k of [...canon.searchParams.keys()]) if (k.startsWith("utm_")) canon.searchParams.delete(k);
  const origin = url.origin, img = origin + E.og, play = `${L.home}?play=${encodeURIComponent(q.get("e"))}`;
  const html = `<!doctype html>
<html lang="${lang === "zh" ? "zh-Hans" : lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${esc(text)}</title><meta name="description" content="${esc(L.desc)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Tiga Negara"><meta property="og:url" content="${esc(canon.href)}">
<meta property="og:title" content="${esc(text)}"><meta property="og:description" content="${esc(L.desc)}">
<meta property="og:image" content="${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(text)}"><meta name="twitter:description" content="${esc(L.desc)}"><meta name="twitter:image" content="${img}">
<link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="${SHARE.css}"></head>
<body><main><p class="kicker">Tiga Negara · ${esc(L.tagline)}</p><h1>${esc(text)}</h1>
<p><img src="${E.og}" width="1200" height="630" alt="" style="width:100%;height:auto;border:1px solid var(--line);border-radius:6px"></p>
<p><a class="btn gold big" href="${esc(play)}">${esc(L.play)}: ${E.year}</a> <a class="btn" href="${esc(E.page[lang])}">${esc(election)}</a></p>
<p class="source">${esc(L.footNote)}</p></main></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff" } });
}

// anonymous game events from js/track.js: written to Workers Analytics Engine when the EVENTS binding exists,
// else to Workers Logs. Only known names and short fields are kept.
const EVENT_NAMES = new Set(["game_start", "election_selected", "game_finish", "share_click", "return_day2"]);
async function event(request, env) {
  let d = null;
  try { const t = await request.text(); if (t.length < 600) d = JSON.parse(t); } catch { /* ignore */ }
  if (!d || !EVENT_NAMES.has(d.n)) return new Response(null, { status: 204 });
  const f = (k) => String(d[k] ?? "").slice(0, 24);
  const row = { n: d.n, l: f("l"), e: f("e"), p: f("p"), k: f("k") || f("net") || [f("r"), f("m")].filter(Boolean).join("/"), s: Number(d.s) || 0, t: Number(d.t) || Number(d.days) || 0, c: request.cf?.country || "" };
  if (env?.EVENTS?.writeDataPoint) env.EVENTS.writeDataPoint({ indexes: [row.n], blobs: [row.n, row.l, row.e, row.p, row.k, row.c], doubles: [row.s, row.t] });
  else console.log(JSON.stringify({ event: row }));
  return new Response(null, { status: 204 });
}

// what to do with a request no file answered: a Response, or null to fall through to a 404.
// asset(path) returns a site file as a Response (or null).
export async function route(request, env, asset) {
  if (request.method === "POST" && new URL(request.url).pathname === "/e") return event(request, env);
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const sh = /^\/(ms|en|zh|ta)\/share\/$/.exec(new URL(request.url).pathname);
  if (sh) return sharePage(new URL(request.url), sh[1], asset);
  return routeAddress(request);
}

function routeAddress(request) {
  const url = new URL(request.url), p = url.pathname;
  if (p === "/" || p === "/index.html") {
    // older links may name the language in the query string: /?lang=zh
    const q = url.searchParams.get("lang");
    if (LANGS.includes(q)) { url.searchParams.delete("lang"); return redirect(`/${q}/${url.search}`, 301); }
    return redirect(`/${chooseLang(request)}/${url.search}`, 302, { Vary: "Cookie, Accept-Language" });
  }
  // a language page without its closing slash
  const m = /^\/(ms|en|zh|ta)$/.exec(p);
  if (m) return redirect(`/${m[1]}/${url.search}`, 301);
  return null;
}

export function logMiss(request, status) {
  const url = new URL(request.url);
  console.log(JSON.stringify({ miss: status, method: request.method, path: url.pathname, query: url.search.slice(0, 120),
    ua: (request.headers.get("User-Agent") || "").slice(0, 160), ref: request.headers.get("Referer") || "", country: request.cf?.country || "" }));
}

export default {
  async fetch(request, env) {
    const asset = async (p) => { const r = await env.ASSETS.fetch(new Request(new URL(p, request.url))); return r.ok ? r : null; };
    const r = await route(request, env, asset);
    if (r) return r;
    if (request.method !== "GET" && request.method !== "HEAD") {
      logMiss(request, 405);
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    logMiss(request, 404);
    const page = await env.ASSETS.fetch(new Request(new URL("/404.html", request.url), { method: "GET" }));
    return new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
  },
};
