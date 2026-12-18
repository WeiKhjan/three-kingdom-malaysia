// Offline play. On the first visit this service worker stores the whole game (about 6 MB, music included) in the
// browser, so it opens and plays without a connection afterwards. scripts/stamp_sw.py fills in the
// version and the file list when the site is published; unstamped (local development) it stays out
// of the way and every request goes to the network.
const VERSION = "__TN_VERSION__";
const FILES = /*__TN_FILES__*/[];
const STAMPED = !VERSION.startsWith("__");
const CACHE = `tiga-negara-${VERSION}`;

self.addEventListener("install", (e) => {
  if (!STAMPED) { self.skipWaiting(); return; }
  // every file checked with the server (ETag), so the stored set is one consistent version; a file the
  // browser already holds comes back as a 304 instead of downloading again ("reload" re-downloaded all 7 MB
  // on every update, and twice over on a first visit)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "no-cache" })))));
});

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
