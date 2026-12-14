// Headless simulation: every party AI-controlled. Checks the engine stays sane over many years.
import fs from "node:fs";
import { Game } from "../js/game/engine.js";
const root = new URL("..", import.meta.url).pathname;
const ids = process.argv[2] ? [process.argv[2]] : JSON.parse(fs.readFileSync(root + "data/index.json")).scenarios.map((s) => s.id);
const months = Number(process.argv[3] || 120);
let failed = false;
for (const id of ids) {
  const sc = JSON.parse(fs.readFileSync(`${root}data/scenarios/${id}.json`));
  const map = JSON.parse(fs.readFileSync(`${root}data/maps/${sc.delim}.json`));
  const player = Object.entries(sc.parties).filter(([p, m]) => m.won && p !== "BEBAS").sort((a, b) => a[1].won - b[1].won)[0][0];
  const g = new Game(sc, map, null, { player, seed: 42, rules: process.env.RULES || "real" });
  let falls = 0, reshuffles = 0, prk = 0, prkGain = 0, early = 0;
  const start = g.seatCounts();
  let flips = 0, battles = 0, camps = 0, campWeeks = 0;
  const line = [];
  for (let t = 0; t < months; t++) {
    g.aiTurn(player, []);
    // the campaign month is played a week at a time, as in the app
    while (g.s.camp && g.endWeek()) { campWeeks++; g.aiTurn(player, []); }
    const r = g.endTurn();
    if (r.nomination) camps++;
    battles += r.battles.length;
    flips += r.battles.filter((b) => b.flipped || b.pujuk).length;
    if (r.fall) { if (r.fall.reshuffle) reshuffles++; else falls++; }
    if (r.byelection) { prk++; if (r.byelection.gain) prkGain++; }
    if (r.election?.type === "national" && (t + 1) % 60 !== 0) early++;
    if (r.election?.type === "national") line.push(`${g.year()}: gov ${r.election.gov.lead}+${r.election.gov.partners.length} (${r.election.gov.seats}), ${r.election.changes.length} seats changed`);
    for (const c of g.codes) {
      const sup = g.st(c).sup; const tot = Object.values(sup).reduce((a, b) => a + b, 0);
      if (!(tot > 99 && tot < 101) || Object.values(sup).some((v) => v < -0.01 || Number.isNaN(v))) { console.log("BAD SUPPORT", id, c, sup); failed = true; }
      if (!g.s.parties[g.st(c).owner]) { console.log("BAD OWNER", id, c); failed = true; }
    }
  }
  const end = g.seatCounts();
  const funds = Object.entries(g.s.parties).filter(([p]) => end[p]).map(([p, P]) => `${p}:${Math.round(P.funds)}`).join(" ");
  console.log(`${id} start ${JSON.stringify(start)}\n   end   ${JSON.stringify(end)}\n   battles ${battles}, flips ${flips}; ${line.join(" | ")}\n   governments fallen ${falls}, rebuilt ${reshuffles}; by-elections ${prk} (${prkGain} gains); early general elections ${early}; campaigns ${camps} (${campWeeks} weeks played)\n   funds ${funds}`);
}
process.exit(failed ? 1 : 0);
