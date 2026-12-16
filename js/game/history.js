// History mode (史实): the things that make a game follow the grain of real Malaysian politics.
//   1. terrain   - how well a party's flag travels in a seat (PAS struggles in the cities, the DAP in the kampung)
//   2. bonds     - family ties, mentors, allies and rivalries between real politicians
//   3. events    - real turning points, each fired only when comparable conditions hold in the game
// No DOM: the engine (engine.js) calls into this file and it runs under Node for the tests.
import { partyFit } from "./rules.js";
import { REL } from "./relations.js";

const M = (k, v) => ({ k, v });
const N = (s) => s;      // marks text that the interface translates
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ------------------------------------------------------------ 1. terrain
const ALL_MALAY = { demo: [100, 0, 0, 0, 0] }, ALL_CHINESE = { demo: [0, 100, 0, 0, 0] };
const KAMPUNG = { urban: 0.85, semi: 1, rural: 1.08 }, TOWN = { urban: 1.08, semi: 1, rural: 0.85 }, EVEN = { urban: 1, semi: 1, rural: 1 };
const _lean = new Map();
function lean(p) {
  if (!_lean.has(p)) { const m = partyFit(p, ALL_MALAY), c = partyFit(p, ALL_CHINESE); _lean.set(p, m > c + 0.3 ? KAMPUNG : c > m + 0.3 ? TOWN : EVEN); }
  return _lean.get(p);
}
// mult: how hard the party's machinery hits in this seat; cap: the share of support beyond which every
// further point costs four times the effort; grade: 0 home ground .. 3 hostile ground
export function terrainOf(p, seat) {
  if (!p || p === "BEBAS") return { mult: 1, cap: 100, grade: 1, fit: 0.8 };
  const f = partyFit(p, seat);
  const mult = clamp(0.3 + 0.9 * f, 0.5, 1.1) * (lean(p)[seat.cls] || 1);
  const cap = f >= 0.75 ? 100 : clamp(115 * (f - 0.2), 18, 100);
  return { mult, cap, fit: f, grade: mult >= 0.98 ? 0 : mult >= 0.82 ? 1 : mult >= 0.66 ? 2 : 3 };
}
export const TERRAIN_NAME = [N("Home ground"), N("Fair ground"), N("Hard ground"), N("Hostile ground")];

// ------------------------------------------------------------ 2. bonds between people
// REL rows: [person id, person id, kind, note, from year, to year]; kind is kin | mentor | ally | rival.
const _rel = new Map();
for (const r of REL) { const k = r[0] < r[1] ? r[0] + "|" + r[1] : r[1] + "|" + r[0]; (_rel.get(k) || _rel.set(k, []).get(k)).push(r); }
export function relOf(a, b, year) {
  if (!a || !b || a === b) return null;
  const rows = _rel.get(a < b ? a + "|" + b : b + "|" + a);
  if (!rows) return null;
  let best = null;
  for (const r of rows) { if ((r[4] && year < r[4]) || (r[5] && year > r[5])) continue; if (!best || r[4]) best = r; }
  return best ? best[2] : null;
}
export function bondsOf(id, year) {
  const out = [];
  for (const r of REL) {
    if (r[0] !== id && r[1] !== id) continue;
    if ((r[4] && year < r[4]) || (r[5] && year > r[5])) continue;
    out.push({ id: r[0] === id ? r[1] : r[0], kind: r[2], note: r[3] || "" });
  }
  return out;
}
export const BOND_NAME = { kin: N("Family"), mentor: N("Mentor and protégé"), ally: N("Ally"), rival: N("Rival") };

// ------------------------------------------------------------ 3. events
// The people the events turn on, by their id in the candidate data.
export const WHO = {
  tunku: "CMVBA", razak: "5T56W", hussein: "B9H3E", mahathir: "ZAT99", musa: "S09CJ", kuli: "PJJMW", anwar: "4XZBA",
  ghafar: "H9CSE", badawi: "T2NWC", najib: "A1MW6", muhyiddin: "20SC1", azmin: "39C6H", zuraida: "EZTZ6", saifuddin: "Q00F7",
  kamarudin: "XCY7K", mansor: "G5N62", rashid: "TM7QF", santhara: "2XB94", sabri: "XB7C2", zahid: "YGBJT", hadi: "NBCDR",
  matsabu: "Q7726", khalid: "0TZ55", hatta: "WPY3K", mujahid: "YZ4T9", sitimariah: "YFAQD", rajakamarul: "W3B4T",
  limce: "X0HJ7", tanck: "Y3YXE", devan: "SHFFP", asri: "BG1ZV", wanazizah: "2EWWY", lks: "YQJ5S", mukhriz: "Z1HZG",
  mustapa: "9YX58", hamzah: "S9K65", masE: "QE3PJ", rosol: "13XGB", latiff: "62S0B", ikmal: "0NTJJ", shabudin: "W0XZK",
  rais: "2P3FX", ibrahimali: "K46W1", shahrir: "49P2V",
};
const NAME = {
  tunku: "Tunku Abdul Rahman", razak: "Abdul Razak Hussein", hussein: "Hussein Onn", mahathir: "Mahathir Mohamad", musa: "Musa Hitam",
  kuli: "Tengku Razaleigh Hamzah", anwar: "Anwar Ibrahim", ghafar: "Ghafar Baba", badawi: "Abdullah Ahmad Badawi", najib: "Najib Razak",
  muhyiddin: "Muhyiddin Yassin", azmin: "Azmin Ali", sabri: "Ismail Sabri Yaakob", hadi: "Abdul Hadi Awang", matsabu: "Mohamad Sabu",
  limce: "Lim Chong Eu", tanck: "Tan Chee Khoon", devan: "Devan Nair", asri: "Asri Muda", wanazizah: "Wan Azizah Wan Ismail",
};
const nm = (who) => ({ person: WHO[who], f: NAME[who] });

// conditions, each a [label, met?] pair shown to the player as the event's trigger rules
const C = {
  leadsFed: (g, p) => [M("{party} leads the federal government", { party: { p } }), g.s.federal.lead === p],
  inFed: (g, p) => [M("{party} is in the federal government", { party: { p } }), g.governs(p)],
  outFed: (g, p) => [M("{party} is outside the federal government", { party: { p } }), g.has(p) && !g.governs(p)],
  same: (g, a, b) => [M("{a} and {b} sit in the same coalition", { a: { p: a }, b: { p: b } }), g.has(a) && g.has(b) && g.blocOf(a) === g.blocOf(b)],
  apart: (g, a, b) => [M("{a} and {b} are not allies", { a: { p: a }, b: { p: b } }), g.has(a) && g.has(b) && !g.allied(a, b)],
  holds: (g, p, n) => [M("{party} holds at least {n} seats", { party: { p }, n }), g.n(p) >= n],
  exists: (g, p) => [M("{party} is in the field", { party: { p } }), g.has(p) && (g.n(p) > 0 || g.following(p) > 0)],
  absent: (g, p) => [M("{party} has not been founded yet", { party: { p } }), !g.has(p)],
  sits: (g, who, p) => [M("{name} sits in Parliament for {party}", { name: nm(who), party: { p } }), !!g.sitting(WHO[who], p)],
  leads: (g, who, p) => [M("{name} leads {party}", { name: nm(who), party: { p } }), g.leaderIs(p, WHO[who])],
  noFeud: (g, a, b) => [M("{a} and {b} have not campaigned against each other for a year", { a: { p: a }, b: { p: b } }), g.has(a) && g.has(b) && !g.feud(a, b)],
  heads: (g, p, state) => [M("{party} heads the state government of {state}", { party: { p }, state: { st: state } }), g.s.stateGov[state]?.lead === p],
  fired: (g, id, label) => [label, g.s.hist.done[id]?.out === "fired"],
  flag: (g, k, label, want = true) => [label, !!g.s.hist.flags[k] === want],
};
const malay = (g, min = 60) => (c) => g.seat(c).demo[0] >= min;
const inStates = (g, list) => (c) => list.includes(g.seat(c).state);
const all = (...fs) => (c) => fs.every((f) => f(c));
const fedBloc = (g) => g.blocOf(g.s.federal.lead);

