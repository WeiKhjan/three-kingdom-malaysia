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

// what to do with a request no file answered: a Response, or null to fall through to a 404
export function route(request) {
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
    if (request.method !== "GET" && request.method !== "HEAD") {
      logMiss(request, 405);
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    const r = route(request);
    if (r) return r;
    logMiss(request, 404);
    const page = await env.ASSETS.fetch(new Request(new URL("/404.html", request.url), { method: "GET" }));
    return new Response(request.method === "HEAD" ? null : page.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" } });
  },
};
