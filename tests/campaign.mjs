// Plays a game through to its first campaign period with the player's three campaign weeks, and checks
// nomination day, the weekly polls, the campaign-only actions and the election that ends it.
import fs from "node:fs";
import { Game } from "../js/game/engine.js";
const root = new URL("..", import.meta.url).pathname;
let bad = 0;
const fail = (m) => { bad++; console.log("BAD", m); };
for (const [id, player] of [["GE-14", "PKR"], ["GE-04", "UMNO"], ["GE-12", "PAS"], ["GE-15", "DAP"]]) {
  const sc = JSON.parse(fs.readFileSync(`${root}data/scenarios/${id}.json`));
  const map = JSON.parse(fs.readFileSync(`${root}data/maps/${sc.delim}.json`));
  const g = new Game(sc, map, null, { player, seed: 7, rules: "real" });
  g.beginMonth(true);
  let nom = null, guard = 0;
  while (!nom && guard++ < 80) { const r = g.endTurn(); nom = r.nomination; if (r.election) console.log(`  ${id} election before campaign?`, r.election.type); }
  if (!nom) { fail(`${id}: no campaign started`); continue; }
  const s = g.s, camp = s.camp;
  console.log(`${id} ${player}: ${nom.type} nomination at turn ${s.turn}, poll turn ${nom.poll}; kinds ${JSON.stringify(nom.kinds)}; pacts ${nom.pacts}`);
  if (nom.poll !== s.turn + 1) fail("polling day is not next month");
  const sum = Object.values(nom.kinds).reduce((a, b) => a + b, 0);
  if (sum !== nom.seats) fail("kinds do not add up");
  for (const [c, l] of Object.entries(camp.contests)) if (!l.length) fail(`no candidate in ${c}`);
  // player: drop a weak MP, rally, campaign actions
  const weak = g.weakIncumbents(player);
  if (weak.length) { const r = g.dropCandidate(player, weak[0].c); console.log("  drop:", r.ok, r.rebel, JSON.stringify(r.msg.k).slice(0, 70)); if (g.dropCandidate(player, weak[0].c).ok) fail("dropped twice"); }
  const mine = Object.keys(camp.contests).filter((c) => camp.contests[c].includes(player));
  const r1 = g.rally(player, mine[0]); console.log("  rally:", r1.ok, r1.ok ? r1.crowd : r1.msg.k);
  if (g.rally(player, mine[1] || mine[0]).ok) fail("two rallies in one week");
  if (g.buses(player).ok) fail("buses before the final week");
  const ap0 = s.parties[player].ap;
  for (let w = 1; w < 3; w++) {
    const r = g.endWeek();
    if (!r || r.week !== w + 1) fail(`week ${w} did not advance`);
    if (s.parties[player].ap < ap0 - 2) fail("action points not refreshed");
    console.log(`  week ${r.week}: poll ${JSON.stringify(Object.entries(r.poll.seats).sort((a, b) => b[1] - a[1]).slice(0, 4))}; events ${r.events.length}; rival actions ${r.battles.length}`);
  }
  if (g.endWeek()) fail("a fourth week");
  const rb = g.buses(player); console.log("  buses:", rb.ok, rb.ok ? rb.seats.length : rb.msg.k);
  const res = g.endTurn();
  if (!res.election) fail("no election at the end of the campaign");
  if (s.camp) fail("campaign not cleared");
  if (res.election?.type === "national") {
    const un = Object.keys(camp.unopposed).filter((c) => res.election.results.find((x) => x.c === c)?.party !== camp.unopposed[c]);
    if (un.length) fail("an unopposed seat went to someone else");
    console.log(`  result: ${res.election.gov.lead} with ${res.election.gov.seats}; ${res.election.changes.length} changes`);
  }
}
console.log(bad ? `${bad} BAD` : "campaign: all good");
process.exit(bad ? 1 : 0);
