// Builds the published site into <dist> from a source tree (scripts/build_site.sh exports the committed one).
//   node scripts/build_site.mjs <dist>
// Every script, stylesheet, data file and the music get a content hash in their name (app.3f9c0a1b.js), so they
// can be cached for a year and never revalidated: a changed file is a new name. A module's hash covers the
// modules it imports, so a change anywhere renames everything that leads to it. js/assets.js receives the map
// from each data file's plain name to its hashed one. The HTML pages are the only files that keep a fixed
// address and are always revalidated. Also writes sw.js (stamped), _headers, the IndexNow key and a 404 page.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, existsSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import SITE from "../pages/site.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.resolve(process.argv[2] || path.join(root, "dist"));
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });

const walk = (d) => readdirSync(path.join(root, d)).flatMap((n) => { const r = `${d}/${n}`; return statSync(path.join(root, r)).isDirectory() ? walk(r) : [r]; });
const hash = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 10);
const hashed = (rel, h) => rel.replace(/(\.[^./]+)$/, `.${h}$1`);
const put = (rel, data) => { const f = path.join(dist, rel); mkdirSync(path.dirname(f), { recursive: true }); writeFileSync(f, data); };
const MAP = {};      // plain path (no leading slash) -> served path

// 1. data, music, logos and stylesheets: hashed by their own content
const plainAssets = [...walk("data"), ...walk("assets/music"), ...walk("assets/logos"), ...walk("assets/og"), ...walk("css")];
for (const rel of plainAssets) {
  const buf = readFileSync(path.join(root, rel));
  const out = hashed(rel, hash(buf));
  put(out, buf); MAP[rel] = `/${out}`;
}
// icons: hashed for the pages, and under their own names too for installed copies of the app and old links
for (const rel of walk("assets/icons")) {
  const buf = readFileSync(path.join(root, rel));
  const out = hashed(rel, hash(buf));
  put(out, buf); put(rel, buf); MAP[rel] = `/${out}`;
}
put("assets/og.jpg", readFileSync(path.join(root, "assets/og.jpg")));   // link previews need a fixed address

