// Offline play. scripts/build_site.mjs fills in the version, the files kept ready for offline play (the game and
// what its title screen needs) and every content-hashed file of this version. Unstamped (local development) it
// stays out of the way and every request goes to the network.
//  - Hashed files (name.0123456789.js) never change, so they are served from the cache and fetched only once.
//    An update copies the ones it shares with the previous version from the old cache instead of downloading
//    them again; other elections, the other languages, biographies and music are stored the first time they
//    are used.
//  - Pages are fetched from the network (they are small and say which files are current), with the stored copy
//    as the fallback when there is no connection or it is too slow.
const VERSION = "__TN_VERSION__";
const PRECACHE = /*__TN_PRECACHE__*/[];
const FILES = /*__TN_FILES__*/[];
const STAMPED = !VERSION.startsWith("__");
const CACHE = `tiga-negara-${VERSION}`;
const PAGES = "tiga-negara-pages";
const CURRENT = new Set(FILES);
const LANDINGS = ["/en/", "/ms/", "/zh/", "/ta/"];

// a file this version still uses, from any older cache: hashed names mean the same name is the same bytes
async function fromOld(url) {
  for (const k of await caches.keys()) {
    if (!k.startsWith("tiga-negara-") || k === CACHE || k === PAGES) continue;
    const hit = await (await caches.open(k)).match(url);
    if (hit) return hit;
  }
  return null;
}

self.addEventListener("install", (e) => {
  if (!STAMPED) { self.skipWaiting(); return; }
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(PRECACHE.map(async (url) => {
      if (await cache.match(url)) return;
      const old = await fromOld(url);
      await cache.put(url, old || await fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; }));
    }));
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    if (STAMPED) {
      // keep what the player stored earlier (other elections, music ...) if this version still uses it
      const cache = await caches.open(CACHE);
      for (const k of await caches.keys()) {
        if (!k.startsWith("tiga-negara-") || k === CACHE || k === PAGES) continue;
        const old = await caches.open(k);
        for (const req of await old.keys()) {
          const p = new URL(req.url).pathname;
          if (CURRENT.has(p) && !(await cache.match(p))) await cache.put(p, await old.match(req));
        }
        await caches.delete(k);
      }
      // stored pages name the files of the version they came with: bring them up to date while online
      const pages = await caches.open(PAGES);
      await Promise.all((await pages.keys()).map((r) => fetch(r.url).then((x) => (x.ok && !x.redirected ? pages.put(r, x) : pages.delete(r))).catch(() => {})));
    }
    await self.clients.claim();
  })());
});

// the page asks a waiting update to take over when the player chooses to reload
// and asks for the page it was opened on to be kept, since the first visit arrives before this worker is in charge
self.addEventListener("message", (e) => {
  if (e.data === "update") self.skipWaiting();
  else if (e.data?.keep && STAMPED) {
    const url = new URL(e.data.keep, location.origin);
    if (url.origin === location.origin && url.pathname.endsWith("/")) {
      e.waitUntil(caches.open(PAGES).then(async (pages) => { const r = await fetch(url.pathname); if (r.ok && !r.redirected) await pages.put(url.origin + url.pathname, r); }).catch(() => {}));
    }
  }
});

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (!STAMPED || req.method !== "GET" || url.origin !== location.origin) return;
  if (req.mode === "navigate") { e.respondWith(page(req, url)); return; }
  if (CURRENT.has(url.pathname)) e.respondWith(immutable(url.pathname, req));
});

async function immutable(p, req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(p);
  if (hit) return hit;
  const r = await fetch(req);
  // a music file asked for in pieces (Range) is stored whole, from a separate full request
  if (r.status === 200) await cache.put(p, r.clone()).catch(() => {});
  else if (r.status === 206) fetch(p).then((full) => full.ok && cache.put(p, full)).catch(() => {});
  return r;
}

// pages: the network first, at most 4 seconds; then the stored copy; offline, any stored copy of the game
async function page(req, url) {
  const pages = await caches.open(PAGES);
  const key = url.origin + url.pathname;
  try {
    const r = await Promise.race([fetch(req), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 4000))]);
    if (r.ok && !r.redirected && url.pathname.endsWith("/")) pages.put(key, r.clone()).catch(() => {});
    return r;
  } catch (err) {
    const hit = await pages.match(key);
    if (hit) return hit;
    for (const l of LANDINGS) { const any = await pages.match(url.origin + l); if (any) return any; }
    throw err;
  }
}
