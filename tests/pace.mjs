// Pace: with 2 or 3 months per turn, elections still fall on their month and nomination day comes the month before.
import fs from "node:fs";
import { Game } from "../js/game/engine.js";
const root = new URL("..", import.meta.url).pathname;
let bad = 0;
for (const id of ["GE-14", "GE-11", "GE-15"]) for (const step of [1, 2, 3]) for (const mode of ["history", "free"]) {
  const sc = JSON.parse(fs.readFileSync(`${root}data/scenarios/${id}.json`));
  const map = JSON.parse(fs.readFileSync(`${root}data/maps/${sc.delim}.json`));
  const player = Object.entries(sc.parties).filter(([p, m]) => m.won && p !== "BEBAS").sort((a, b) => b[1].won - a[1].won)[0][0];
  const g = new Game(sc, map, null, { player, seed: 7, rules: "real", mode, step });
  g.s.autoHistory = true;
  let turns = 0, elections = [], lastNom = null;
  while (g.s.turn < 125 && turns < 200) {
    const pollNat = g.s.nextNat, pollState = g.s.nextState, before = g.s.turn;
    g.aiTurn(player, []);
    while (g.s.camp && g.endWeek()) g.aiTurn(player, []);
    const r = g.endTurn(); turns++;
    const adv = g.s.turn - before;
    if (adv < 1 || adv > step) { bad++; console.log("BAD advance", id, step, before, "->", g.s.turn); }
    if (r.election) {
      const due = r.election.type === "national" ? pollNat : pollState;
      if (g.s.turn !== due) { bad++; console.log("BAD poll month", id, step, r.election.type, g.s.turn, "due", due); }
      if (lastNom !== g.s.turn - 1) { bad++; console.log("BAD nomination", id, step, r.election.type, "nom", lastNom, "poll", g.s.turn); }
      elections.push(`${r.election.type[0]}@${g.s.turn}`);
    }
    if (r.nomination) lastNom = g.s.turn;   // after the check: a snap poll's nomination can open on another poll's day
  }
  console.log(id, "step", step, mode, "turns", turns, "elections", elections.join(" "));
}
console.log(bad ? `${bad} BAD` : "pace: all good"); process.exit(bad ? 1 : 0);