// 2. scripts: the import graph, hashed bottom-up through each module's whole closure
const JS = walk("js").filter((f) => f.endsWith(".js"));
const src = Object.fromEntries(JS.map((f) => [f, readFileSync(path.join(root, f), "utf8")]));
src["js/assets.js"] = src["js/assets.js"].replace("/*__TN_ASSETS__*/{}", JSON.stringify(Object.fromEntries(Object.entries(MAP).filter(([k]) => !k.startsWith("css/") && !k.startsWith("assets/icons/")))));
if (!src["js/assets.js"].includes('"data/index.json"')) throw new Error("js/assets.js: asset map placeholder not found");
const SPEC = /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])(\.{1,2}\/[^"']+)\2/g;
const deps = {};
for (const f of JS) {
  if (/\bimport\s*\(\s*`/.test(src[f])) throw new Error(`${f}: an import() with a template string cannot be given hashed names`);
  deps[f] = [...src[f].matchAll(SPEC)].map((m) => path.posix.join(path.posix.dirname(f), m[3]));
  for (const d of deps[f]) if (!src[d]) throw new Error(`${f} imports ${d}, which does not exist`);
}
const closure = (f, seen = new Set()) => { if (seen.has(f)) return seen; seen.add(f); for (const d of deps[f]) closure(d, seen); return seen; };
const jsName = {};
for (const f of JS) jsName[f] = hashed(f, hash([...closure(f)].sort().map((x) => `${x}\n${src[x]}`).join("\n")));
for (const f of JS) {
  const out = src[f].replace(SPEC, (m, pre, q, spec) => {
    const target = path.posix.join(path.posix.dirname(f), spec);
    let rel = path.posix.relative(path.posix.dirname(f), jsName[target]);
    if (!rel.startsWith(".")) rel = `./${rel}`;
    return `${pre}${q}${rel}${q}`;
  });
  put(jsName[f], out); MAP[f] = `/${jsName[f]}`;
}

// 3. the pages, sitemap and llms.txt, pointing at the hashed names
const mapFile = path.join(dist, ".asset-map.json");
writeFileSync(mapFile, JSON.stringify(MAP));
execFileSync(process.execPath, [path.join(root, "scripts/build_pages.mjs"), dist, mapFile], { stdio: "inherit" });
rmSync(mapFile);

// 4. files at the root
for (const f of ["manifest.webmanifest", "favicon.ico", "robots.txt"]) copyFileSync(path.join(root, f), path.join(dist, f));
if (SITE.indexNowKey) put(`${SITE.indexNowKey}.txt`, SITE.indexNowKey);
put("404.html", notFoundPage());

// 5. the service worker: which files it keeps ready for offline play, and which exist in this version
const all = [];
const scan = (d) => { for (const n of readdirSync(path.join(dist, d))) { const r = d ? `${d}/${n}` : n; statSync(path.join(dist, r)).isDirectory() ? scan(r) : all.push(`/${r}`); } };
scan("");
const latest = JSON.parse(readFileSync(path.join(root, "data/index.json"), "utf8")).scenarios.at(-1);
const latestSc = JSON.parse(readFileSync(path.join(root, `data/scenarios/${latest.id}.json`), "utf8"));
// the game itself and what its title screen needs; other elections, the other languages' text, biographies and
// the music are stored the first time they are used
const lazy = (p) => /^\/assets\/og\//.test(p) || /^\/js\/i18n\//.test(p) || /^\/data\/(scenarios|maps)\//.test(p) || /^\/data\/(bios|careers)/.test(p) || /^\/assets\/music\//.test(p);
const precache = [
  ...Object.entries(MAP).filter(([k, v]) => !lazy(v) && !k.startsWith("assets/icons/") && k !== "css/pages.css").map(([, v]) => v),
  MAP[`data/scenarios/${latest.id}.json`], MAP[`data/maps/${latestSc.delim}.json`], MAP["assets/icons/icon-192.png"],
].sort();
const immutable = all.filter((p) => /\.[0-9a-f]{10}\.[a-z0-9]+$/.test(p)).sort();
const sw = readFileSync(path.join(root, "sw.js"), "utf8");
if (!sw.includes('"__TN_VERSION__"') || !sw.includes("/*__TN_PRECACHE__*/[]") || !sw.includes("/*__TN_FILES__*/[]")) throw new Error("sw.js placeholders missing");
const version = hash(immutable.join("\n") + all.filter((p) => p.endsWith(".html")).map((p) => readFileSync(path.join(dist, p))).join(""));
put("sw.js", sw.replace('"__TN_VERSION__"', JSON.stringify(version)).replace("/*__TN_PRECACHE__*/[]", JSON.stringify(precache)).replace("/*__TN_FILES__*/[]", JSON.stringify(immutable)));

// 6. caching rules (Workers Static Assets reads _headers; scripts/pack_worker.py applies the same rules)
put("_headers", `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
/js/*
  Cache-Control: public, max-age=31536000, immutable
/css/*
  Cache-Control: public, max-age=31536000, immutable
/data/*
  Cache-Control: public, max-age=31536000, immutable
/assets/music/*
  Cache-Control: public, max-age=31536000, immutable
/assets/logos/*
  Cache-Control: public, max-age=31536000, immutable
/assets/og/*
  Cache-Control: public, max-age=31536000, immutable
/share-data.json
  Cache-Control: public, max-age=3600
/assets/icons/*
  Cache-Control: public, max-age=604800
/assets/og.jpg
  Cache-Control: public, max-age=86400
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: public, max-age=3600
/favicon.ico
  Cache-Control: public, max-age=604800
/robots.txt
  Cache-Control: public, max-age=3600
/sitemap.xml
  Cache-Control: public, max-age=3600
/llms.txt
  Cache-Control: public, max-age=3600
/ms/*
  Cache-Control: no-cache
/en/*
  Cache-Control: no-cache
/zh/*
  Cache-Control: no-cache
/ta/*
  Cache-Control: no-cache
/404.html
  Cache-Control: no-cache
`);
const kb = all.reduce((a, p) => a + statSync(path.join(dist, p)).size, 0) >> 10;
console.log(`dist: ${all.length} files, ${kb} KB; sw.js ${version}: ${precache.length} kept ready, ${immutable.length} hashed`);

function notFoundPage() {
  return `<!doctype html>
<html lang="ms">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>404 – Tiga Negara</title><link rel="icon" href="/favicon.ico"><link rel="stylesheet" href="${MAP["css/pages.css"]}"></head>
<body><main><h1>404</h1>
<p lang="ms">Halaman ini tidak wujud. <a href="/ms/">Main Tiga Negara</a></p>
<p lang="en">This page does not exist. <a href="/en/">Play Tiga Negara</a></p>
<p lang="zh-Hans">此页面不存在。<a href="/zh/">开始游戏</a></p>
<p lang="ta">இந்தப் பக்கம் இல்லை. <a href="/ta/">Tiga Negara விளையாடு</a></p>
</main></body>
</html>
`;
}
