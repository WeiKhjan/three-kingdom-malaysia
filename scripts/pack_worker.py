# Used by deploy_worker.sh. Packs the static site into one Cloudflare Worker: every file becomes a text module.
import os, json, hashlib, sys
site, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
MIME = {"html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8", "json": "application/json; charset=utf-8",
        "webmanifest": "application/manifest+json; charset=utf-8", "svg": "image/svg+xml", "png": "image/png", "jpg": "image/jpeg", "mp3": "audio/mpeg", "txt": "text/plain; charset=utf-8", "xml": "application/xml; charset=utf-8", "ico": "image/x-icon"}
BINARY = {"png", "jpg", "mp3", "ico"}  # uploaded as data modules (an ArrayBuffer); everything else is a text module
files, imports, table = [], [], []
for root, _, names in os.walk(site):
    for n in sorted(names):
        full = os.path.join(root, n); rel = "/" + os.path.relpath(full, site).replace(os.sep, "/")
        data = open(full, "rb").read()
        mod = f"f{len(files)}." + ("bin" if n.rsplit(".", 1)[1] in BINARY else "txt")
        files.append((mod, full))
        imports.append(f'import m{len(files)-1} from "./{mod}";')
        etag = '"' + hashlib.sha1(data).hexdigest()[:16] + '"'
        table.append(f'  {json.dumps(rel)}: [m{len(files)-1}, {json.dumps(MIME[n.rsplit(".",1)[1]])}, {json.dumps(etag)}],')
worker = "\n".join(imports) + "\nconst FILES = {\n" + "\n".join(table) + "\n};\n" + r'''
export default {
  async fetch(request) {
    const url = new URL(request.url);
    // misses are logged (Workers Logs) so that missing files and old links can be found and fixed
    const miss = (status) => console.log(JSON.stringify({ miss: status, method: request.method, path: url.pathname, query: url.search.slice(0, 120),
      ua: (request.headers.get("User-Agent") || "").slice(0, 160), ref: request.headers.get("Referer") || "", country: request.cf?.country || "" }));
    if (request.method !== "GET" && request.method !== "HEAD") { miss(405); return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } }); }
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { path = url.pathname; }
    if (path.endsWith("/")) path += "index.html";
    const f = FILES[path];
    if (!f) { miss(404); return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } }); }
    const [body, type, etag] = f;
    const headers = {
      "Content-Type": type, ETag: etag,
      "Cache-Control": path === "/index.html" || path === "/sw.js" ? "no-cache" : "public, max-age=300, must-revalidate",
      "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin",
    };
    if (request.headers.get("If-None-Match") === etag) return new Response(null, { status: 304, headers });
    return new Response(request.method === "HEAD" ? null : body, { headers });
  },
};
'''
open(os.path.join(out, "worker.js"), "w").write(worker)
for mod, full in files:
    if mod.endswith(".bin"): open(os.path.join(out, mod), "wb").write(open(full, "rb").read())
    else: open(os.path.join(out, mod), "w", encoding="utf-8").write(open(full, encoding="utf-8").read())
print(len(files), "files")
