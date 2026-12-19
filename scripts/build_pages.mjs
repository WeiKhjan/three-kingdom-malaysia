// Writes the published HTML pages: the game's page in each language (/ms/, /en/, /zh/, /ta/), with its title
// screen and an introduction in the HTML itself so that it reads without JavaScript, and the guide, election,
// party, FAQ, about, privacy and disclaimer pages under each. Also sitemap.xml and llms.txt.
//   node scripts/build_pages.mjs <out-dir> [asset-map.json]
// The asset map (written by scripts/build_site.mjs) gives the content-hashed name of each file; without it,
// files keep their own names, which is how a local preview runs.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setLang, setNames, t, tk, pname, pfull, blocName, stateName } from "../js/i18n.js";
import { helpHTML } from "../js/ui/help.js";
import { partyColor } from "../js/logos.js";
import SITE from "../pages/site.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [outDir, mapFile] = process.argv.slice(2);
if (!outDir) { console.error("usage: node scripts/build_pages.mjs <out-dir> [asset-map.json]"); process.exit(1); }
const AMAP = mapFile ? JSON.parse(readFileSync(mapFile, "utf8")) : {};
const A = (p) => AMAP[p] || `/${p}`;
const read = (f) => readFileSync(path.join(root, f), "utf8");
const json = (f) => JSON.parse(read(f));

const LANG_IDS = (process.env.TN_LANGS || "ms,en,zh,ta").split(",");   // TN_LANGS=en for a quick preview
const C = {};
for (const l of LANG_IDS) C[l] = (await import(`../pages/${l}.mjs`)).default;
const INDEX = json("data/index.json").scenarios;
const SC = Object.fromEntries(INDEX.map((s) => [s.id, json(`data/scenarios/${s.id}.json`)]));
const ORIGIN = SITE.origin;
const TODAY = new Date().toISOString().slice(0, 10);

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const strip = (s) => String(s).replace(/<[^>]+>/g, "");
const num = (n) => Math.round(n).toLocaleString("en-MY");
const pct1 = (n) => (Math.round(n * 10) / 10).toFixed(1);
const geNum = (id) => Number(id.slice(3));        // GE-00 is 1955, before the numbered general elections

// ---------------------------------------------------------------- addresses
// key: "home", "howto", ... or "election:GE-14"
function href(l, key) {
  const c = C[l];
  if (key === "home") return `/${l}/`;
  if (key.startsWith("election:")) {
    const s = INDEX.find((x) => x.id === key.slice(9));
    return `/${l}/${c.paths.elections}/${c.electionSlug(geNum(s.id), s.year)}/`;
  }
  return `/${l}/${c.paths[key]}/`;
}
const abs = (p) => ORIGIN + p;

// ---------------------------------------------------------------- shared head and frame
function head(l, key, { title, desc, jsonld = [], game = false, image = null }) {
  const c = C[l];
  if (title.length > 60) console.warn(`title over 60 characters (${title.length}) ${l} ${key}: ${title}`);
  if (desc.length > 155) console.warn(`description over 155 characters (${desc.length}) ${l} ${key}`);
  const alts = LANG_IDS.map((x) => `<link rel="alternate" hreflang="${C[x].htmlLang}" href="${abs(href(x, key))}">`).join("\n  ")
    + `\n  <link rel="alternate" hreflang="x-default" href="${abs(key === "home" ? "/" : href("en", key))}">`;
  const ogAlts = LANG_IDS.filter((x) => x !== l).map((x) => `<meta property="og:locale:alternate" content="${C[x].ogLocale}">`).join("\n  ");
  const img = abs(image || "/assets/og.jpg");
  return `<!doctype html>
<html lang="${c.htmlLang}"${game ? "" : ' class="doc"'}>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${abs(href(l, key))}">
  ${alts}
  <meta name="theme-color" content="#131e2a">
  <meta property="og:type" content="${key.startsWith("election:") ? "article" : "website"}">
  <meta property="og:site_name" content="Tiga Negara">
  <meta property="og:url" content="${abs(href(l, key))}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${img}">
  <meta property="og:image:type" content="image/jpeg">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${image ? "A map of Peninsular Malaysia's parliament seats coloured by the party that won each, with the seat count" : "Tiga Negara: a map of Peninsular Malaysia's parliament seats coloured by party, beside the game's title"}">
  <meta property="og:locale" content="${c.ogLocale}">
  ${ogAlts}
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${img}">
  <meta name="twitter:image:alt" content="A map of Peninsular Malaysia's parliament seats coloured by party, beside the game's title">
  <link rel="icon" href="/favicon.ico" sizes="32x32">
  <link rel="icon" type="image/svg+xml" href="${A("assets/icons/icon.svg")}">
  <link rel="apple-touch-icon" href="${A("assets/icons/icon-180.png")}">
  <link rel="manifest" href="/manifest.webmanifest">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Tiga Negara">
  <meta name="apple-mobile-web-app-status-bar-style" content="black">
  ${SITE.verify.google ? `<meta name="google-site-verification" content="${esc(SITE.verify.google)}">` : ""}
  ${SITE.verify.bing ? `<meta name="msvalidate.01" content="${esc(SITE.verify.bing)}">` : ""}
  ${game && SITE.events ? `<meta name="tn-events" content="1">` : ""}
  <link rel="stylesheet" href="${A(game ? "css/style.css" : "css/pages.css")}">
  ${jsonld.map((o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n  ")}
  ${SITE.cfBeacon ? `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='${JSON.stringify({ token: SITE.cfBeacon })}'></script>` : ""}
</head>`.replace(/\n\s*\n/g, "\n");
}

