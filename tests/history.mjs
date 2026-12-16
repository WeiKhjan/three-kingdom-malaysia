// History mode: plays every scenario with all parties run by the computer and prints the real events that fire.
//   node tests/history.mjs [scenario] [months]
import fs from "node:fs";
import { Game } from "../js/game/engine.js";
import { EVENTS } from "../js/game/history.js";
import { ISSUES } from "../js/game/issues.js";
const root = new URL("..", import.meta.url).pathname;
const ids = process.argv[2] ? [process.argv[2]] : JSON.parse(fs.readFileSync(root + "data/index.json")).scenarios.map((s) => s.id);
const months = Number(process.argv[3] || 84);
let failed = false;
const seen = new Set(), asked = new Set();
for (const id of ids) {
  const sc = JSON.parse(fs.readFileSync(`${root}data/scenarios/${id}.json`));
  const map = JSON.parse(fs.readFileSync(`${root}data/maps/${sc.delim}.json`));
  const player = process.env.PLAYER || Object.entries(sc.parties).filter(([p, m]) => m.won && p !== "BEBAS").sort((a, b) => a[1].won - b[1].won)[0][0];
  const g = new Game(sc, map, null, { player, seed: 7, rules: "real", mode: "history" });
  if (!process.env.ASK) g.s.autoHistory = true;
  const line = [];
  for (let t = 0; t < months; t++) {
    if (g.s.parties[g.s.player]) g.aiTurn(g.s.player, []);
    while (g.s.camp && g.endWeek()) if (g.s.parties[g.s.player]) g.aiTurn(g.s.player, []);
    if (g.s.issue) g.takeStance(g.bestStance(g.s.player, ISSUES.find((q) => q.id === g.s.issue.id)).id);
    if (g.s.pending && process.env.ASK) { const e = EVENTS.find((x) => x.id === g.s.pending.id), ch = g.eventChoices(e); const r = g.decide(process.env.ASK === "alt" ? ch.find((x) => !x.hist).id : ch.find((x) => x.hist).id); line.push(`${g.dateLabel()} ${r.id}[${r.choice}:${r.out}]`); seen.add(r.id); }
    const r = g.endTurn();
    for (const h of r.history || []) { if (h.pending) continue; seen.add(h.id); line.push(`${g.dateLabel()} ${h.id}${h.out !== "fired" ? "(" + h.out + ")" : ""}`); }
    if (r.stances?.id) asked.add(r.stances.id);
    for (const c of g.codes) {
      const sup = g.st(c).sup, tot = Object.values(sup).reduce((a, b) => a + b, 0);
      if (!(tot > 99 && tot < 101) || Object.values(sup).some((v) => v < -0.01 || Number.isNaN(v))) { console.log("BAD SUPPORT", id, g.dateLabel(), c, JSON.stringify(sup)); failed = true; }
      if (!g.s.parties[g.st(c).owner]) { console.log("BAD OWNER", id, c, g.st(c).owner); failed = true; }
    }
    for (const [p, b] of Object.entries(g.s.bloc)) if (!g.s.parties[p]) { console.log("BAD BLOC", id, p, b); failed = true; }
    const f = g.s.federal; if (!g.s.parties[f.lead] || f.partners.some((p) => !g.s.parties[p])) { console.log("BAD GOV", id, JSON.stringify(f)); failed = true; }
  }
  const n = g.seatCounts();
  console.log(`${id} (${sc.year}, as ${player}→${g.s.player}): ${line.join("; ") || "-"}\n     end ${g.dateLabel()}: gov ${g.s.federal.lead}+[${g.s.federal.partners}] ${JSON.stringify(n)}`);
}
if (!process.argv[2]) console.log(`events never fired: ${EVENTS.filter((e) => !seen.has(e.id)).map((e) => e.id).join(", ") || "none"}\nissues asked: ${asked.size} of ${ISSUES.length}`);
process.exit(failed ? 1 : 0);
