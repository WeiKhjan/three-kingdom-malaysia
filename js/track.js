// Anonymous game events: game_start, election_selected, game_finish, share_click, return_day2. Sent only when the
// published page says analytics are on (<meta name="tn-events">, set when pages/site.mjs has events: true, whose Privacy page then
// says so), to the site's own /e address (worker/miss.js). No cookie, no identifier, no name: the event, a few
// fields of the game (election, party, seats), and the page's language.
const ON = typeof document !== "undefined" && document.querySelector('meta[name="tn-events"]')?.content === "1";
const NAMES = new Set(["game_start", "election_selected", "game_finish", "share_click", "return_day2"]);
export function track(name, props = {}) {
  if (!ON || !NAMES.has(name)) return;
  const body = JSON.stringify({ n: name, l: document.documentElement.lang, ...props });
  try { if (!navigator.sendBeacon?.("/e", new Blob([body], { type: "text/plain" }))) fetch("/e", { method: "POST", body, keepalive: true }).catch(() => {}); } catch { /* ignore */ }
}
// a player who comes back on a later day than their first visit, counted once
export function trackReturn() {
  try {
    const KEY = "tiga-negara-first", today = new Date().toISOString().slice(0, 10);
    const first = localStorage.getItem(KEY);
    if (!first) { localStorage.setItem(KEY, today); return; }
    if (first !== "returned" && today > first) { localStorage.setItem(KEY, "returned"); track("return_day2", { days: Math.round((Date.parse(today) - Date.parse(first)) / 864e5) }); }
  } catch { /* no storage */ }
}