function langLinks(l, key, cls = "langs") {
  return `<nav class="${cls}" aria-label="${esc(C[l].ui.language)}">${LANG_IDS.map((x) => x === l
    ? `<a href="${href(x, key)}" aria-current="page" lang="${C[x].htmlLang}">${esc(C[x].label)}</a>`
    : `<a href="${href(x, key)}" hreflang="${C[x].htmlLang}" lang="${C[x].htmlLang}">${esc(C[x].label)}</a>`).join("")}</nav>`;
}

function footer(l) {
  const u = C[l].ui;
  const k = ["home", "howto", "elections", "parties", "faq", "about", "privacy", "disclaimer"];
  return `<footer class="site-foot">
  <nav aria-label="Tiga Negara">${k.map((x) => `<a href="${href(l, x)}">${esc(u.nav[x])}</a>`).join("")}</nav>
  <p>${esc(u.footNote)}</p>
  <p class="muted">© ${new Date().getFullYear()} Tiga Negara · ${esc(u.updated)} ${TODAY}</p>
</footer>`;
}

function breadcrumbLD(l, trail) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: trail.map(([name, key], i) => ({ "@type": "ListItem", position: i + 1, name: strip(name), item: abs(href(l, key)) })) };
}

// a text page: header, breadcrumb, article, call to play, footer
function docPage(l, key, { title, desc, h1, kicker = "", body, trail, jsonld = [], cta = true, image = null }) {
  const c = C[l], u = c.ui;
  const crumbs = [[u.home, "home"], ...trail];
  return `${head(l, key, { title, desc, image, jsonld: [breadcrumbLD(l, crumbs), ...jsonld] })}
<body>
<a class="skip" href="#main">${esc(u.skip)}</a>
<header class="site-head">
  <a class="brand" href="${href(l, "home")}"><span class="seal" aria-hidden="true">三</span><span>Tiga Negara</span></a>
  <nav class="site-nav" aria-label="Tiga Negara">${["howto", "elections", "parties", "faq"].map((x) => `<a href="${href(l, x)}"${x === key || (key.startsWith("election:") && x === "elections") ? ' aria-current="page"' : ""}>${esc(u.nav[x])}</a>`).join("")}</nav>
  ${langLinks(l, key)}
  <a class="btn gold" href="${href(l, "home")}">${esc(u.play)}</a>
</header>
<main id="main">
  <nav class="crumbs" aria-label="Breadcrumb"><ol>${crumbs.map(([n, k], i) => i < crumbs.length - 1 ? `<li><a href="${href(l, k)}">${esc(strip(n))}</a></li>` : `<li aria-current="page">${esc(strip(n))}</li>`).join("")}</ol></nav>
  <article>
    ${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ""}
    <h1>${h1}</h1>
    ${body}
  </article>
  ${cta ? `<aside class="cta"><a class="btn gold big" href="${href(l, "home")}">${esc(u.playFree)}</a></aside>` : ""}
</main>
${footer(l)}
</body>
</html>
`;
}

