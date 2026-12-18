# Used by deploy_worker.sh. Fills in sw.js with the site's version and the list of files to keep
# for offline play, so that every publish is a new service worker that stores one consistent copy.
#   python3 scripts/stamp_sw.py <site-dir>
import hashlib, json, os, sys
site = sys.argv[1]
files = []
for root, _, names in os.walk(site):
    for n in names:
        rel = os.path.relpath(os.path.join(root, n), site).replace(os.sep, "/")
        # the share image is for link previews and the rest for crawlers and browser tabs, not for playing
        if rel not in ("sw.js", "assets/og.jpg", "robots.txt", "sitemap.xml", "favicon.ico"): files.append(rel)
files.sort()
sums = {f: hashlib.sha1(open(os.path.join(site, f), "rb").read()).hexdigest() for f in files}
sw = os.path.join(site, "sw.js")
src = open(sw, encoding="utf-8").read()
assert '"__TN_VERSION__"' in src and "/*__TN_FILES__*/{}" in src, "sw.js placeholders missing"
# the version covers the files and the service worker's own code, so a change to either is a new copy
h = hashlib.sha1(src.encode())
for f in files: h.update(f.encode()); h.update(sums[f].encode())
version = h.hexdigest()[:12]
src = src.replace('"__TN_VERSION__"', json.dumps(version)).replace("/*__TN_FILES__*/{}", json.dumps(sums, separators=(",", ":")))
open(sw, "w", encoding="utf-8").write(src)
print(f"sw.js {version}: {len(files)} files, {sum(os.path.getsize(os.path.join(site, f)) for f in files) // 1024} KB")
