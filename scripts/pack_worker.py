# Used by deploy_worker.sh. Packs the built site (scripts/build_site.mjs) into one Cloudflare Worker: every file
# becomes a module, served with the caching rules of the site's _headers file. Requests no file answers go to
# route() in worker/miss.js ("/" to a language, old addresses), else 404.html with a 404 status.
#   python3 scripts/pack_worker.py <site-dir> <out-dir> <worker/miss.js>
import os, json, hashlib, sys, re, shutil
site, out, miss = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
MIME = {"html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8", "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "mp3": "audio/mpeg",
        "ico": "image/x-icon", "txt": "text/plain; charset=utf-8", "xml": "application/xml; charset=utf-8"}
BINARY = {"png", "jpg", "mp3", "ico"}  # uploaded as data modules (an ArrayBuffer); everything else is a text module

# _headers: "/path/*" blocks with Cache-Control lines; the first matching rule with a Cache-Control wins
rules, cur = [], None
for line in open(os.path.join(site, "_headers"), encoding="utf-8"):
    if not line.strip(): continue
    if not line[0].isspace(): cur = [line.strip(), None]; rules.append(cur)
    elif line.strip().lower().startswith("cache-control:"): cur[1] = line.split(":", 1)[1].strip()
def cache_control(path):
    for pat, cc in rules:
        if cc and re.fullmatch(re.escape(pat).replace(r"\*", ".*"), path): return cc
    return "public, max-age=300, must-revalidate"

files, imports, table = [], [], []
for root, _, names in os.walk(site):
    for n in sorted(names):
        full = os.path.join(root, n); rel = "/" + os.path.relpath(full, site).replace(os.sep, "/")
        if rel == "/_headers": continue
        ext = n.rsplit(".", 1)[1]
        data = open(full, "rb").read()
        mod = f"f{len(files)}." + ("bin" if ext in BINARY else "txt")
        files.append((mod, full))
        imports.append(f'import m{len(files)-1} from "./{mod}";')
        etag = '"' + hashlib.sha1(data).hexdigest()[:16] + '"'
        table.append(f'  {json.dumps(rel)}: [m{len(files)-1}, {json.dumps(MIME[ext])}, {json.dumps(etag)}, {json.dumps(cache_control(rel))}],')
worker = 'import { route, logMiss } from "./miss.js";\n' + "\n".join(imports) + "\nconst FILES = {\n" + "\n".join(table) + "\n};\n" + r'''
const SECURITY = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" };
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const asset = async (p) => (FILES[p] ? new Response(FILES[p][0], { headers: { "Content-Type": FILES[p][1] } }) : null);
    if (request.method !== "GET" && request.method !== "HEAD") {
      const r = await route(request, env, asset);
      if (r) return r;
      logMiss(request, 405); return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { path = url.pathname; }
    // /en/ is en/index.html; /en/index.html itself redirects to /en/ so each page has one address
    if (path.endsWith("/index.html") && path !== "/index.html" && FILES[path]) return new Response(null, { status: 301, headers: { Location: path.slice(0, -10) + url.search } });
    if (path.endsWith("/")) path += "index.html";
    let f = FILES[path];
    if (!f && FILES[path + "/index.html"]) return new Response(null, { status: 301, headers: { Location: url.pathname + "/" + url.search } });
    if (!f) {
      const r = await route(request, env, asset);
      if (r) return r;
      logMiss(request, 404);
      const nf = FILES["/404.html"];
      return new Response(request.method === "HEAD" ? null : nf[0], { status: 404, headers: { "Content-Type": nf[1], "Cache-Control": "no-cache", ...SECURITY } });
    }
    const [body, type, etag, cc] = f;
    const headers = { "Content-Type": type, ETag: etag, "Cache-Control": cc, ...SECURITY };
    if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
    return new Response(request.method === "HEAD" ? null : body, { headers });
  },
};
'''
open(os.path.join(out, "worker.js"), "w").write(worker)
shutil.copyfile(miss, os.path.join(out, "miss.js"))
for mod, full in files:
    if mod.endswith(".bin"): open(os.path.join(out, mod), "wb").write(open(full, "rb").read())
    else: open(os.path.join(out, mod), "w", encoding="utf-8").write(open(full, encoding="utf-8").read())
print(len(files), "files")