// ---------------------------------------------------------------- the game's page
const SHELL = read("index.html");
function gamePage(l) {
  const c = C[l], u = c.ui, h = c.home;
  const jsonld = [
    { "@context": "https://schema.org", "@type": "WebSite", "@id": `${ORIGIN}/#website`, name: "Tiga Negara", alternateName: ["Tiga Negara: Semenanjung", "Three Kingdoms of the Peninsula"], url: abs(href(l, "home")), inLanguage: c.htmlLang, publisher: { "@id": `${ORIGIN}/#org` } },
    { "@context": "https://schema.org", "@type": "Organization", "@id": `${ORIGIN}/#org`, name: SITE.owner || "Tiga Negara", url: `${ORIGIN}/`, logo: abs(A("assets/icons/icon-512.png")), ...(SITE.email ? { email: SITE.email } : {}), ...(SITE.sameAs.length ? { sameAs: SITE.sameAs } : {}) },
    {
      "@context": "https://schema.org", "@type": "VideoGame", "@id": `${ORIGIN}/#game`, name: "Tiga Negara: Semenanjung", alternateName: "Tiga Negara",
      url: abs(href(l, "home")), description: c.meta.home.desc, image: abs("/assets/og.jpg"),
      genre: ["Strategy", "Grand strategy", "Political simulation"], gamePlatform: "Web browser", applicationCategory: "GameApplication", operatingSystem: "Any (web browser)",
      playMode: "SinglePlayer", inLanguage: LANG_IDS.map((x) => C[x].htmlLang), isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "MYR", availability: "https://schema.org/InStock" },
      publisher: { "@id": `${ORIGIN}/#org` }, contentLocation: { "@type": "Place", name: "Peninsular Malaysia" },
      temporalCoverage: "1955/2022",
    },
  ];
  const elections = INDEX.map((s) => `<li><a href="${href(l, `election:${s.id}`)}"><b>${s.year}</b> <span>${esc(tk(`${s.id}.title`, s.title.split("·")[1].trim()))}</span></a></li>`).join("");
  const faq = c.faq.items.slice(0, 4).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join("");
  const landing = `<div class="title-wrap"><div class="title-card" data-landing="${l}">
    <div class="title-seal" aria-hidden="true">三</div>
    <div class="kicker">${esc(t("Semenanjung Malaysia · 1955 – 2022"))}</div>
    <h1>Tiga Negara <span class="tagline">${esc(u.tagline)}</span></h1>
    <div class="sub">${esc(t("Three Kingdoms of the Peninsula"))}</div>
    <div class="rule"></div>
    <div class="lang-row">${langLinks(l, "home", "seg lang-seg")}</div>
    <p>${t("A grand strategy game in the tradition of <i>Romance of the Three Kingdoms</i>, played on the real parliamentary seats of Peninsular Malaysia. Choose a general election, take charge of a real party with its real candidates, build up your seats, raise your <i>jentera</i> and go <i>turun padang</i> from constituency to constituency, then fight the campaign when the rakyat are called to vote. One round is one to three months, as you choose; the rakyat vote for their state governments and for Parliament in turn, every two and a half years.")}</p>
    <div class="title-actions" data-title-actions>
      <button class="btn gold btn-play" data-act="new" data-loading="${esc(u.loading)}">${esc(u.play)}</button>
      <a class="btn" href="${href(l, "howto")}">${esc(t("How to play"))}</a>
    </div>
    <div class="title-extras" data-title-extras></div>
    <p class="boot-status" data-boot-status hidden></p>
    <noscript><p class="boot-status">${esc(u.noscript)}</p></noscript>
    <div class="foot-note">${esc(t("A civic-education project built on open data: election results and boundaries from the Malaysian Election Corpus (electiondata.my), electoral-roll composition from TindakMalaysia, household income from DOSM (data.gov.my). Portraits are cartoons, emblems are simplified redrawings, and everything after the opening month is fiction."))}</div>
  </div></div>
  <div class="landing">
    <section><h2>${esc(h.whatTitle)}</h2>${h.what.map((p) => `<p>${p}</p>`).join("")}</section>
    <section><h2>${esc(h.stepsTitle)}</h2><ol class="steps">${h.steps.map(([a, b]) => `<li><b>${esc(a)}</b> ${esc(b)}</li>`).join("")}</ol></section>
    <section><h2>${esc(h.electionsTitle)}</h2><ul class="el-list">${elections}</ul></section>
    <section><h2>${esc(h.faqTitle)}</h2>${faq}<p><a href="${href(l, "faq")}">${esc(h.more)} →</a></p></section>
    ${footer(l)}
  </div>`;
  let body = SHELL.slice(SHELL.indexOf("<body>"));
  body = body.replace('<div id="screen" class="screen"></div>', `<div id="screen" class="screen">${landing}</div>`)
    .replace(/\s*<div id="loading">[^<]*<\/div>/, "")
    .replace('<script type="module" src="/js/app.js"></script>',
      // a press of Play before the game has loaded is remembered and carried out once it has
      `<script>addEventListener("click",function(e){if(document.documentElement.classList.contains("tn-ready"))return;var b=e.target.closest&&e.target.closest('[data-act="new"]');if(b){window.__tnQueued="new";b.classList.add("waiting")}});</script>\n  <script type="module" src="${A("js/app.js")}"></script>`);
  if (!body.includes('data-landing=')) throw new Error("index.html: #screen not found");
  return `${head(l, "home", { title: c.meta.home.title, desc: c.meta.home.desc, jsonld, game: true })}\n${body}`;
}