export const EVENTS = [
  // ---------------------------------------------------------------- 1955 - 1969
  { id: "merdeka57", at: [1957, 8], until: [1957, 12], title: N("Merdeka"),
    history: N("31 August 1957. The Federation of Malaya becomes independent, and Tunku Abdul Rahman leads the cry of Merdeka seven times at the new stadium in Kuala Lumpur."),
    needs: () => [],
    run: (g) => { for (const p of g.govParties()) g.s.parties[p].inf += 15; g.hMood(fedBloc(g), 1.2);
      return { text: M("The parties of government gain influence, and the national mood lifts for {b}.", { b: { b: fedBloc(g) } }) }; } },

  { id: "mca59", at: [1959, 7], until: [1959, 12], title: N("The MCA crisis"),
    history: N("July 1959. MCA president Lim Chong Eu asks the Alliance for 40 seats and a say over its Chinese education policy. The Tunku refuses, Lim resigns, and MCA rebels stand as independents."),
    needs: (g) => [C.same(g, "UMNO", "MCA"), C.holds(g, "MCA", 5)],
    actor: () => "MCA",
    choices: [{ id: "demand", hist: true, label: N("Demand a third of the seats"), note: N("History's course: the Tunku refuses and the party splits.") },
      { id: "accept", label: N("Accept the Tunku's allocation"), note: N("The crisis is averted. The party keeps its seats but spends influence calming its branches.") }],
    run: (g, ch) => {
      if (ch === "accept") { g.s.parties.MCA.inf = Math.max(0, g.s.parties.MCA.inf - 15); return { out: "averted", text: M("The MCA accepts its allocation. The Alliance goes on united.") }; }
      const moved = g.hSplit("MCA", "BEBAS", { n: 2, share: 0.6 });
      for (const c of g.seatsOf("MCA")) g.shiftAway(c, "MCA", 4);
      g.s.parties.MCA.inf = Math.max(0, g.s.parties.MCA.inf - 20);
      return { seats: moved, parties: ["MCA", "UMNO"], text: M("The MCA splits: {n} of its MPs sit as independents and the party loses ground in every seat it holds.", { n: moved.length }) }; } },

  { id: "malaysia63", at: [1963, 9], until: [1964, 3], title: N("Malaysia and Konfrontasi"),
    history: N("16 September 1963. Malaya, Singapore, Sabah and Sarawak form Malaysia. Indonesia answers with Konfrontasi, and the country rallies behind the government."),
    needs: (g) => [C.leadsFed(g, "UMNO")],
    run: (g) => { g.hMood(fedBloc(g), 2); for (const p of g.govParties()) g.s.parties[p].inf += 10;
      return { text: M("With the country under threat the mood swings strongly towards {b}.", { b: { b: fedBloc(g) } }) }; } },

  { id: "dap65", at: [1965, 8], until: [1966, 12], title: N("Singapore leaves; the DAP is born"),
    history: N("9 August 1965. Singapore separates from Malaysia. The People's Action Party's branch in Malaya reorganises as the Democratic Action Party, registered in March 1966."),
    needs: (g) => [C.exists(g, "PAP"), C.absent(g, "DAP")],
    run: (g) => { g.hRename("PAP", "DAP", "Democratic Action Party", "Parti Tindakan Demokratik"); if (g.sitting(WHO.devan, "DAP")) g.hLeader("DAP", WHO.devan, N("Secretary-General"));
      return { parties: ["DAP"], seats: g.seatsOf("DAP"), text: M("The PAP in Malaya becomes {party}, carrying on its call for a Malaysian Malaysia.", { party: { p: "DAP" } }) }; } },

  { id: "gerakan68", at: [1968, 3], until: [1969, 3], title: N("Gerakan is founded"),
    history: N("March 1968. Lim Chong Eu of the United Democratic Party, Tan Chee Khoon of the Labour Party and the academic Syed Hussein Alatas found Parti Gerakan Rakyat Malaysia. The Labour Party, its leaders detained, boycotts the 1969 election."),
    needs: (g) => [C.exists(g, "UDP"), C.absent(g, "GERAKAN")],
    run: (g) => { g.hRename("UDP", "GERAKAN", "Malaysian People's Movement Party", "Parti Gerakan Rakyat Malaysia");
      const moved = g.has("LPM") ? g.hSplit("LPM", "GERAKAN", { ids: [WHO.tanck], n: 1, share: 0.6 }) : [];
      if (g.has("LPM")) g.hSeed("GERAKAN", "LPM", 0.45);
      if (g.sitting(WHO.limce, "GERAKAN")) g.hLeader("GERAKAN", WHO.limce, N("President"));
      return { parties: ["GERAKAN"], seats: g.seatsOf("GERAKAN"), text: M("{party} takes over the UDP's seats and much of the Labour Party's following.", { party: { p: "GERAKAN" } }) }; } },

  { id: "may13", at: [1969, 5], until: [1969, 8], title: N("13 May and the emergency"),
    history: N("13 May 1969. Three days after an election in which the Alliance lost its two-thirds majority, communal riots break out in Kuala Lumpur. A state of emergency is declared, Parliament is suspended and the National Operations Council under Tun Abdul Razak governs until February 1971."),
    needs: (g) => [C.leadsFed(g, "UMNO"), [M("The government holds less than two-thirds of the seats"), g.govSeats() * 3 < g.codes.length * 2],
      [M("A general election has just been held"), g.s.turn <= 3 || (g.s.lastNational && g.s.turn - g.s.lastNational.turn <= 3)]],
    run: (g) => { g.s.frozen = g.s.turn + 20; g.s.prk = null; g.hMood(fedBloc(g), 1);
      return { text: M("Parliament is suspended for 20 months: no by-elections, and no government can fall on the floor of the House.") }; } },

  { id: "razak70", at: [1970, 9], until: [1971, 6], title: N("Tun Razak takes over"),
    history: N("22 September 1970. Tunku Abdul Rahman retires after fifteen years at the head of government. Tun Abdul Razak becomes the second Prime Minister and launches the New Economic Policy."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "tunku", "UMNO"), C.sits(g, "razak", "UMNO")],
    run: (g) => { g.hLeader("UMNO", WHO.razak, N("President")); return { parties: ["UMNO"], text: M("{name} now leads {party} and the government.", { name: nm("razak"), party: { p: "UMNO" } }) }; } },

  // ---------------------------------------------------------------- 1970s: the Barisan Nasional
  { id: "bn72", at: [1972, 2], until: [1973, 12], title: N("Coalition governments"),
    history: N("1972. Tun Razak draws old opponents into government to lower the temperature after 1969: Gerakan in Penang in February, the People's Progressive Party in Perak in April."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.exists(g, "GERAKAN"), C.apart(g, "UMNO", "GERAKAN")],
    actor: (g) => (g.s.player === "UMNO" ? "UMNO" : "GERAKAN"),
    choices: (g) => (g.s.player === "UMNO"
      ? [{ id: "join", hist: true, label: N("Invite Gerakan and the PPP into government"), note: N("History's course: a wider coalition, and fewer enemies in Penang and Perak.") },
        { id: "no", label: N("Govern with the old Alliance alone"), note: N("They stay in opposition.") }]
      : [{ id: "join", hist: true, label: N("Enter a coalition government with the Alliance"), note: N("History's course: you share power, and can no longer campaign against the Alliance.") },
        { id: "no", label: N("Stay in opposition"), note: N("You keep your freedom to fight the Alliance.") }]),
    run: (g, ch) => {
      if (ch === "no") return { out: "averted", text: M("The talks come to nothing. The opposition stays where it is.") };
      const b = g.blocOf("UMNO"), in_ = [];
      for (const p of ["GERAKAN", "PPP"]) if (g.has(p) && g.n(p) && !g.allied(p, "UMNO") && (p === "GERAKAN" || g.s.player !== p)) { g.hJoin(p, b); in_.push(p); }
      g.hGov(g.s.federal.lead); g.hStates();
      return { parties: in_, text: M("{party} joins the coalition that governs the country.", { party: { p: in_[0] || "GERAKAN" } }) }; } },

  { id: "bn73", at: [1973, 1], until: [1974, 6], title: N("PAS joins; the Barisan Nasional"),
    history: N("1 January 1973. PAS under Asri Muda enters a coalition government with the Alliance. On 1 June 1974 the enlarged coalition is registered as the Barisan Nasional. The DAP stays out."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.exists(g, "PAS"), C.apart(g, "UMNO", "PAS")],
    actor: (g) => (g.s.player === "UMNO" ? "UMNO" : "PAS"),
    choices: (g) => (g.s.player === "UMNO"
      ? [{ id: "join", hist: true, label: N("Bring PAS into a Barisan Nasional"), note: N("History's course: Malay unity in one coalition, for a while.") },
        { id: "no", label: N("Keep PAS out"), note: N("PAS remains your rival in the Malay heartland.") }]
      : [{ id: "join", hist: true, label: N("Join the Barisan Nasional"), note: N("History's course: PAS shares federal power; its seats are safe from UMNO for now.") },
        { id: "no", label: N("Stay out"), note: N("PAS keeps its independence and its quarrel with UMNO.") }]),
    run: (g, ch) => {
      if (ch === "no") return { out: "averted", text: M("PAS stays outside the coalition.") };
      const old = g.blocOf("UMNO");
      if (old !== "BN") g.hRebloc(old, "BN", "Barisan Nasional", "Barisan Nasional");
      g.hJoin("PAS", "BN"); g.hGov(g.s.federal.lead); g.hStates();
      return { parties: ["PAS", "UMNO"], text: M("{party} joins, and the coalition takes a new name: {b}.", { party: { p: "PAS" }, b: { b: "BN" } }) }; } },

  { id: "hussein76", at: [1976, 1], until: [1976, 9], title: N("Hussein Onn becomes Prime Minister"),
    history: N("14 January 1976. Tun Abdul Razak dies in London, aged 53. His deputy Hussein Onn is sworn in as the third Prime Minister and names Dr Mahathir Mohamad as his deputy."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "razak", "UMNO"), C.sits(g, "hussein", "UMNO")],
    run: (g) => { g.hLeader("UMNO", WHO.hussein, N("President")); return { parties: ["UMNO"], text: M("{name} now leads {party} and the government.", { name: nm("hussein"), party: { p: "UMNO" } }) }; } },

  { id: "kelantan77", at: [1977, 10], until: [1978, 6], title: N("The Kelantan emergency"),
    history: N("Late 1977. PAS moves a vote of no confidence against its own Menteri Besar of Kelantan, Mohamed Nasir. Unrest follows, Parliament places the state under emergency rule in November, and PAS is expelled from the Barisan Nasional in December. Nasir's new party Berjasa and UMNO win the state in March 1978."),
    needs: (g) => [C.same(g, "UMNO", "PAS"), C.heads(g, "PAS", "Kelantan"), C.leadsFed(g, "UMNO")],
    actor: (g) => (g.s.player === "UMNO" ? "UMNO" : "PAS"),
    choices: (g) => (g.s.player === "UMNO"
      ? [{ id: "break", hist: true, label: N("Impose emergency rule in Kelantan"), note: N("History's course: PAS leaves the coalition, and Kelantan is yours to win.") },
        { id: "keep", label: N("Mediate and keep PAS inside"), note: N("The coalition holds. It costs you 30 influence.") }]
      : [{ id: "break", hist: true, label: N("Remove the Menteri Besar"), note: N("History's course: emergency rule, expulsion from the Barisan Nasional, and a split in Kelantan.") },
        { id: "keep", label: N("Back down and keep him"), note: N("PAS stays in government. It costs you 30 influence.") }]),
    run: (g, ch) => {
      if (ch === "keep") { const P = g.s.parties[g.s.player === "UMNO" ? "UMNO" : "PAS"]; P.inf = Math.max(0, P.inf - 30); return { out: "averted", text: M("A compromise is found in Kota Bharu. PAS stays in the coalition.") }; }
      g.hLeave("PAS");
      g.hNewParty("BERJASA", "Pan-Malaysian Islamic Front", "Barisan Jemaah Islamiah Se-Malaysia");
      g.hSeed("BERJASA", "PAS", 0.3, inStates(g, ["Kelantan"])); g.hPact("BERJASA", "UMNO");
      g.hSeed("UMNO", "PAS", 0.08, inStates(g, ["Kelantan"]));
      g.s.stateGov.Kelantan = { lead: "UMNO", partners: g.has("BERJASA") ? ["BERJASA"] : [] };
      g.hGov(g.s.federal.lead);
      return { parties: ["PAS", "UMNO", "BERJASA"], seats: g.stateSeats.Kelantan || [], text: M("{party} is out of the coalition and out of office in Kelantan; {other} takes a third of its following there.", { party: { p: "PAS" }, other: { p: "BERJASA" } }) }; } },

  // ---------------------------------------------------------------- the Mahathir years
  { id: "mahathir81", at: [1981, 7], until: [1982, 3], title: N("Mahathir becomes Prime Minister"),
    history: N("16 July 1981. Hussein Onn retires on health grounds. Dr Mahathir Mohamad becomes the fourth Prime Minister, with Musa Hitam as his deputy: the '2M' government."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "hussein", "UMNO"), C.sits(g, "mahathir", "UMNO")],
    run: (g) => { g.hLeader("UMNO", WHO.mahathir, N("President")); g.hMood(fedBloc(g), 1); return { parties: ["UMNO"], text: M("{name} now leads {party} and the government.", { name: nm("mahathir"), party: { p: "UMNO" } }) }; } },

  { id: "teamab87", at: [1987, 4], until: [1988, 3], title: N("UMNO: Team A against Team B"),
    history: N("24 April 1987. Tengku Razaleigh Hamzah, with Musa Hitam as his running mate, challenges Dr Mahathir for the presidency of UMNO and loses by 761 votes to 718. Team B is purged from the cabinet. In February 1988 the High Court finds UMNO an unlawful society; Mahathir registers UMNO Baru without his critics."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "mahathir", "UMNO"), C.sits(g, "kuli", "UMNO")],
    actor: () => "UMNO",
    choices: [{ id: "purge", hist: true, label: N("Drop Team B from the cabinet"), note: N("History's course: you keep control of the party, and the losers will found their own.") },
      { id: "heal", label: N("Keep Razaleigh's men in government"), note: N("The party stays whole. It costs you 40 influence, and your MPs' loyalty is shaken.") }],
    run: (g, ch) => {
      const P = g.s.parties.UMNO;
      if (ch === "heal") { P.inf = Math.max(0, P.inf - 40); for (const c of g.seatsOf("UMNO")) g.s.loy[g.st(c).mp] = Math.max(35, g.loyaltyRaw(g.st(c).mp) - 6); return { out: "averted", text: M("UMNO closes ranks after a bruising contest. Team B stays inside the party.") }; }
      P.inf = Math.max(0, P.inf - 20); P.funds = Math.round(P.funds * 0.8); g.s.hist.flags.teamB = 1; g.hMood(fedBloc(g), -1);
      return { parties: ["UMNO"], text: M("UMNO is split down the middle. Its funds are tied up in court, and Team B is looking for a new home.") }; } },

  { id: "lalang87", at: [1987, 10], until: [1988, 2], title: N("Operasi Lalang"),
    history: N("27 October 1987. With communal tension rising over Chinese schools, police detain 106 people without trial under the Internal Security Act, among them opposition leader Lim Kit Siang and Karpal Singh, and three newspapers lose their licences."),
    needs: (g) => [C.leadsFed(g, "UMNO")],
    run: (g) => { for (const p of ["DAP", "PAS"]) if (g.has(p)) g.s.parties[p].inf = Math.max(0, g.s.parties[p].inf - 15);
      const f = g.s.federal.lead; for (const c of g.codes) if (g.seat(c).cls === "urban" && g.governs(g.st(c).owner)) { const r = g.rivalIn(c, f); if (r) g.shift(c, r, 1.5, g.st(c).owner); }
      return { parties: ["DAP", "UMNO"], text: M("The opposition loses influence while its leaders are held; in the cities the government loses a little support.") }; } },

  { id: "s46", at: [1989, 5], until: [1990, 6], title: N("Semangat 46"),
    history: N("1989. Shut out of UMNO Baru, Tengku Razaleigh registers Parti Melayu Semangat 46, named for the year UMNO was founded. It allies with PAS in the Angkatan Perpaduan Ummah and with the DAP in the Gagasan Rakyat."),
    needs: (g) => [C.flag(g, "teamB", M("Team B was purged from the government")), C.sits(g, "kuli", "UMNO"), C.absent(g, "S46")],
    run: (g) => {
      g.hNewParty("S46", "Spirit of 46 Malay Party", "Parti Melayu Semangat 46", WHO.kuli, N("President"));
      const moved = g.hSplit("UMNO", "S46", { ids: [WHO.kuli, WHO.rais, WHO.ibrahimali], n: Math.max(3, Math.round(g.n("UMNO") * 0.12)), where: malay(g, 60), share: 0.55 });
      g.hSeed("S46", "UMNO", 0.22, inStates(g, ["Kelantan", "Terengganu"])); g.hSeed("S46", "UMNO", 0.07, all(malay(g, 60), (c) => !["Kelantan", "Terengganu"].includes(g.seat(c).state)));
      if (g.has("PAS") && !g.allied("PAS", "UMNO") && g.s.player !== "PAS") g.hPact("S46", "PAS");
      if (g.has("DAP") && g.s.player !== "DAP") g.hPact("S46", "DAP");
      g.hGov(g.s.federal.lead);
      return { parties: ["S46", "UMNO"], seats: moved, text: M("{n} UMNO MPs cross to {party}, which takes a fifth of UMNO's following in Kelantan and Terengganu and signs pacts with the opposition.", { n: moved.length, party: { p: "S46" } }) }; } },

  { id: "s46end", at: [1996, 10], until: [1997, 6], title: N("Semangat 46 comes home"),
    history: N("October 1996. After two elections in the wilderness Semangat 46 dissolves itself, and Tengku Razaleigh leads its members back into UMNO."),
    needs: (g) => [C.exists(g, "S46"), C.leadsFed(g, "UMNO"), [M("{party} holds no more than 8 seats", { party: { p: "S46" } }), g.n("S46") <= 8],
      [M("{party} is run by the computer", { party: { p: "S46" } }), g.s.player !== "S46"]],
    run: (g) => { const seats = g.seatsOf("S46"); g.hRename("S46", "UMNO");
      return { parties: ["UMNO"], seats, text: M("Semangat 46 is dissolved. Its MPs and most of its voters return to {party}.", { party: { p: "UMNO" } }) }; } },

  { id: "crisis97", at: [1997, 7], until: [1998, 3], title: N("The Asian financial crisis"),
    history: N("July 1997. The ringgit and the stock market collapse as the Asian financial crisis spreads from Thailand. The Prime Minister and his deputy disagree in public over the cure; in September 1998 Malaysia imposes capital controls."),
    needs: () => [],
    run: (g) => { for (const P of Object.values(g.s.parties)) P.funds = Math.round(P.funds * 0.85); g.hMood(fedBloc(g), -1.5);
      return { text: M("Every party's funds fall by 15%, and the mood turns against the government.") }; } },

  { id: "reformasi98", at: [1998, 9], until: [1999, 6], title: N("Reformasi"),
    history: N("2 September 1998. Dr Mahathir dismisses his deputy Anwar Ibrahim, who is expelled from UMNO the next day and arrested on 20 September after leading huge street rallies. The Reformasi movement gives birth to Parti Keadilan Nasional, led by Wan Azizah Wan Ismail, in April 1999."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "mahathir", "UMNO"), C.sits(g, "anwar", "UMNO"), C.absent(g, "PKR")],
    actor: () => "UMNO",
    choices: [{ id: "sack", hist: true, label: N("Dismiss Anwar Ibrahim"), note: N("History's course: Reformasi in the streets, a new party, and a united opposition.") },
      { id: "keep", label: N("Keep Anwar and name him successor"), note: N("No Reformasi. Anwar takes over the party in 2000; your old guard's loyalty suffers.") }],
    run: (g, ch) => {
      if (ch === "keep") { g.s.hist.flags.anwarHeir = 1; g.s.parties.UMNO.inf = Math.max(0, g.s.parties.UMNO.inf - 25); return { out: "averted", parties: ["UMNO"], text: M("{name} stays as deputy and heir. There is no Reformasi.", { name: nm("anwar") }) }; }
      const seat = g.sitting(WHO.anwar, "UMNO");
      g.hNewParty("PKN", "National Justice Party", "Parti Keadilan Nasional");
      if (seat) g.hCross(seat, "PKN", 0.6);
      g.hSeed("PKN", "UMNO", 0.17, all(malay(g, 45), (c) => g.seat(c).cls !== "rural")); g.hSeed("PKN", "UMNO", 0.07, (c) => g.seat(c).cls === "rural");
      if (g.has("PAS")) g.hSeed("PAS", "UMNO", 0.1, all(malay(g, 70), inStates(g, ["Kedah", "Kelantan", "Terengganu", "Perlis", "Pahang"])));
      g.hMood(fedBloc(g), -2);
      return { parties: ["PKN", "UMNO"], seats: seat ? [seat] : [], text: M("{party} is founded and takes a sixth of UMNO's following in the towns; in the Malay heartland angry voters turn to PAS.", { party: { p: "PKN" } }) }; } },

  { id: "ba99", at: [1999, 10], until: [2000, 6], title: N("The Barisan Alternatif"),
    history: N("October 1999. PAS, the DAP, Keadilan and Parti Rakyat Malaysia agree on a common manifesto, 'Towards a Just Malaysia', and one candidate against the Barisan Nasional in every seat."),
    needs: (g) => [C.exists(g, "PKN"), C.outFed(g, "PAS"), C.outFed(g, "DAP"), C.apart(g, "PAS", "DAP")],
    actor: (g) => (["PAS", "DAP", "PKN"].includes(g.s.player) ? g.s.player : null),
    choices: [{ id: "join", hist: true, label: N("Sign the common manifesto"), note: N("History's course: one opposition candidate in every seat.") },
      { id: "no", label: N("Fight alone"), note: N("The others go ahead without you.") }],
    run: (g, ch) => {
      const ps = ["PAS", "DAP", "PKN", "PRM"].filter((p) => g.has(p) && !g.governs(p) && !(ch === "no" && p === g.s.player));
      for (const p of ps) g.hJoin(p, "BA", "Barisan Alternatif", "Barisan Alternatif");
      return { parties: ps, text: M("{n} opposition parties form {b}.", { n: ps.length, b: { b: "BA" } }) }; } },

  { id: "anwar00", at: [2000, 1], until: [2000, 12], title: N("Anwar succeeds Mahathir"),
    history: N("In history this never happened: Anwar Ibrahim was dismissed in 1998. In this game he was kept as heir."),
    needs: (g) => [C.flag(g, "anwarHeir", M("Anwar Ibrahim was kept as successor")), C.sits(g, "anwar", "UMNO"), C.leads(g, "mahathir", "UMNO")],
    run: (g) => { g.hLeader("UMNO", WHO.anwar, N("President")); return { parties: ["UMNO"], text: M("{name} now leads {party} and the government.", { name: nm("anwar"), party: { p: "UMNO" } }) }; } },

  { id: "dapba01", at: [2001, 9], until: [2002, 6], title: N("The DAP leaves the Barisan Alternatif"),
    history: N("22 September 2001. The DAP walks out of the Barisan Alternatif after PAS refuses to drop its aim of an Islamic state, an aim that had cost the DAP dearly among its voters in 1999."),
    needs: (g) => [C.same(g, "PAS", "DAP"), [M("{a} holds more seats than {b}", { a: { p: "PAS" }, b: { p: "DAP" } }), g.n("PAS") > g.n("DAP")]],
    actor: () => "DAP",
    choices: [{ id: "leave", hist: true, label: N("Leave the coalition"), note: N("History's course: you are free of PAS's programme, and alone.") },
      { id: "stay", label: N("Stay and argue from inside"), note: N("The coalition holds. You lose a little Chinese support.") }],
    run: (g, ch) => {
      if (ch === "stay") { for (const c of g.seatsOf("DAP")) g.shiftAway(c, "DAP", 2); return { out: "averted", text: M("The DAP stays in the opposition coalition.") }; }
      g.hLeave("DAP"); return { parties: ["DAP", "PAS"], text: M("{party} leaves the coalition to stand alone.", { party: { p: "DAP" } }) }; } },

  { id: "pkr03", at: [2003, 8], until: [2004, 2], title: N("Parti Keadilan Rakyat"),
    history: N("3 August 2003. Parti Keadilan Nasional merges with the older Parti Rakyat Malaysia to form Parti Keadilan Rakyat."),
    needs: (g) => [C.exists(g, "PKN"), C.absent(g, "PKR")],
    run: (g) => { g.hRename("PKN", "PKR", "People's Justice Party", "Parti Keadilan Rakyat"); if (g.has("PRM") && g.s.player !== "PRM") g.hSeed("PKR", "PRM", 0.7);
      return { parties: ["PKR"], text: M("Keadilan and Parti Rakyat merge as {party}.", { party: { p: "PKR" } }) }; } },

  { id: "badawi03", at: [2003, 10], until: [2004, 6], title: N("Mahathir retires"),
    history: N("31 October 2003. After twenty-two years Dr Mahathir Mohamad hands over to Abdullah Ahmad Badawi, whose gentler style and promise to fight corruption bring the Barisan Nasional its biggest victory five months later."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "mahathir", "UMNO"), C.sits(g, "badawi", "UMNO")],
    run: (g) => { g.hLeader("UMNO", WHO.badawi, N("President")); g.hMood(fedBloc(g), 2.5);
      return { parties: ["UMNO"], text: M("{name} now leads {party} and the government, and the mood swings behind him.", { name: nm("badawi"), party: { p: "UMNO" } }) }; } },

  // ---------------------------------------------------------------- 2007 - 2016
  { id: "bersih07", at: [2007, 11], until: [2008, 2], title: N("Bersih and Hindraf"),
    history: N("November 2007. Tens of thousands march in Kuala Lumpur for clean elections on the 10th (Bersih), and on the 25th in protest at the treatment of Malaysian Indians (Hindraf). Both rallies are broken up with tear gas and water cannon."),
    needs: (g) => [C.leadsFed(g, "UMNO"), [M("The government has been in power for at least two years"), g.s.turn - (g.s.govChange ?? 0) >= 24 || g.s.turn >= 24]],
    run: (g) => { const f = g.s.federal.lead; let n = 0;
      for (const c of g.codes) { const st = g.st(c), seat = g.seat(c); if (!g.governs(st.owner)) continue; const r = g.rivalIn(c, f); if (!r) continue;
        const pts = (seat.cls === "urban" ? 4 : seat.cls === "semi" ? 2 : 0) + (seat.demo[2] >= 12 ? 3 : 0); if (pts) { g.shift(c, r, pts, st.owner); n++; } }
      if (g.has("MIC")) for (const c of g.codes) g.shiftAway(c, "MIC", (g.st(c).sup.MIC || 0) * 0.3);
      g.hMood(fedBloc(g), -1.5);
      return { text: M("The government loses support in {n} urban and Indian-heavy seats, and the national mood turns.", { n }) }; } },

  { id: "pr08", at: [2008, 4], until: [2010, 6], title: N("Pakatan Rakyat"),
    history: N("1 April 2008. Three weeks after denying the Barisan Nasional its two-thirds majority and winning five states, PKR, the DAP and PAS form Pakatan Rakyat."),
    needs: (g) => [C.outFed(g, "PKR"), C.outFed(g, "DAP"), C.outFed(g, "PAS"),
      [M("PKR, the DAP and PAS are not yet one coalition"), g.has("PKR") && g.has("DAP") && g.has("PAS") && !(g.blocOf("PKR") === g.blocOf("DAP") && g.blocOf("DAP") === g.blocOf("PAS"))],
      [M("Together they hold at least a third of the seats"), (g.n("PKR") + g.n("DAP") + g.n("PAS")) * 3 >= g.codes.length]],
    actor: (g) => (["PAS", "DAP", "PKR"].includes(g.s.player) ? g.s.player : null),
    choices: [{ id: "join", hist: true, label: N("Form Pakatan Rakyat"), note: N("History's course: a government-in-waiting.") }, { id: "no", label: N("Stay out"), note: N("The others go ahead without you.") }],
    run: (g, ch) => { const ps = ["PKR", "DAP", "PAS"].filter((p) => !(ch === "no" && p === g.s.player));
      for (const p of ps) g.hJoin(p, "PR", "Pakatan Rakyat", "Pakatan Rakyat"); g.hStates();
      return { parties: ps, text: M("{n} opposition parties form {b}.", { n: ps.length, b: { b: "PR" } }) }; } },

  { id: "perak09", at: [2009, 2], until: [2009, 8], title: N("The Perak crisis"),
    history: N("February 2009. Three Pakatan Rakyat assemblymen in Perak declare themselves independents friendly to the Barisan Nasional. The Sultan asks Menteri Besar Nizar Jamaluddin to resign, and the Barisan Nasional takes back the state after eleven months."),
    needs: (g) => [C.leadsFed(g, "UMNO"), [M("Perak is governed by parties opposed to {party}", { party: { p: "UMNO" } }), !!g.s.stateGov.Perak && !g.allied(g.s.stateGov.Perak.lead, "UMNO")],
      [M("The state government's majority in Perak is thin"), g.stateShare("Perak") < 0.56]],
    run: (g) => { const old = g.s.stateGov.Perak.lead; g.s.stateGov.Perak = { lead: "UMNO", partners: Object.keys(g.s.parties).filter((p) => p !== "UMNO" && g.blocOf(p) === g.blocOf("UMNO") && g.stateCount("Perak", p)) };
      g.hMood(fedBloc(g), -0.6);
      return { parties: ["UMNO", old], seats: g.stateSeats.Perak, text: M("{party} takes the state government of Perak from {old} without an election. Many voters do not forgive it.", { party: { p: "UMNO" }, old: { p: old } }) }; } },

  { id: "najib09", at: [2009, 4], until: [2009, 12], title: N("Najib Razak becomes Prime Minister"),
    history: N("3 April 2009. Blamed for the losses of March 2008, Abdullah Ahmad Badawi hands over to his deputy Najib Razak, son of the second Prime Minister."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "badawi", "UMNO"), C.sits(g, "najib", "UMNO"),
      [M("The government holds less than two-thirds of the seats"), g.govSeats() * 3 < g.codes.length * 2]],
    actor: () => "UMNO",
    choices: [{ id: "go", hist: true, label: N("Hand over to Najib Razak"), note: N("History's course: a new face before the next election.") },
      { id: "stay", label: N("Stay on"), note: N("Abdullah remains. The party grumbles: MPs' loyalty falls.") }],
    run: (g, ch) => {
      if (ch === "stay") { for (const c of g.seatsOf("UMNO")) g.s.loy[g.st(c).mp] = Math.max(35, g.loyaltyRaw(g.st(c).mp) - 5); return { out: "averted", text: M("{name} stays on as Prime Minister.", { name: nm("badawi") }) }; }
      g.hLeader("UMNO", WHO.najib, N("President")); return { parties: ["UMNO"], text: M("{name} now leads {party} and the government.", { name: nm("najib"), party: { p: "UMNO" } }) }; } },

  { id: "pr15", at: [2015, 6], until: [2016, 3], title: N("Pakatan Rakyat breaks; Amanah and Pakatan Harapan"),
    history: N("16 June 2015. After PAS presses for hudud law in Kelantan and cuts its ties with the DAP, Pakatan Rakyat is declared dead. PAS progressives led by Mohamad Sabu found Parti Amanah Negara on 16 September, and six days later it joins PKR and the DAP in Pakatan Harapan."),
    needs: (g) => [C.same(g, "PAS", "DAP"), C.outFed(g, "PAS"), C.absent(g, "AMANAH")],
    actor: () => "PAS",
    choices: [{ id: "hudud", hist: true, label: N("Press ahead with the hudud bill"), note: N("History's course: the coalition breaks and your progressives walk out.") },
      { id: "shelve", label: N("Shelve the bill"), note: N("The coalition holds. You lose a little ground in Kelantan and Terengganu.") }],
    run: (g, ch) => {
      if (ch === "shelve") { if (g.has("UMNO")) g.hSeed("UMNO", "PAS", 0.06, inStates(g, ["Kelantan", "Terengganu"])); return { out: "averted", text: M("PAS shelves the bill and Pakatan Rakyat survives.") }; }
      const old = g.blocOf("DAP");
      g.hLeave("PAS");
      g.hNewParty("AMANAH", "National Trust Party", "Parti Amanah Negara", WHO.matsabu, N("President"));
      const moved = g.hSplit("PAS", "AMANAH", { ids: [WHO.khalid, WHO.hatta, WHO.mujahid, WHO.sitimariah, WHO.rajakamarul], n: 0, share: 0.5 });
      g.hSeed("AMANAH", "PAS", 0.3, (c) => g.seat(c).cls !== "rural" && !["Kelantan", "Terengganu"].includes(g.seat(c).state)); g.hSeed("AMANAH", "PAS", 0.08, (c) => g.seat(c).cls === "rural");
      if (old !== "PH") g.hRebloc(old, "PH", "Pakatan Harapan", "Pakatan Harapan");
      g.hJoin("AMANAH", "PH"); g.hStates();
      return { parties: ["PAS", "AMANAH", "DAP"], seats: moved, text: M("{party} leaves the coalition. {n} of its MPs found {other}, which joins the DAP and PKR in {b}.", { party: { p: "PAS" }, n: moved.length, other: { p: "AMANAH" }, b: { b: "PH" } }) }; } },

  { id: "cabinet15", at: [2015, 7], until: [2016, 3], title: N("The 1MDB affair and the cabinet purge"),
    history: N("July 2015. As reports about the state fund 1MDB fill the news, Prime Minister Najib Razak drops his deputy Muhyiddin Yassin, who had asked for answers in public, and four other ministers on 28 July. Dr Mahathir resigns from UMNO in February 2016."),
    needs: (g) => [C.leadsFed(g, "UMNO"), C.leads(g, "najib", "UMNO"), C.sits(g, "muhyiddin", "UMNO")],
    actor: () => "UMNO",
    choices: [{ id: "purge", hist: true, label: N("Drop the critics from the cabinet"), note: N("History's course: you keep the party in hand, and the men you dropped will found their own.") },
      { id: "inquiry", label: N("Keep them and order a full inquiry"), note: N("The party stays whole. It costs you 40 influence.") }],
    run: (g, ch) => {
      if (ch === "inquiry") { g.s.parties.UMNO.inf = Math.max(0, g.s.parties.UMNO.inf - 40); g.hMood(fedBloc(g), 0.5); return { out: "averted", text: M("The cabinet stays together and an inquiry is promised.") }; }
      g.s.hist.flags.purge15 = 1; g.hMood(fedBloc(g), -2);
      const f = g.s.federal.lead; for (const c of g.codes) if (g.seat(c).cls !== "rural" && g.governs(g.st(c).owner)) { const r = g.rivalIn(c, f); if (r) g.shift(c, r, 2.5, g.st(c).owner); }
      return { parties: ["UMNO"], text: M("The critics are out of the cabinet. The mood turns sharply against the government, most of all in the towns.") }; } },

  { id: "bersatu16", at: [2016, 9], until: [2017, 6], title: N("Bersatu is founded"),
    history: N("September 2016. Muhyiddin Yassin, expelled from UMNO, registers Parti Pribumi Bersatu Malaysia with Dr Mahathir as chairman. In March 2017 it joins Pakatan Harapan, which names Mahathir its candidate for Prime Minister."),
    needs: (g) => [C.flag(g, "purge15", M("The critics were dropped from the cabinet")), C.sits(g, "muhyiddin", "UMNO"), C.absent(g, "BERSATU")],
    run: (g) => {
      g.hNewParty("BERSATU", "Malaysian United Indigenous Party", "Parti Pribumi Bersatu Malaysia", WHO.muhyiddin, N("President"));
      const moved = g.hSplit("UMNO", "BERSATU", { ids: [WHO.muhyiddin], n: 2, where: inStates(g, ["Kedah", "Johor"]), share: 0.55 });
      g.hSeed("BERSATU", "UMNO", 0.16, all(malay(g, 55), inStates(g, ["Kedah", "Johor", "Perak"]))); g.hSeed("BERSATU", "UMNO", 0.07, all(malay(g, 55), (c) => !["Kedah", "Johor", "Perak"].includes(g.seat(c).state)));
      if (g.sc.coalitions.PH || g.s.bornCo.PH) { if (g.s.player !== "BERSATU") g.hJoin("BERSATU", "PH"); } else for (const p of ["PKR", "DAP"]) if (g.has(p) && !g.governs(p)) g.hPact("BERSATU", p);
      return { parties: ["BERSATU", "UMNO"], seats: moved, text: M("{n} UMNO MPs cross to {party}, which eats into UMNO's following in Kedah, Johor and Perak and lines up with the opposition.", { n: moved.length, party: { p: "BERSATU" } }) }; } },

  // ---------------------------------------------------------------- 2018 - 2023
  { id: "hop18", at: [2018, 12], until: [2019, 6], title: N("UMNO MPs cross to Bersatu"),
    history: N("December 2018 to February 2019. Out of power for the first time, UMNO loses more than a dozen MPs, most of whom are accepted into Bersatu despite the misgivings of its partners in Pakatan Harapan."),
    needs: (g) => [C.inFed(g, "BERSATU"), C.outFed(g, "UMNO"), C.holds(g, "UMNO", 20)],
    actor: () => "BERSATU",
    choices: [{ id: "take", hist: true, label: N("Accept the UMNO MPs"), note: N("History's course: ten more seats, and partners who trust you less.") },
      { id: "refuse", label: N("Turn them away"), note: N("Your partners' goodwill rises.") }],
    run: (g, ch) => {
      if (ch === "refuse") { for (const q of ["PKR", "DAP", "AMANAH"]) g.addGoodwill("BERSATU", q, 12); return { out: "averted", text: M("{party} turns the defectors away.", { party: { p: "BERSATU" } }) }; }
      const moved = g.hSplit("UMNO", "BERSATU", { ids: [WHO.mustapa, WHO.hamzah, WHO.masE, WHO.rosol, WHO.latiff, WHO.ikmal, WHO.shabudin], n: Math.min(10, Math.round(g.n("UMNO") * 0.22)), where: malay(g, 60), share: 0.45 });
      for (const q of ["PKR", "DAP", "AMANAH"]) g.addGoodwill("BERSATU", q, -12);
      return { parties: ["BERSATU", "UMNO"], seats: moved, text: M("{n} UMNO MPs cross the floor to {party}.", { n: moved.length, party: { p: "BERSATU" } }) }; } },

  { id: "mn19", at: [2019, 9], until: [2020, 1], title: N("Muafakat Nasional"),
    history: N("14 September 2019. After sixty years as rivals for the Malay vote, UMNO and PAS sign a charter of cooperation in Kuala Lumpur and stop splitting the vote against Pakatan Harapan in by-elections."),
    needs: (g) => [C.outFed(g, "UMNO"), C.outFed(g, "PAS"), C.apart(g, "UMNO", "PAS")],
    actor: (g) => (["UMNO", "PAS"].includes(g.s.player) ? g.s.player : null),
    choices: [{ id: "sign", hist: true, label: N("Sign the charter"), note: N("History's course: one Malay opposition candidate in each seat.") }, { id: "no", label: N("Decline"), note: N("You go on as rivals.") }],
    run: (g, ch) => { if (ch === "no") return { out: "averted", text: M("UMNO and PAS stay rivals.") };
      g.hPact("UMNO", "PAS"); return { parties: ["UMNO", "PAS"], text: M("{a} and {b} sign a pact.", { a: { p: "UMNO" }, b: { p: "PAS" } }) }; } },

  { id: "sheraton", at: [2020, 2], until: [2021, 2], title: N("The Sheraton Move"),
    history: N("23 to 29 February 2020. With no date fixed for Dr Mahathir to hand over to Anwar Ibrahim, Bersatu leaves Pakatan Harapan and Azmin Ali leads ten MPs out of PKR. Mahathir resigns, and on 1 March Muhyiddin Yassin is sworn in at the head of Perikatan Nasional with UMNO and PAS. Johor, Melaka, Perak and Kedah change hands in the weeks that follow."),
    needs: (g) => [C.leadsFed(g, "BERSATU"), C.same(g, "BERSATU", "PKR"),
      C.flag(g, "handover", M("No date has been fixed for the handover to {name}", { name: nm("anwar") }), false),
      C.sits(g, "azmin", "PKR"),
      [M("Bersatu, UMNO, PAS and {name}'s group would together hold more than half the seats", { name: nm("azmin") }), g.sheratonCount() * 2 > g.codes.length]],
    actor: (g) => (g.s.player === "PKR" ? "PKR" : "BERSATU"),
    choices: (g) => (g.s.player === "PKR"
      ? [{ id: "move", hist: true, label: N("Stand firm on the succession"), note: N("History's course: Bersatu and Azmin's group walk out, and the government falls.") },
        { id: "peace", label: N("Make peace with Azmin Ali"), note: N("Costs 60 influence. He stays, and the plotters lack the numbers.") }]
      : [{ id: "move", hist: true, label: N("Leave Pakatan Harapan"), note: N("History's course: a new government with UMNO and PAS, born without an election.") },
        { id: "handover", label: N("Fix the date and hand over to Anwar Ibrahim"), note: N("PKR takes the premiership. The coalition, and its mandate, survive.") }]),
    run: (g, ch) => {
      if (ch === "peace") {
        if (g.s.parties.PKR.inf < 60) ch = "move";
        else { g.s.parties.PKR.inf -= 60; g.s.hist.flags.azminPeace = 1; const c = g.sitting(WHO.azmin, "PKR"); if (c) g.s.loy[g.st(c).mp] = 90;
          return { out: "averted", parties: ["PKR"], text: M("{name} is reconciled with his party. Without his MPs there is no majority for a new government.", { name: nm("azmin") }) }; }
      }
      if (ch === "handover") { g.s.hist.flags.handover = 1; const f = g.s.federal; const ps = [f.lead, ...f.partners].filter((p) => p !== "PKR"); g.s.federal = { lead: "PKR", partners: ps }; g.s.govChange = g.s.turn; g.hMood(fedBloc(g), 1);
        return { out: "averted", parties: ["PKR", "BERSATU"], text: M("{name} is sworn in as Prime Minister. Pakatan Harapan stays in office.", { name: nm("anwar") }) }; }
      const ph = g.blocOf("PKR");
      g.hLeave("BERSATU");
      const moved = g.hSplit("PKR", "BERSATU", { ids: [WHO.azmin, WHO.zuraida, WHO.saifuddin, WHO.kamarudin, WHO.mansor, WHO.rashid, WHO.santhara], n: 0, share: 0.45 });
      if (g.sitting(WHO.muhyiddin, "BERSATU")) g.hLeader("BERSATU", WHO.muhyiddin, N("President"));
      g.hJoin("BERSATU", "PN", "Perikatan Nasional", "Perikatan Nasional");
      if (g.has("PAS") && !g.governs("PAS")) g.hJoin("PAS", "PN");
      if (g.has("UMNO")) g.hPact("BERSATU", "UMNO");
      const gov = g.hGov("BERSATU"); g.hStates();
      g.hMood("PN", -1.5); g.hMood(ph, 1); g.s.hist.flags.sheraton = 1;
      return { parties: ["BERSATU", "PKR", "UMNO", "PAS"], seats: moved, gov,
        text: gov.changed || gov.lead === "BERSATU" ? M("{party} leaves Pakatan Harapan with {n} PKR MPs and forms a new government with UMNO and PAS: {have} of {total} seats.", { party: { p: "BERSATU" }, n: moved.length, have: gov.n, total: g.codes.length })
          : M("{party} leaves Pakatan Harapan with {n} PKR MPs, but nobody commands a majority.", { party: { p: "BERSATU" }, n: moved.length }) }; } },

  { id: "umno21", at: [2021, 8], until: [2022, 6], title: N("UMNO takes back the premiership"),
    history: N("August 2021. Fifteen UMNO MPs withdraw their support from Muhyiddin Yassin, who resigns on the 16th. Ismail Sabri Yaakob of UMNO becomes the ninth Prime Minister on the 21st, the third in one Parliament."),
    needs: (g) => [C.leadsFed(g, "BERSATU"), C.inFed(g, "UMNO"), [M("{a} holds more seats than {b}", { a: { p: "UMNO" }, b: { p: "BERSATU" } }), g.n("UMNO") > g.n("BERSATU")],
      [M("The government has been in office for at least a year"), g.s.turn - (g.s.govChange ?? 0) >= 12]],
    actor: (g) => (g.s.player === "BERSATU" ? "BERSATU" : "UMNO"),
    choices: (g) => (g.s.player === "BERSATU"
      ? [{ id: "fall", hist: true, label: N("Refuse UMNO's demands"), note: N("History's course: UMNO withdraws, and takes the premiership.") },
        { id: "deal", label: N("Offer UMNO the deputy premiership"), note: N("Costs 50 influence. You stay Prime Minister.") }]
      : [{ id: "fall", hist: true, label: N("Withdraw support and take the premiership"), note: N("History's course: UMNO leads the government again.") },
        { id: "wait", label: N("Wait for the general election"), note: N("The government carries on as it is.") }]),
    run: (g, ch) => {
      if (ch === "deal" && g.s.parties.BERSATU.inf >= 50) { g.s.parties.BERSATU.inf -= 50; return { out: "averted", text: M("UMNO is bought off with the deputy premiership.") }; }
      if (ch === "wait") return { out: "averted", text: M("UMNO stays in the government and bides its time.") };
      const f = g.s.federal; g.s.federal = { lead: "UMNO", partners: [f.lead, ...f.partners].filter((p) => p !== "UMNO") }; g.s.govChange = g.s.turn;
      return { parties: ["UMNO", "BERSATU"], text: M("{party} withdraws its support and takes over the government, with the same partners.", { party: { p: "UMNO" } }) }; } },

  { id: "antihop22", at: [2022, 10], until: [2022, 12], title: N("The anti-hopping law"),
    history: N("5 October 2022. After three governments in one Parliament, a constitutional amendment takes effect: an MP who quits the party he or she was elected for loses the seat. Whole parties may still change sides."),
    needs: () => [],
    run: () => ({ text: M("From now on an MP who changes party loses the seat. Parties can still be drawn out of their coalitions.") }) },

  { id: "greenwave23", at: [2023, 8], until: [2023, 12], title: N("The green wave"),
    history: N("12 August 2023. Six states vote on one day. Perikatan Nasional sweeps Kedah, Kelantan and Terengganu and makes deep inroads into Malay seats in Selangor and Penang, while Pakatan Harapan and the Barisan Nasional hold Selangor, Penang and Negeri Sembilan."),
    needs: (g) => [C.exists(g, "PAS"), C.outFed(g, "PAS"), C.inFed(g, "UMNO"), C.apart(g, "UMNO", "PAS")],
    run: (g) => { const where = all(malay(g, 65), inStates(g, ["Kedah", "Kelantan", "Terengganu", "Pulau Pinang", "Selangor", "Negeri Sembilan"])); let n = 0;
      for (const c of g.codes) if (where(c) && (g.st(c).sup.UMNO || 0) > 4) { const to = (g.st(c).sup.BERSATU || 0) > (g.st(c).sup.PAS || 0) ? "BERSATU" : "PAS"; g.shift(c, to, (g.st(c).sup.UMNO || 0) * 0.18, "UMNO"); n++; }
      g.hMood(g.blocOf("PAS"), 1.2);
      return { parties: ["PAS", "UMNO"], text: M("In {n} Malay-majority seats of the six states, a sixth of UMNO's voters move to Perikatan Nasional.", { n }) }; } },
];
export const EVENT = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
