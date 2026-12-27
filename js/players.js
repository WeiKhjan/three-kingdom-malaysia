// Counts players for weikhjan.aitomate.it.com/play/: a message once an election has been on screen for ten seconds, then
// every two minutes while it is. It carries a random number that this browser makes afresh every day (Malaysian
// time), so it says how many play, never who. The Privacy page describes it. Never sent from a local copy.
const TO = "https://kampung-malaysia.aitomate.it.com/api/play", KEY = "tiga-negara-day";
let kept = "", seen = 0, last = 0;
function id() {
  let v = kept;
  try { v = localStorage.getItem(KEY) || kept; } catch { /* no storage */ }
  const day = new Date(Date.now() + 288e5).toISOString().slice(0, 10);
  if (v.slice(0, 10) !== day) {
    v = kept = day + [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem(KEY, v); } catch { /* no storage */ }
  }
  return v.slice(10);
}
export function countPlayers(playing, host = location.hostname) {
  if (host !== "tiganegara.aitomate.it.com") return;
  setInterval(() => {
    if (document.hidden || !playing()) return;
    seen += 5;
    if (seen < 10 || Date.now() - last < 12e4) return;
    last = Date.now();
    fetch(TO, { method: "POST", body: JSON.stringify({ id: id(), game: "tiganegara" }), keepalive: true }).catch(() => {});
  }, 5000);
}
