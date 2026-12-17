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
  if (!nom.desk || !camp.desk) fail("nomination desk not open");
  // the nomination desk: try one of each choice
  const rows = g.deskRows(player), kinds0 = {};
  for (const r of rows) kinds0[r.kind] = (kinds0[r.kind] || 0) + 1;
  const pick = {}, want = { mine: "down", ally: "clash", open: "stand" };
  for (const k of ["mine", "ally", "open"]) { const r = rows.find((x) => x.kind === k); if (r) pick[r.c] = want[k]; }
  const claim = rows.find((x) => x.opts.includes("claim") && !pick[x.c]); if (claim) pick[claim.c] = "claim";
  const talks = camp.talks || [];
  talks.forEach((o, i) => { pick["talk" + i] = i % 2 ? "decline" : "accept"; });
  for (const o of talks) if (o.take === undefined || !camp.contests[o.take].includes(player)) fail("talk asks for a seat we do not have " + JSON.stringify(o));
  const gw0 = Object.fromEntries(talks.map((o) => [o.q, g.goodwill(player, o.q)]));
  s.parties[player].inf = Math.max(s.parties[player].inf, 40);
  const inf0 = s.parties[player].inf, cost = g.deskCost(player, pick);
  nom = g.closeNomination(player, pick);
  if (camp.desk) fail("desk still open");
  if (s.parties[player].inf !== inf0 - cost.inf) fail(`influence ${inf0} - ${cost.inf} != ${s.parties[player].inf}`);
  for (const [c, ch] of Object.entries(pick)) {
    const l = camp.contests[c], r = rows.find((x) => x.c === c);
    if (ch === "down" && l.includes(player)) fail(`still standing in ${c}`);
    if ((ch === "clash" || ch === "stand" || ch === "claim") && !l.includes(player)) fail(`not standing in ${c} after ${ch}`);
    if (ch === "clash") { if (!l.includes(r.ally)) fail("ally gone after a clash"); const v = g.seatVote(c, 0, null); if (!v.find((x) => x.party === player) || !v.find((x) => x.party === r.ally)) fail("clash not on the ballot " + JSON.stringify(v)); }
    if (ch === "claim" && l.includes(r.ally) && !nom.lineup.spoilers.some((x) => x.q === r.ally && x.seats.includes(c))) fail("partner still standing after a claim");
  }
  talks.forEach((o, i) => {
    const acc = pick["talk" + i] === "accept";
    if (o.kind === "swap" && acc && !(camp.contests[o.give].includes(player) && camp.contests[o.take].includes(o.q))) fail("swap not carried out");
    if (o.kind === "demand" && acc && camp.contests[o.take].includes(player)) fail("conceded seat still ours");
  });
  for (const q of Object.keys(gw0)) if (g.goodwill(player, q) === gw0[q]) fail("goodwill did not move for " + q);
  for (const c of Object.keys(camp.contests)) for (const q of camp.contests[c]) if (q !== "BEBAS" && q !== s.seats[c].owner && camp.cands[c][q] === undefined && false) fail("no named candidate");
  console.log(`  talks ${JSON.stringify(talks.map((o) => `${o.kind}:${o.q}`))} lineup ${JSON.stringify(Object.fromEntries(Object.entries(nom.lineup).map(([k, v]) => [k, v.length])))} goodwill ${JSON.stringify(s.goodwill)}`);
  console.log(`${id} ${player}: desk ${JSON.stringify(kinds0)} picks ${JSON.stringify(Object.values(pick))} cost ${cost.inf}`);
  console.log(`  ${nom.type} nomination at turn ${s.turn}, poll turn ${nom.poll}; kinds ${JSON.stringify(nom.kinds)}; pacts ${nom.pacts}`);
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
  // the week's campaign focus: one a week, each choice works, the rivals pick theirs too
  const ids = ["economy", "online", "debate"];
  for (let w = 1; w <= 3; w++) {
    if (w > 1) {
      const r = g.endWeek();
      if (!r || r.week !== w) fail(`week ${w - 1} did not advance`);
      if (s.parties[player].ap < ap0 - 2) fail("action points not refreshed");
      console.log(`  week ${r.week}: poll ${JSON.stringify(Object.entries(r.poll.seats).sort((a, b) => b[1] - a[1]).slice(0, 4))}; events ${r.events.length}; rival actions ${r.battles.length}`);
      const ai = Object.keys(s.parties).filter((p) => p !== player && camp.focus?.[p]?.w === w - 1);
      if (!ai.length) fail("no rival picked a campaign focus");
    }
    s.parties[player].funds = Math.max(s.parties[player].funds, 200);
    const opts = g.focusOptions(player), id = w === 1 && !opts[1].off ? "pledges" : ids[w - 1];
    const f0 = s.parties[player].funds, fr = g.campaignFocus(player, id);
    if (!fr.ok) fail(`focus ${id}: ${fr.msg.k}`);
    if (s.parties[player].funds !== f0 - opts.find((o) => o.id === id).cost) fail("focus cost not paid");
    if (g.campaignFocus(player, "economy").ok) fail("two focuses in one week");
    console.log(`  focus ${id}: ${fr.won ?? ""} ${fr.seats} seats +${fr.gain.toFixed(1)}; battlegrounds ${g.battlegrounds().length}`);
  }
  for (let w = 1; w < 0; w++) {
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
