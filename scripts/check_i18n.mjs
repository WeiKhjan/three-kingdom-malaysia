// Lists every translatable string in the game and checks each language file against the list.
//   node scripts/check_i18n.mjs            report missing / stale keys and placeholder mismatches
//   node scripts/check_i18n.mjs --keys     print the key list as JSON
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(path.join(root, f), "utf8");
const keys = new Map();       // key -> { src: English text, note }
const add = (k, src = k, note = "") => { if (k && !keys.has(k)) keys.set(k, { src, note }); };

// 1. text passed to the translation functions in the source
const lit = String.raw`("(?:[^"\\]|\\.)*"|` + "`(?:[^`\\\\$]|\\\\.)*`)";
const call = new RegExp(String.raw`\b(?:t|T|tn|TN|M|N)\(\s*(?:[\w.$|()\s]+,\s*)?` + lit + String.raw`(?:\s*,\s*` + lit + ")?", "g");
const unq = (s) => (s[0] === '"' ? JSON.parse(s) : s.slice(1, -1).replace(/\\`/g, "`"));
for (const f of ["js/app.js", "js/ui/help.js", "js/ui/tour.js", "js/game/engine.js", "js/game/history.js", "js/game/issues.js"]) {
  const src = read(f);
  for (const m of src.matchAll(call)) { add(unq(m[1]), undefined, f); if (m[2] && /\b(?:tn|TN)\($/.test(m[0].slice(0, m[0].indexOf("(") + 1))) add(unq(m[2]), undefined, f); }
  // conditional keys: M(cond ? "a" : "b", ...)
  for (const m of src.matchAll(/\b(?:M|T|t)\([^"`]*?\?\s*("(?:[^"\\]|\\.)*")\s*:\s*("(?:[^"\\]|\\.)*")/g)) { add(unq(m[1]), undefined, f); add(unq(m[2]), undefined, f); }
}

// 2. rule tables
const R = await import(pathToFileURL(path.join(root, "js/game/rules.js")));
for (const c of R.COMMUNITIES) add(c.name, undefined, "community");
for (const v of Object.values(R.CLS_NAME)) add(v, undefined, "seat type");
for (const v of Object.values(R.TAG_INFO)) { add(v.name, undefined, "seat tag"); add(v.note, undefined, "seat tag note"); }
for (const v of R.DEV_EN) add(v, undefined, "development track");
for (const v of R.DEV_TEXT) add(v, undefined, "development track");
for (const o of Object.values(R.DIVISION_ORDERS)) { add(o.en, undefined, `division order (Malay name: ${o.name})`); add(o.text, undefined, `division order description: ${o.name}`); }
for (const m of Object.values(R.MANIFESTOS)) { add(m.en, undefined, `manifesto (Malay name: ${m.name})`); add(m.text, undefined, `manifesto description: ${m.name}`); }
for (const [id, u] of Object.entries(R.UNITS)) { add(u.en, undefined, `unit name (Malay name: ${u.name})`); add(u.text, undefined, `unit description: ${u.name}`); }

// 3. scenario data: titles, notes, names
const index = JSON.parse(read("data/index.json"));
const partyNames = new Map(), coalitions = new Map(), states = new Set();
for (const s of index.scenarios) {
  add(`${s.id}.title`, s.title.split("·")[1]?.trim() || s.title, `title of the ${s.year} election scenario`);
  add(`${s.id}.blurb`, s.blurb, `summary of the ${s.year} election`);
  const sc = JSON.parse(read(`data/scenarios/${s.id}.json`));
  add(`${s.id}.pm`, sc.federal.pm, "prime minister after this election (a name; keep or use the usual local form)");
  add(sc.demoSource, undefined, "data source note");
  for (const [p, m] of Object.entries(sc.parties)) { partyNames.set(p, m); if (m.leader) add(m.leader[1], undefined, "party leader's title"); }
  for (const [c, m] of Object.entries(sc.coalitions)) coalitions.set(c, m);
  for (const st of Object.keys(sc.stateGov)) states.add(st);
}
const L = await import(pathToFileURL(path.join(root, "js/logos.js")));
for (const [p, m] of partyNames) { add(`p.${p}`, L.PARTY_STYLE[p]?.name || p, `short party name (${m.en} / ${m.bm})`); add(`pf.${p}`, m.en, `full party name (Malay: ${m.bm})`); }
for (const [c, m] of coalitions) add(`co.${c}`, m.en, `coalition name (Malay: ${m.bm})`);
for (const st of [...states].sort()) add(`st.${st}`, st, "state or federal territory");

if (process.argv.includes("--keys")) { console.log(JSON.stringify([...keys].map(([k, v]) => ({ k, ...v })), null, 1)); process.exit(0); }

// optional keys fall back to the English/Malay name when a language has no better form
const optional = (k, lang) => /^(p|pf|co|st)\./.test(k) || (lang === "ms" && /^pf\./.test(k));
const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
const tags = (s) => [...s.matchAll(/<\/?(\w+)/g)].map((m) => m[1]).sort().join(",");
let bad = 0;
console.log(`${keys.size} strings`);
for (const lang of ["ms", "zh", "ta"]) {
  const f = path.join(root, `js/i18n/${lang}.js`);
  if (!existsSync(f)) { console.log(`${lang}: no file`); bad++; continue; }
  const d = (await import(pathToFileURL(f))).default;
  const missing = [...keys.keys()].filter((k) => !(k in d) && !optional(k, lang));
  const stale = Object.keys(d).filter((k) => !keys.has(k));
  const broken = Object.keys(d).filter((k) => keys.has(k) && (holes(d[k]) !== holes(keys.get(k).src) || tags(d[k]) !== tags(keys.get(k).src)));
  console.log(`${lang}: ${Object.keys(d).length} entries, ${missing.length} missing, ${stale.length} stale, ${broken.length} with different placeholders or tags`);
  for (const k of missing.slice(0, 40)) console.log(`   missing: ${k}`);
  for (const k of stale.slice(0, 40)) console.log(`   stale:   ${k}`);
  for (const k of broken.slice(0, 40)) console.log(`   differs: ${k}\n            ${d[k]}`);
  bad += missing.length + broken.length;
}
process.exit(bad ? 1 : 0);