// ---------------------------------------------------------------- election facts, from the data
function facts(l, id) {
  const sc = SC[id], c = C[l], ix = INDEX.find((s) => s.id === id);
  setNames(sc);
  const seats = Object.entries(sc.seats);
  const blocOf = (p) => (sc.parties[p]?.coal && sc.parties[p].coal !== "ALONE" ? sc.parties[p].coal : p);
  const isBloc = (p) => sc.parties[p]?.coal && sc.parties[p].coal !== "ALONE";
  let votes = 0, contestedElectors = 0, turnoutW = 0, unopposed = [];
  const pv = {};
  for (const [code, s] of seats) {
    if (s.res.length === 1) { unopposed.push(code); continue; }
    contestedElectors += s.electors; turnoutW += s.electors * s.turnout;
    for (const r of s.res) { votes += r[2]; pv[r[1]] = (pv[r[1]] || 0) + r[2]; }
  }
  const parties = Object.entries(sc.parties).map(([p, m]) => ({ p, m, bloc: isBloc(p) ? m.coal : null, won: m.won || 0, ran: m.ran || 0, votes: pv[p] || 0 }))
    .filter((x) => x.ran > 0).sort((a, b) => b.won - a.won || b.votes - a.votes);
  const blocs = {};
  for (const x of parties) { const b = x.p === "BEBAS" ? "BEBAS" : blocOf(x.p); blocs[b] ||= { b, won: 0, votes: 0 }; blocs[b].won += x.won; blocs[b].votes += x.votes; }
  const blocList = Object.values(blocs).filter((b) => b.won > 0).sort((a, b) => b.won - a.won || b.votes - a.votes);
  const bname = (b) => (b === "BEBAS" ? pfull("BEBAS") : sc.coalitions[b] ? blocName(b) : pname(b));
  const person = (i) => sc.people[i]?.[2] || sc.people[i]?.[1] || "";
  const contests = seats.filter(([, s]) => s.res.length > 1).map(([code, s]) => {
    const r = [...s.res].sort((a, b) => b[2] - a[2]);
    return { code, name: s.name, state: s.state, w: r[0], ru: r[1], margin: r[0][2] - r[1][2], mpct: r[0][3] - r[1][3] };
  });
  const byState = {};
  for (const [code, s] of seats) { const w = s.res.find((r) => r[4]) || s.res[0]; (byState[s.state] ||= {})[w[1]] = (byState[s.state][w[1]] || 0) + 1; }
  const [y, m, d] = sc.date.split("-").map(Number);
  const top = blocList[0], second = blocList[1];
  return {
    id, n: geNum(id), year: ix.year, title: tk(`${id}.title`, ix.title.split("·")[1].trim()), blurb: tk(`${id}.blurb`, ix.blurb),
    pm: l === "en" ? ix.pm : tk(`${id}.pm`, ix.pm), dateText: c.date(d, m - 1, y, c.months), iso: sc.date,
    seats: seats.length, national: sc.federal.totalNational || seats.length, electors: seats.reduce((a, [, s]) => a + s.electors, 0),
    turnout: pct1(turnoutW / contestedElectors), unopposed: unopposed.length, unopposedSeats: unopposed.map((k) => sc.seats[k]),
    parties, blocList, bname, isBloc, totalVotes: votes, person, byState, stateGov: sc.stateGov,
    topBloc: bname(top.b), topSeats: top.won, topShare: pct1((top.votes / votes) * 100),
    second: second ? bname(second.b) : "", secondSeats: second?.won || 0,
    close: [...contests].sort((a, b) => a.margin - b.margin).slice(0, 5),
    big: [...contests].sort((a, b) => b.mpct - a.mpct).slice(0, 5),
  };
}

