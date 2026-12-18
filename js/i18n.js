// Languages. English text is the key; js/i18n/<lang>.js maps each English string to its translation.
// Seat names and people's names are proper nouns and stay as they appear on the ballot.
import { PARTY_STYLE } from "./logos.js";
import { UNITS, DEV_NAMES, DEV_EN, MANIFESTOS, wingName } from "./game/rules.js";

export const LANGS = [
  { id: "ms", label: "BM", name: "Bahasa Melayu", tag: "ms" },
  { id: "en", label: "EN", name: "English", tag: "en" },
  { id: "zh", label: "中文", name: "中文", tag: "zh-Hans" },
  { id: "ta", label: "தமிழ்", name: "தமிழ்", tag: "ta" },
];
const LANG_KEY = "tiga-negara-lang";
// each language's dictionary is loaded only when chosen; written out in full so that the published build can
// give each file its content-hashed name (scripts/build_site.mjs)
const DICT = { ms: () => import("./i18n/ms.js"), zh: () => import("./i18n/zh.js"), ta: () => import("./i18n/ta.js"), en: async () => ({ default: {} }) };
const MONTHS = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  ms: ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogo", "Sep", "Okt", "Nov", "Dis"],
  ta: ["ஜன", "பிப்", "மார்", "ஏப்", "மே", "ஜூன்", "ஜூலை", "ஆக", "செப்", "அக்", "நவ", "டிச"],
};
const dicts = { en: {} };
let lang = "en";
let names = { parties: {}, coalitions: {} };      // party and coalition names of the scenario being played

export const getLang = () => lang;
// the language a page's address names: /ms/, /en/, /zh/, /ta/ and the pages under them
export function pathLang() {
  if (typeof location === "undefined") return null;
  const m = /^\/(ms|en|zh|ta)(\/|$)/.exec(location.pathname);
  return m ? m[1] : null;
}
export function preferredLang() {
  const ok = (l) => LANGS.some((x) => x.id === l);
  if (pathLang()) return pathLang();
  try {
    const q = new URLSearchParams(location.search).get("lang");
    if (ok(q)) return q;
    const saved = localStorage.getItem(LANG_KEY);
    if (ok(saved)) return saved;
  } catch { /* no storage */ }
  for (const l of (typeof navigator !== "undefined" && navigator.languages) || []) {
    const b = l.toLowerCase().split("-")[0];
    if (ok(b)) return b;
  }
  return "en";
}
export async function setLang(l, remember = true) {
  if (!LANGS.some((x) => x.id === l)) l = "en";
  if (!dicts[l]) dicts[l] = (await DICT[l]()).default;
  lang = l;
  if (typeof document !== "undefined") document.documentElement.lang = LANGS.find((x) => x.id === l).tag;
  if (remember) { try { localStorage.setItem(LANG_KEY, l); } catch { /* ignore */ } }
  if (typeof document !== "undefined") {
    // the server sends a visit to "/" on to this language (worker/miss.js reads the cookie)
    try { document.cookie = `tn_lang=${l}; path=/; max-age=31536000; samesite=lax`; } catch { /* ignore */ }
    // a language changed in the middle of a game keeps the game: the address follows without reloading
    const cur = pathLang();
    if (cur && cur !== l) history.replaceState(history.state, "", location.pathname.replace(/^\/(ms|en|zh|ta)/, `/${l}`) + location.search + location.hash);
  }
}
export function setNames(sc) { names = { parties: sc?.parties || {}, coalitions: sc?.coalitions || {} }; }

const fill = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? val(v[k]) : m)) : s);
// t("English text with {name}", { name }) -> the same sentence in the current language
export function t(src, vars) { return fill(dicts[lang][src] ?? src, vars); }
// English needs a singular; the other three languages use one form
export function tn(n, one, many, vars) { return t(lang === "en" && n === 1 ? one : many, { n, ...vars }); }
// keyed text (scenario notes, names) with an English fallback
export function tk(key, fallback, vars) { return fill(dicts[lang][key] ?? fallback, vars); }
// engine messages: { k, v } descriptors, or plain strings from older saves
export function say(m) { return m == null ? "" : typeof m === "string" ? m : t(m.k, m.v); }

function val(x) {
  if (x == null) return "—";
  if (typeof x !== "object") return String(x);
  if ("k" in x) return say(x);
  if ("p" in x) return x.p ? pname(x.p) : "—";
  if ("b" in x) return blocName(x.b);
  if ("st" in x) return stateName(x.st);
  if ("u" in x) return unitName(x.u, x.w, x.y).main;
  if ("dev" in x) return devName(x.dev).main;
  if ("pm" in x) return tk(`${x.pm}.pm`, x.f);
  if ("person" in x) return x.f;
  return String(x);
}

// short party label, e.g. UMNO / 巫统 / அம்னோ
export const pname = (code) => tk(`p.${code}`, PARTY_STYLE[code]?.name || code);
export function pfull(code) {
  const m = names.parties[code];
  if (lang === "ms") return m?.bm || m?.en || code;
  return tk(`pf.${code}`, m?.en || PARTY_STYLE[code]?.full || code);
}
export function blocName(code) {
  const c = names.coalitions[code];
  if (!c) return pfull(code);
  return lang === "ms" ? c.bm || c.en : tk(`co.${code}`, c.en);
}
export const stateName = (s) => tk(`st.${s}`, s);
// jentera keep their Malay names; other languages lead with a translation and keep the Malay name beside it.
// A party's women's and youth wings go by their real names (Wanita UMNO, DAPSY, Dewan Pemuda PAS ...).
export function unitName(type, party, year) {
  const U = UNITS[type];
  if (!U) return { main: type, sub: "" };
  const own = wingName(type, party, year) || U.name;
  if (lang === "en") return { main: own, sub: U.en };
  if (lang === "ms") return { main: own, sub: "" };
  return { main: t(U.en), sub: own };
}
export function manifestoName(id) {
  const m = MANIFESTOS[id];
  if (!m) return { main: id, sub: "" };
  if (lang === "en") return { main: m.name, sub: m.en };
  if (lang === "ms") return { main: m.name, sub: "" };
  return { main: t(m.en), sub: m.name };
}
export function devName(k) {
  if (lang === "en") return { main: DEV_NAMES[k], sub: DEV_EN[k] };
  if (lang === "ms") return { main: DEV_NAMES[k], sub: "" };
  return { main: t(DEV_EN[k]), sub: DEV_NAMES[k] };
}
export function dateLabel(month, year) {
  if (lang === "zh") return `${year}年${month + 1}月`;
  return `${(MONTHS[lang] || MONTHS.en)[month]} ${year}`;
}
