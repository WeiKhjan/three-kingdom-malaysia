// Offline play. On the first visit this service worker stores the whole game (about 6 MB, music included) in the
// browser, so it opens and plays without a connection afterwards. scripts/stamp_sw.py fills in the
// version and the file list when the site is published; unstamped (local development) it stays out
// of the way and every request goes to the network.
const VERSION = "__TN_VERSION__";
// every file of this version and the SHA-1 of its contents: { "js/app.js": "3f2a…", … }
const FILES = /*__TN_FILES__*/{};
const STAMPED = !VERSION.startsWith("__");
const CACHE = `tiga-negara-${VERSION}`;

self.addEventListener("install", (e) => {
  if (!STAMPED) { self.skipWaiting(); return; }
  e.waitUntil(store());
});

// Stores this version's files, asking the server only for what the browser does not already hold. Each
// stored copy is checked against the SHA-1 written in at publishing, so the set is one consistent version:
//   - a file unchanged since the version stored before is copied across: no request at all;
//   - otherwise the browser's own copy is used if it is this version (on a first visit the page has just
//     loaded about two dozen of them), and only then is the server asked.
// An update that changes one file now costs one download, not 61 (or 61 revalidations).
const SUM = "X-TN-SHA1";
const sha1 = async (buf) => [...new Uint8Array(await crypto.subtle.digest("SHA-1", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function store() {
  const cache = await caches.open(CACHE);
  const older = await Promise.all((await caches.keys()).filter((k) => k.startsWith("tiga-negara-") && k !== CACHE).map((k) => caches.open(k)));
  await Promise.all(Object.entries(FILES).map(async ([f, want]) => {
    const url = new URL(f, self.registration.scope).href;
    for (const c of older) { const r = await c.match(url); if (r && r.headers.get(SUM) === want) return cache.put(url, r); }
    for (const mode of ["default", "no-cache"]) {
      const r = await fetch(url, { cache: mode });
      if (!r.ok) throw new Error(`${f}: ${r.status}`);
      const buf = await r.arrayBuffer(), got = await sha1(buf);
      // a copy of another version from the browser's cache: ask the server; if the server itself has
      // moved on (a newer publish mid-install), keep its copy, as before, and let the next update settle it
      if (got !== want && mode === "default") continue;
      const headers = new Headers(r.headers); headers.set(SUM, got);
      return cache.put(url, new Response(buf, { status: r.status, statusText: r.statusText, headers }));
    }
  }));
}

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("tiga-negara-") && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// the page asks a waiting update to take over when the player chooses to reload
self.addEventListener("message", (e) => { if (e.data === "update") self.skipWaiting(); });

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (!STAMPED || req.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    // the page itself, whatever its query string (?debug=1, ?gfx=simple ...)
    const key = req.mode === "navigate" || url.pathname.endsWith("/") ? new URL("index.html", self.registration.scope).href : req;
    const hit = await cache.match(key, { ignoreSearch: req.mode === "navigate" });
    if (hit) return hit;
    try { return await fetch(req); } catch (err) {
      if (req.mode === "navigate") { const page = await cache.match(new URL("index.html", self.registration.scope).href); if (page) return page; }
      throw err;
    }
  })());
});