function electionPage(l, id, k) {
  const c = C[l], E = c.election, e = facts(l, id);
  const meta = c.meta.election(e);
  const tbl = (cols, rows) => `<div class="tbl-wrap"><table${cols.length > 3 ? ' class="wide"' : ""}><thead><tr>${cols.map((x) => `<th scope="col">${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  const swatch = (p) => `<i class="sw" style="background:${partyColor(p)}"></i>`;
  const partyRows = e.parties.map((x) => `<tr><th scope="row">${swatch(x.p)}${esc(pname(x.p))} <span class="muted">${esc(pfull(x.p) !== pname(x.p) ? pfull(x.p) : "")}</span></th><td>${x.bloc ? esc(e.bname(x.bloc)) : E.alone}</td><td class="n">${x.won}</td><td class="n">${x.ran}</td><td class="n">${num(x.votes)}</td><td class="n">${pct1((x.votes / e.totalVotes) * 100)}%</td></tr>`);
  const blocRows = e.blocList.map((b) => `<tr><th scope="row">${swatch(b.b)}${esc(e.bname(b.b))}</th><td class="n">${b.won}</td><td class="n">${pct1((b.votes / e.totalVotes) * 100)}%</td></tr>`);
  const stateRows = Object.entries(e.byState).sort().map(([st, w]) => `<tr><th scope="row">${esc(stateName(st))}</th><td class="n">${Object.values(w).reduce((a, b) => a + b, 0)}</td><td>${Object.entries(w).sort((a, b) => b[1] - a[1]).map(([p, n]) => `${esc(pname(p))} ${n}`).join(", ")}</td><td>${e.stateGov[st] ? esc(pname(e.stateGov[st].lead)) : "—"}</td></tr>`);
  const contestRows = (list, f) => list.map((x) => `<tr><th scope="row">${esc(x.name)} <span class="muted">${esc(x.code)} · ${esc(stateName(x.state))}</span></th><td>${esc(e.person(x.w[0]))} <span class="muted">(${esc(pname(x.w[1]))})</span></td><td>${esc(e.person(x.ru[0]))} <span class="muted">(${esc(pname(x.ru[1]))})</span></td><td class="n">${f(x)}</td></tr>`);
  const i = INDEX.findIndex((s) => s.id === id), prev = INDEX[i - 1], next = INDEX[i + 1];
  const playHref = `${href(l, "home")}?play=${id}`;
  const body = `
    <p class="lead">${esc(e.blurb)}</p>
    <p>${esc(E.summary(e))}</p>
    <p><a class="btn gold" href="${playHref}" rel="nofollow">${esc(c.ui.playThis)}: ${e.year}</a></p>
    <h2>${esc(E.facts)}</h2>
    <dl class="facts">
      <div><dt>${esc(E.f.date)}</dt><dd><time datetime="${e.iso}">${esc(e.dateText)}</time></dd></div>
      <div><dt>${esc(E.f.seats)}</dt><dd>${e.seats}${e.national > e.seats ? ` <span class="muted">(${esc(E.nationalNote(e.national))})</span>` : ""}</dd></div>
      <div><dt>${esc(E.f.electors)}</dt><dd>${num(e.electors)}</dd></div>
      <div><dt>${esc(E.f.turnout)}</dt><dd>${e.turnout}%</dd></div>
      ${e.unopposed ? `<div><dt>${esc(E.f.unopposed)}</dt><dd>${e.unopposed}</dd></div>` : ""}
      <div><dt>${esc(E.f.pm)}</dt><dd>${esc(e.pm)}</dd></div>
    </dl>
    <h2>${esc(E.blocsTitle)}</h2>
    ${tbl([E.pc.bloc, E.pc.won, E.pc.share], blocRows)}
    <h2>${esc(E.partiesTitle)}</h2>
    ${tbl([E.pc.party, E.pc.bloc, E.pc.won, E.pc.ran, E.pc.votes, E.pc.share], partyRows)}
    <h2>${esc(E.statesTitle)}</h2>
    ${tbl([E.sc.state, E.sc.seats, E.sc.result, E.sc.gov], stateRows)}
    <h2>${esc(E.closeTitle)}</h2>
    ${tbl([E.cc.seat, E.cc.winner, E.cc.runner, E.cc.margin], contestRows(e.close, (x) => esc(E.votes(num(x.margin)))))}
    <h2>${esc(E.bigTitle)}</h2>
    ${tbl([E.cc.seat, E.cc.winner, E.cc.runner, E.cc.margin], contestRows(e.big, (x) => esc(E.pts(pct1(x.mpct)))))}
    ${e.unopposed ? `<h2>${esc(E.unopposedTitle)}</h2><p>${e.unopposedSeats.map((s) => `${esc(s.name)} (${esc(pname(s.res[0][1]))})`).join(", ")}</p>` : ""}
    <section class="play-box"><h2>${esc(E.playTitle)}</h2><p>${esc(E.playText(e))}</p><p><a class="btn gold big" href="${playHref}" rel="nofollow">${esc(c.ui.playThis)}: ${e.year}</a></p></section>
    <nav class="pager">${prev ? `<a rel="prev" href="${href(l, `election:${prev.id}`)}">← ${esc(c.ui.prev)}: ${prev.year}</a>` : "<span></span>"}${next ? `<a rel="next" href="${href(l, `election:${next.id}`)}">${esc(c.ui.next)}: ${next.year} →</a>` : ""}</nav>
    <p class="source">${esc(E.source)}</p>`;
  return docPage(l, k, { title: meta.title, desc: meta.desc, h1: esc(E.h1(e)), kicker: E.kicker(e), body, trail: [[c.ui.nav.elections, "elections"], [E.crumb(e), k]], cta: false, image: A(`assets/og/${id}.jpg`) });
}

function electionsIndex(l) {
  const c = C[l], E = c.elections;
  const rows = INDEX.map((s) => {
    const e = facts(l, s.id);
    return `<tr><td>${s.year}</td><th scope="row"><a href="${href(l, `election:${s.id}`)}">${esc(c.election.crumb(e))}: ${esc(e.title)}</a></th><td class="n">${e.seats}</td><td>${esc(e.topBloc)} (${e.topSeats})</td><td>${esc(e.pm)}</td></tr>`;
  });
  const body = `${E.intro.map((p) => `<p>${esc(p)}</p>`).join("")}
    <div class="tbl-wrap"><table class="wide"><thead><tr><th scope="col">${esc(E.cols.year)}</th><th scope="col">${esc(E.cols.election)}</th><th scope="col">${esc(E.cols.seats)}</th><th scope="col">${esc(E.cols.largest)}</th><th scope="col">${esc(E.cols.pm)}</th></tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
  return docPage(l, "elections", { title: c.meta.elections.title, desc: c.meta.elections.desc, h1: esc(E.h1), body, trail: [[c.ui.nav.elections, "elections"]] });
}

// founding years, for the larger parties only (well established and uncontroversial)
const FOUNDED = { UMNO: 1946, MIC: 1946, MCA: 1949, PAS: 1951, DAP: 1965, GERAKAN: 1968, PKR: 2003, AMANAH: 2015, BERSATU: 2016, MUDA: 2020 };
function partiesPage(l) {
  const c = C[l], P = c.parties;
  const coalRows = INDEX.map((s) => {
    const sc = SC[s.id]; setNames(sc);
    const groups = {};
    for (const [p, m] of Object.entries(sc.parties)) if (m.coal && m.coal !== "ALONE" && (m.ran || 0) > 0) (groups[m.coal] ||= []).push(p);
    const txt = Object.entries(groups).map(([b, ps]) => `<b>${esc(blocName(b))}</b>: ${ps.map((p) => esc(pname(p))).join(", ")}`).join("<br>");
    return `<tr><th scope="row"><a href="${href(l, `election:${s.id}`)}">${s.year}</a></th><td>${txt || "—"}</td></tr>`;
  });
  // seats won in the Peninsula, by party and year: parties that ever won a seat
  const codes = new Set(); for (const s of INDEX) for (const [p, m] of Object.entries(SC[s.id].parties)) if (m.won && p !== "BEBAS") codes.add(p);
  const total = (p) => INDEX.reduce((a, s) => a + (SC[s.id].parties[p]?.won || 0), 0);
  const list = [...codes].sort((a, b) => total(b) - total(a));
  const nameOf = (p) => { for (const s of [...INDEX].reverse()) if (SC[s.id].parties[p]) { setNames(SC[s.id]); return [pname(p), pfull(p)]; } return [p, p]; };
  const head2 = `<tr><th scope="col">${esc(P.partyCols.party)}</th><th scope="col">${esc(P.partyCols.founded)}</th>${INDEX.map((s) => `<th scope="col" class="n">${s.year}</th>`).join("")}</tr>`;
  const prow = list.map((p) => { const [sn, fn] = nameOf(p); return `<tr><th scope="row">${`<i class="sw" style="background:${partyColor(p)}"></i>`}${esc(sn)}<br><span class="muted">${esc(fn !== sn ? fn : "")}</span></th><td class="n">${FOUNDED[p] || ""}</td>${INDEX.map((s) => { const w = SC[s.id].parties[p]?.won; return `<td class="n">${w || (SC[s.id].parties[p] ? "0" : "")}</td>`; }).join("")}</tr>`; });
  const body = `${P.intro.map((p) => `<p>${esc(p)}</p>`).join("")}
    <h2>${esc(P.coalTitle)}</h2>
    <div class="tbl-wrap"><table><thead><tr><th scope="col">${esc(P.coalCols.year)}</th><th scope="col">${esc(P.coalCols.coalitions)}</th></tr></thead><tbody>${coalRows.join("")}</tbody></table></div>
    <h2>${esc(P.partyTitle)}</h2>
    <div class="tbl-wrap"><table class="compact wide"><thead>${head2}</thead><tbody>${prow.join("")}</tbody></table></div>
    <p class="source">${esc(P.founded)} ${esc(c.election.source)}</p>`;
  return docPage(l, "parties", { title: c.meta.parties.title, desc: c.meta.parties.desc, h1: esc(P.h1), body, trail: [[c.ui.nav.parties, "parties"]] });
}

function howtoPage(l) {
  const c = C[l];
  // the game's own guide, as shown in the game, without the dialog's header and close button
  let g = helpHTML(null, 2022);
  g = g.replace(/^[\s\S]*?<div class="modal-body help">/, "").replace(/<\/div>\s*$/, "");
  g = g.replace(/<h3>/g, "<h2>").replace(/<\/h3>/g, "</h2>").replace(/\sdata-act="[^"]*"/g, "");
  const body = `<p class="lead">${esc(c.howto.intro)}</p><div class="guide">${g}</div>`;
  return docPage(l, "howto", { title: c.meta.howto.title, desc: c.meta.howto.desc, h1: esc(c.howto.h1), body, trail: [[c.ui.nav.howto, "howto"]] });
}

function faqPage(l) {
  const c = C[l], F = c.faq;
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: F.items.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: strip(a) } })) };
  const body = `<p class="lead">${esc(F.intro)}</p>${F.items.map(([q, a]) => `<h2>${esc(q)}</h2><p>${a}</p>`).join("")}`;
  return docPage(l, "faq", { title: c.meta.faq.title, desc: c.meta.faq.desc, h1: esc(F.h1), body, trail: [[c.ui.nav.faq, "faq"]], jsonld: [ld] });
}

function aboutPage(l) {
  const c = C[l], A2 = c.about;
  const body = `${A2.body.map((p) => `<p>${esc(p)}</p>`).join("")}${A2.builtBy(SITE) ? `<p>${esc(A2.builtBy(SITE))}</p>` : ""}<h2>${esc(A2.contactTitle)}</h2><p>${A2.contact(SITE)}</p>`;
  return docPage(l, "about", { title: c.meta.about.title, desc: c.meta.about.desc, h1: esc(A2.h1), body, trail: [[c.ui.nav.about, "about"]] });
}

function privacyPage(l) {
  const c = C[l], P = c.privacy;
  const body = `${P.body.map(([h, p]) => `<h2>${esc(h)}</h2><p>${esc(p)}</p>`).join("")}${SITE.webAnalytics ? `<p>${esc(P.webAnalytics)}</p>` : ""}${SITE.events ? `<p>${esc(P.events)}</p>` : ""}<p>${esc(P.contact)}</p>`;
  return docPage(l, "privacy", { title: c.meta.privacy.title, desc: c.meta.privacy.desc, h1: esc(P.h1), body, trail: [[c.ui.nav.privacy, "privacy"]], cta: false });
}

function disclaimerPage(l) {
  const c = C[l];
  return docPage(l, "disclaimer", { title: c.meta.disclaimer.title, desc: c.meta.disclaimer.desc, h1: esc(c.disclaimer.h1), body: c.disclaimer.body.map((p) => `<p>${esc(p)}</p>`).join(""), trail: [[c.ui.nav.disclaimer, "disclaimer"]], cta: false });
}

// ---------------------------------------------------------------- write everything
const pages = [];   // [key, lang, path]
function put(l, key, html) {
  const p = href(l, key);
  const f = path.join(outDir, p, "index.html");
  mkdirSync(path.dirname(f), { recursive: true });
  writeFileSync(f, html);
  pages.push([key, l, p]);
}
for (const l of LANG_IDS) {
  await setLang(l, false);
  put(l, "home", gamePage(l));
  put(l, "howto", howtoPage(l));
  put(l, "elections", electionsIndex(l));
  for (const s of INDEX) put(l, `election:${s.id}`, electionPage(l, s.id, `election:${s.id}`));
  put(l, "parties", partiesPage(l));
  put(l, "faq", faqPage(l));
  put(l, "about", aboutPage(l));
  put(l, "privacy", privacyPage(l));
  put(l, "disclaimer", disclaimerPage(l));
}

// sitemap: every page with its language alternates
const keys = [...new Set(pages.map((p) => p[0]))];
const sm = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${keys.flatMap((k) => LANG_IDS.map((l) => `<url><loc>${abs(href(l, k))}</loc><lastmod>${TODAY}</lastmod>
${LANG_IDS.map((x) => `  <xhtml:link rel="alternate" hreflang="${C[x].htmlLang}" href="${abs(href(x, k))}"/>`).join("\n")}
  <xhtml:link rel="alternate" hreflang="x-default" href="${abs(k === "home" ? "/" : href("en", k))}"/>
</url>`)).join("\n")}
</urlset>
`;
writeFileSync(path.join(outDir, "sitemap.xml"), sm);

// share-data.json: what worker/miss.js needs to write a shared result's page (/xx/share/?e=&p=&s=&g=) from
// checked values only: each election's seats, parties and names, and the sentences, in every language
const share = { css: A("css/pages.css"), elections: {}, lang: {} };
for (const l of LANG_IDS) {
  await setLang(l, false);
  const c = C[l];
  share.lang[l] = {
    led: t("I led {party} to {n} of {total} seats in Tiga Negara, starting from {election}. Can you beat that?"),
    ledGov: t("I led {party} to {n} of {total} seats and formed the government in Tiga Negara, starting from {election}. Can you beat that?"),
    ge: t("GE{n} ({year})"), first: t("the 1955 election"), play: c.ui.playThis, playFree: c.ui.playFree, tagline: c.ui.tagline, home: href(l, "home"),
    desc: c.meta.home.desc, footNote: c.ui.footNote,
  };
  for (const s of INDEX) {
    const sc = SC[s.id]; setNames(sc);
    const E = (share.elections[s.id] ||= { year: s.year, n: geNum(s.id), seats: Object.keys(sc.seats).length, og: A(`assets/og/${s.id}.jpg`), page: {}, parties: {} });
    E.page[l] = href(l, `election:${s.id}`);
    for (const p of Object.keys(sc.parties)) if (p !== "BEBAS") (E.parties[p] ||= {})[l] = pname(p);
  }
}
writeFileSync(path.join(outDir, "share-data.json"), JSON.stringify(share));

await setLang("en", false);
// llms.txt: a short, factual summary for AI assistants (https://llmstxt.org)
const en = C.en;
if (!en) { console.log(`${pages.length} pages`); process.exit(0); }
const llms = `# Tiga Negara: Semenanjung

> A free, browser-based grand-strategy game in the style of Romance of the Three Kingdoms, played on the real parliamentary constituencies of Peninsular Malaysia. Players pick one of sixteen elections (1955 to GE15 in 2022), take charge of a real party with its real candidates, and try to form the federal government. Available in Bahasa Melayu, English, Chinese and Tamil. It is fiction built on historical data, and is not affiliated with any party or government body.

- Each game opens with the real result of the chosen election: seat holders, boundaries and electorate. Everything after the first month is simulated.
- Only Peninsular Malaysia's seats are on the map (165 since 2004); Sabah and Sarawak are not included.
- Data: Malaysian Election Corpus (electiondata.my), TindakMalaysia (electoral roll composition), Department of Statistics Malaysia (household income).
- Free to play, no account, no advertising; works on phones and offline once loaded.

## Play
- [Play in English](${abs("/en/")})
- [Main dalam Bahasa Melayu](${abs("/ms/")})
- [中文版](${abs("/zh/")})
- [தமிழ்](${abs("/ta/")})

## Guides
- [How to play](${abs(href("en", "howto"))}): rules, turns, campaigns and coalitions
- [FAQ](${abs(href("en", "faq"))})
- [Parties and coalitions, 1955–2022](${abs(href("en", "parties"))})
- [About and data sources](${abs(href("en", "about"))})
- [Disclaimer](${abs(href("en", "disclaimer"))})

## Election results (Peninsular Malaysia)
${INDEX.map((s) => { const e = facts("en", s.id); return `- [${en.election.crumb(e)}: ${e.title}](${abs(href("en", `election:${s.id}`))}): ${e.topBloc} won ${e.topSeats} of ${e.seats} Peninsular seats`; }).join("\n")}
`;
writeFileSync(path.join(outDir, "llms.txt"), llms);
console.log(`${pages.length} pages, sitemap.xml, llms.txt`);
