// Game engine: state, monthly turn, campaigns, elections and AI. No DOM, runs under Node for tests.
import {
  UNITS, MAX_UNITS_PER_SEAT, DEV_MAX, devCost, COST, ELECTION_CYCLE, FLIP_MARGIN, recruitable, seatBaseIncome,
  armyPower, tigerRoar, unitPower, partyFit, MONTHS, DEV_EN, PARTY_BASE_INCOME, MANIFESTOS, PARTY_MANIFESTO, DEPOSIT, DEPOSIT_SHARE,
  DIVISION_ORDERS, GROUND, DIVISION_RESERVE, JELAJAH_NEGERI, CAMPAIGN, AID, maxActionPoints, PARTY_LOYALTY, PARTY_LOYALTY_DEFAULT,
} from "./rules.js";
import { terrainOf, relOf, EVENTS, EVENT } from "./history.js";
import { ISSUES, ISSUE, SILENT } from "./issues.js";

// Messages are stored as { k: English text with {placeholders}, v: values } and put into the player's
// language when shown (js/i18n.js). Values may be { p: party }, { b: bloc }, { st: state }, { u: unit }, { dev: k }.
const M = (k, v) => ({ k, v });
const N = (s) => s;      // marks a label that the interface translates

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const FT = (state) => state.startsWith("W.P.");

export class Game {
  // scenario: data/scenarios/GE-xx.json, map: data/maps/<delim>.json
  constructor(scenario, map, saved = null, opts = {}) {
    this.sc = scenario;
    this.map = map;
    this.codes = Object.keys(scenario.seats).sort();
    this.adj = {};
    for (const s of map.seats) this.adj[s.code] = s.adj.filter((c) => scenario.seats[c]);
    this.states = [...new Set(this.codes.map((c) => scenario.seats[c].state))];
    this.stateSeats = {};
    for (const c of this.codes) (this.stateSeats[scenario.seats[c].state] ||= []).push(c);
    for (const c of this.codes) scenario.seats[c].code = c;
    this._stats = new Map();
    if (saved) { this.s = saved; this.migrate(); Object.assign(scenario.parties, this.s.born); Object.assign(scenario.coalitions, this.s.bornCo); }
    else this.init(opts);
    this.rng = mulberry32(this.s.seed + this.s.turn * 7919);
  }

  // ------------------------------------------------------------ setup
  // bring a save from an earlier version up to date
  migrate() {
    const s = this.s, t = s.turn, half = ELECTION_CYCLE / 2;
    s.nextNat ??= (Math.floor(t / ELECTION_CYCLE) + 1) * ELECTION_CYCLE;
    s.nextState ??= Math.max(0, Math.floor((t - half) / ELECTION_CYCLE) + 1) * ELECTION_CYCLE + half;
    s.rules ??= "classic"; s.prk ??= null; s.cool ??= {}; s.dissolved ??= false; s.camp ??= null; s.goodwill ??= {};
    for (const [p, P] of Object.entries(s.parties)) P.manifesto ??= PARTY_MANIFESTO[p] || "sara";
    // games begun before history mode existed carry on as free play
    s.mode ??= "free"; s.hist ??= { done: {}, flags: {} }; s.leaders ??= {}; s.born ??= {}; s.bornCo ??= {}; s.frozen ??= 0; s.pending ??= null; s.issue ??= null; s.issues ??= {};
  }
  init({ player, difficulty = 1, seed = 12345, rules = "classic", mode = "history", step = 1 }) {
    const sc = this.sc;
    const [y, m] = sc.date.split("-").map(Number);
    const s = (this.s = {
      v: 1, scenario: sc.id, seed, turn: 0, year0: y, month0: m - 1, player, difficulty,
      parties: {}, bloc: {}, pacts: [], seats: {}, extra: [], loy: {}, used: {},
      stateGov: {}, federal: null, log: [], uid: 1, won: null, lost: false, lastNational: null, attacks: {}, mood: {},
      // "classic": a seat falls as soon as turun padang leaves you far enough ahead. "real": seats change hands only at
      // elections, at by-elections and when an MP crosses the floor.
      rules, nextNat: ELECTION_CYCLE, nextState: ELECTION_CYCLE / 2, dissolved: false, prk: null, cool: {}, goodwill: {},
      // "history": real events fire when their conditions are met, politicians keep their real bonds and rivalries, and each
      // party's flag travels only as far as it really does. "free": none of that.
      mode, step, hist: { done: {}, flags: {} }, leaders: {}, born: {}, bornCo: {}, frozen: 0, pending: null, issue: null, issues: {},
    });
    const rng = mulberry32(seed);
    for (const [p, meta] of Object.entries(sc.parties)) {
      s.bloc[p] = meta.coal === "ALONE" ? p : meta.coal;
      s.parties[p] = { funds: 0, inf: 20, ap: 0, seats0: meta.won, manifesto: PARTY_MANIFESTO[p] || "sara" };
    }
    s.pacts = (sc.pacts || []).map((x) => x.slice());
    // state-wide vote totals, for seeding support where a seat was uncontested
    const stateVotes = {};
    for (const c of this.codes) {
      const seat = sc.seats[c];
      for (const r of seat.res) ((stateVotes[seat.state] ||= {})[r[1]] = (stateVotes[seat.state][r[1]] || 0) + r[2]);
    }
    for (const c of this.codes) {
      const seat = sc.seats[c];
      const win = seat.res.find((r) => r[4]) || seat.res[0];
      const sup = {};
      const total = seat.res.reduce((a, r) => a + r[3], 0);
      if (seat.res.length > 1 && total > 0) {
        for (const r of seat.res) sup[r[1]] = (sup[r[1]] || 0) + (r[3] * 100) / total;
      } else {
        sup[win[1]] = 72;
        const rivals = Object.entries(stateVotes[seat.state] || {})
          .filter(([p]) => p !== "BEBAS" && !this.allied(p, win[1])).sort((a, b) => b[1] - a[1]).slice(0, 2);
        if (rivals.length === 2) { sup[rivals[0][0]] = 18; sup[rivals[1][0]] = 10; }
        else if (rivals.length === 1) sup[rivals[0][0]] = 28;
        else sup[win[1]] = 100;
      }
      const lvl = { urban: 2, semi: 1, rural: 0 }[seat.cls];
      s.seats[c] = { owner: win[1], mp: win[0], sup, base: { ...sup }, dev: [lvl, lvl, 1], units: [], rec: 0 };
      s.used[win[0]] = c;
    }
    for (const p of Object.keys(s.parties)) s.parties[p].funds = 200 + 20 * this.seatsOf(p).length;
    // starting machinery: one unit everywhere, a second in marginal seats, three at the stronghold
    for (const c of this.codes) {
      const st = s.seats[c], seat = sc.seats[c];
      const res = seat.res;
      const margin = res.length > 1 ? res[0][3] - res[1][3] : 40;
      const n = margin < 12 ? 2 : 1;
      for (let k = 0; k < n; k++) this.addUnit(c, st.owner, this.bestUnitType(c, st.owner, rng, k));
    }
    for (const p of Object.keys(s.parties)) {
      const hq = this.strongholdOf(p);
      if (hq) for (let k = 0; k < 2; k++) this.addUnit(hq, p, this.bestUnitType(hq, p, rng, k + 1));
    }
    for (const [state, g] of Object.entries(sc.stateGov)) {
      if (g.federal) continue;
      s.stateGov[state] = { lead: g.lead, partners: (g.partners || []).slice() };
    }
    const fedLead = sc.federal.lead;
    s.federal = { lead: fedLead, partners: Object.keys(s.parties).filter((p) => p !== fedLead && this.allied(p, fedLead) && this.seatsOf(p).length) };
    this.beginMonth(true);
    this.log("info", M("The results of the {year} general election are in. {pm} heads the federal government.", { year: sc.year, pm: { pm: sc.id, f: sc.federal.pm } }));
  }

  // ------------------------------------------------------------ lookups
  person(i) { return i < this.sc.people.length ? this.rowToPerson(this.sc.people[i], i) : this.s.extra[i - this.sc.people.length]; }
  rowToPerson(r, i) { return { idx: i, id: r[0], ballot: r[1], name: r[2], sex: r[3], eth: r[4], age: r[5], wins: r[6], runs: r[7] }; }
  ageNow(p) { return p.age == null ? null : p.age + Math.floor(this.s.turn / 12); }
  stats(i) {
    if (this._stats.has(i)) return this._stats.get(i);
    const p = this.person(i);
    const h = hashStr(p.id);
    let pct = 45, party = null;
    if (i < this.sc.people.length) {
      for (const c of this.codes) { const r = this.sc.seats[c].res.find((x) => x[0] === i); if (r) { pct = r[3] || 45; party = r[1]; break; } }
    }
    // researched MPs (scripts/build_traits.py): charisma, administration and strategy from the documented
    // record; for the others a formula from their election record, kept below the well-known figures
    const t = i < this.sc.people.length ? this.sc.traits?.[i] : null;
    const base = PARTY_LOYALTY[party] ?? PARTY_LOYALTY_DEFAULT;
    const st = {
      kar: t?.[0] ?? Math.round(clamp(38 + (h % 22) + (Math.min(pct, 80) - 45) * 0.4 + Math.min(p.wins, 5) * 2, 25, 68)),
      pen: t?.[1] ?? Math.round(clamp(36 + ((h >>> 5) % 18) + Math.min(p.wins, 5) * 2 + ((p.age || 45) > 50 ? 3 : 0), 25, 64)),
      str: t?.[2] ?? Math.round(clamp(36 + ((h >>> 10) % 22) + Math.min(p.runs, 6) * 1.5, 25, 66)),
      loy0: Math.round(clamp(base + 4 + (t?.[3] ?? 0) + Math.min(p.wins, 6) * 1.5 + ((h >>> 15) % 13) - 6, 15, 98)),
    };
    // a party's leader does not cross the floor; an unresearched leader is still the party's best-known face
    if (this.leaderSet().has(i)) { if (!t?.[0]) { st.kar = Math.min(99, st.kar + 12); st.str = Math.min(99, st.str + 8); } st.loy0 = 99; }
    this._stats.set(i, st);
    return st;
  }
  leaderRow(p) { return this.s.leaders[p] || this.sc.parties[p]?.leader || null; }
  leaderSet() { return (this._leaders ||= new Set(Object.keys(this.sc.parties).map((p) => this.leaderRow(p)?.[0]).filter((i) => i != null))); }
  loyaltyRaw(i) { return this.s.loy[i] ?? this.stats(i).loy0; }
  // in history mode an MP's loyalty also depends on how he or she stands with the party's leader
  loyalty(i) { const v = this.loyaltyRaw(i); return this.s.mode === "history" ? clamp(v + this.bond(i), 5, 99) : v; }
  bond(i) {
    const c = this.s.used[i]; if (c === undefined) return 0;
    const L = this.leaderRow(this.s.seats[c].owner); if (!L || L[0] === i) return 0;
    const r = this.rel(i, L[0]);
    return r === "rival" ? -18 : r ? 10 : 0;
  }
  rel(i, j) { if (this.s.mode !== "history" || i == null || j == null) return null; return relOf(this.person(i)?.id, this.person(j)?.id, this.year()); }
  // how the leaders of two parties stand with each other: -1 rivals, 1 friends or family, 0 nothing known
  leaderTie(p, q) { const a = this.leaderOf(p), b = this.leaderOf(q); if (!a || !b) return 0; const r = this.rel(a.i, b.i); return r === "rival" ? -1 : r ? 1 : 0; }
  hist() { return this.s.mode === "history"; }
  terrain(p, c) { return this.s.mode === "history" ? terrainOf(p, this.sc.seats[c]) : { mult: 1, cap: 100, grade: 0, fit: 1 }; }
  seat(c) { return this.sc.seats[c]; }
  st(c) { return this.s.seats[c]; }
  blocOf(p) { return this.s.bloc[p] || p; }
  blocName(b) { return this.sc.coalitions[b]?.en || this.sc.parties[b]?.en || b; }
  allied(a, b) {
    if (a === b) return true;
    if (a === "BEBAS" || b === "BEBAS") return false;
    const x = this.blocOf(a), y = this.blocOf(b);
    if (x === y) return true;
    return this.s.pacts.some(([p, q]) => (p === x && q === y) || (p === y && q === x) || (p === a && q === b) || (p === b && q === a)
      || (p === x && q === b) || (p === b && q === x) || (p === a && q === y) || (p === y && q === a));
  }
  seatsOf(p) { return this.codes.filter((c) => this.s.seats[c].owner === p); }
  seatCounts() { const n = {}; for (const c of this.codes) n[this.s.seats[c].owner] = (n[this.s.seats[c].owner] || 0) + 1; return n; }
  unitsOf(p) { const out = []; for (const c of this.codes) for (const u of this.s.seats[c].units) if (u.p === p) out.push({ ...u, seat: c }); return out; }
  strongholdOf(p) {
    let best = null, bv = -1;
    for (const c of this.seatsOf(p)) { const v = (this.s.seats[c].sup[p] || 0) + this.stats(this.s.seats[c].mp).kar * 0.3; if (v > bv) { bv = v; best = c; } }
    return best;
  }
  // The party's leader: the real leader on polling day while they sit in Parliament for the party
  // (or, if they lost their seat, until the next general election); after that, the most senior MP.
  leaderOf(p) {
    const L = this.leaderRow(p);
    if (L) {
      const c = this.s.used[L[0]];
      const seated = c !== undefined && this.s.seats[c].owner === p && this.s.seats[c].mp === L[0];
      if (seated || (c === undefined && !this.s.lastNational)) return { i: L[0], title: L[1], seat: seated ? c : null, real: true };
    }
    const i = this.seniorMP(p);
    return i === null ? null : { i, title: N("Most senior MP"), seat: this.s.used[i] ?? null, real: false };
  }
  seniorMP(p) {
    let best = null, bv = -1;
    for (const c of this.seatsOf(p)) { const i = this.s.seats[c].mp; const per = this.person(i); const v = per.wins * 100 + this.stats(i).kar; if (v > bv) { bv = v; best = i; } }
    return best;
  }
  // months the calendar moves on each turn (1, 2 or 3); polling and nomination days still land on their month
  get step() { return this.s.step || 1; }
  setStep(n) { this.s.step = Math.max(1, Math.min(3, Math.round(n) || 1)); }
  year() { return this.s.year0 + Math.floor((this.s.month0 + this.s.turn) / 12); }
  month() { return (this.s.month0 + this.s.turn) % 12; }
  dateLabel(t = this.s.turn) { const k = this.s.month0 + t; return `${MONTHS[k % 12]} ${this.s.year0 + Math.floor(k / 12)}`; }
  antiHop() { return this.year() > 2022 || (this.year() === 2022 && this.month() >= 9); }
  inGov(p, c) {
    const state = this.seat(c).state;
    const g = FT(state) ? this.s.federal : this.s.stateGov[state];
    const f = this.s.federal;
    return (g && (g.lead === p || g.partners.includes(p))) || f.lead === p || f.partners.includes(p);
  }
  govOf(state) { return FT(state) ? this.s.federal : this.s.stateGov[state]; }
  nextElection() {
    const s = this.s, t = s.turn;
    return s.nextState < s.nextNat ? { type: "state", turn: s.nextState, in: s.nextState - t }
      : { type: "national", turn: s.nextNat, in: s.nextNat - t, called: !!s.dissolved };
  }
  manifestoBonus(p, c) {
    const m = MANIFESTOS[this.s.parties[p]?.manifesto];
    if (!m) return 0;
    const f = this.s.federal;
    return m.bonus(this.seat(c), f.lead === p || f.partners.includes(p));
  }
  log(type, text, extra = {}) { this.s.log.push({ t: this.s.turn, type, text, ...extra }); if (this.s.log.length > 400) this.s.log.splice(0, 100); }

  // ------------------------------------------------------------ units & support
  addUnit(c, p, type) { const u = { id: this.s.uid++, p, type, str: 100, xp: 0, moved: false }; this.s.seats[c].units.push(u); return u; }
  bestUnitType(c, p, rng = this.rng, variety = 0) {
    const seat = this.seat(c);
    const list = recruitable(seat, this.year(), p, this.s.federal ? this.inGov(p, c) : true)
      .map((t) => ({ t, v: unitPower({ type: t, str: 100 }, seat, p) / Math.sqrt(UNITS[t].cost) * (1 + (UNITS[t].defBonus || 0) * 0.5) }))
      .sort((a, b) => b.v - a.v);
    return list[Math.min(list.length - 1, Math.floor(rng() * Math.min(3, list.length) + variety * 0.5) % list.length)].t;
  }
  // move support points to `to`, taken from `from` (or from everyone else in proportion)
  shift(c, to, pts, from = null) {
    const sup = this.s.seats[c].sup;
    if (pts <= 0) return 0;
    sup[to] = sup[to] || 0;
    if (this.s.mode === "history" && to !== "BEBAS") {
      const room = Math.max(0, terrainOf(to, this.sc.seats[c]).cap - sup[to]);
      if (pts > room) pts = room + (pts - room) * 0.25;
    }
    let moved = 0;
    if (from && sup[from] > 0) {
      moved = Math.min(pts, sup[from] - 0.5 > 0 ? sup[from] - 0.5 : 0);
      sup[from] -= moved;
    } else {
      const others = Object.keys(sup).filter((p) => p !== to && sup[p] > 0);
      const tot = others.reduce((a, p) => a + sup[p], 0);
      if (tot <= 0) return 0;
      moved = Math.min(pts, tot * 0.9);
      for (const p of others) sup[p] -= (moved * sup[p]) / tot;
    }
    sup[to] += moved;
    return moved;
  }
  // take support away from `from` and hand it to everyone else in proportion
  shiftAway(c, from, pts) {
    const sup = this.s.seats[c].sup;
    const have = sup[from] || 0;
    const others = Object.keys(sup).filter((p) => p !== from && sup[p] > 0.5);
    const tot = others.reduce((a, p) => a + sup[p], 0);
    if (have <= 1 || tot <= 0 || pts <= 0) return 0;
    const moved = Math.min(pts, have - 1);
    sup[from] -= moved;
    for (const p of others) sup[p] += (moved * sup[p]) / tot;
    return moved;
  }
  gauss() { return (this.rng() + this.rng() + this.rng() + this.rng() - 2) * 1.73; }
  // The national mood: every bloc's popularity wanders from month to month, and governing wears it down.
  stepMood() {
    const s = this.s;
    const blocs = new Set(Object.keys(this.seatCounts()).filter((p) => p !== "BEBAS").map((p) => this.blocOf(p)));
    for (const p of Object.keys(s.parties)) if (p !== "BEBAS" && this.sc.parties[p].ran >= 5) blocs.add(this.blocOf(p));
    const fedBlocs = new Set([s.federal.lead, ...s.federal.partners].map((p) => this.blocOf(p)));
    for (const b of blocs) {
      let m = s.mood[b] || 0;
      m += this.gauss() * 0.7 - m * 0.05 - (fedBlocs.has(b) ? 0.09 : 0);
      s.mood[b] = clamp(m, -8, 8);
    }
    for (const b of Object.keys(s.mood)) if (!blocs.has(b)) delete s.mood[b];
    this.centreMood();
  }
  // The mood is relative: one coalition's gain is the others' loss.
  centreMood() {
    const m = this.s.mood, ks = Object.keys(m);
    if (ks.length < 2) return;
    const mean = ks.reduce((a, b) => a + m[b], 0) / ks.length;
    for (const b of ks) m[b] = clamp(m[b] - mean, -8, 8);
  }
  topOfBloc(c, b) {
    const sup = this.s.seats[c].sup;
    let best = null, bv = 2;
    for (const [p, v] of Object.entries(sup)) if (p !== "BEBAS" && this.blocOf(p) === b && v > bv) { bv = v; best = p; }
    return best;
  }
  lead(c, p) { const sup = this.s.seats[c].sup; return (sup[p] || 0) - (sup[this.s.seats[c].owner] || 0); }

  // ------------------------------------------------------------ economy
  seatIncome(c) { const st = this.s.seats[c]; return seatBaseIncome(this.seat(c)) * (1 + 0.3 * st.dev[0]) * (1 + (this.stats(st.mp).pen - 50) / 250); }
  income(p) {
    const s = this.s;
    let seats = 0, units = 0, upkeep = 0, stateShare = 0, fedShare = 0;
    for (const c of this.codes) {
      const st = s.seats[c];
      if (st.owner === p) seats += this.seatIncome(c);
      for (const u of st.units) if (u.p === p) { upkeep += UNITS[u.type].upkeep; units += UNITS[u.type].income || 0; }
    }
    let fedPool = 0;
    const pools = {};
    for (const c of this.codes) {
      const b = seatBaseIncome(this.seat(c));
      fedPool += b * 0.12;
      const state = this.seat(c).state;
      if (FT(state)) fedPool += b * 0.3; else pools[state] = (pools[state] || 0) + b * 0.3;
    }
    for (const [state, pool] of Object.entries(pools)) {
      const g = s.stateGov[state];
      if (!g) continue;
      if (g.lead === p) stateShare += pool * (g.partners.length ? 0.7 : 1);
      else if (g.partners.includes(p)) stateShare += (pool * 0.3) / g.partners.length;
    }
    const f = s.federal;
    if (f.lead === p) fedShare = fedPool * (f.partners.length ? 0.6 : 1);
    else if (f.partners.includes(p)) fedShare = (fedPool * 0.4) / f.partners.length;
    const diff = p === s.player ? 1 : [0.85, 1, 1.2][s.difficulty] || 1;
    const base = seats > 0 || upkeep > 0 ? PARTY_BASE_INCOME : 0;
    const gross = (base + seats + units + stateShare + fedShare) * diff;
    return { base, seats, units, state: stateShare, federal: fedShare, upkeep, net: gross - upkeep };
  }
  maxAP(p) { return maxActionPoints(this.seatsOf(p).length); }
  // the standing order of the divisions in one state (the player's choice; computer-run parties do groundwork)
  orderFor(p, state) { return (p === this.s.player && this.s.parties[p].orders?.[state]) || "kerja"; }
  setOrder(p, state, id) {
    if (!DIVISION_ORDERS[id]) return { ok: false, msg: M("No such order.") };
    const P = this.s.parties[p];
    P.orders ||= {};
    for (const st of state === "*" ? [...new Set(this.seatsOf(p).map((c) => this.seat(c).state))] : [state]) P.orders[st] = id;
    return { ok: true };
  }
  // Every seat a party holds works by itself each month. Returns what the divisions did.
  divisionWork(p) {
    const s = this.s, P = s.parties[p], out = { kerja: 0, bina: 0, jentera: 0, pertahan: 0, rehat: 0, spent: 0 };
    let budget = Math.max(0, (P.funds - DIVISION_RESERVE) * 0.5);
    const mine = this.seatsOf(p).sort((a, b) => this.seat(a).state.localeCompare(this.seat(b).state) || a.localeCompare(b));
    for (const c of mine) {
      const st = this.st(c);
      let o = this.orderFor(p, this.seat(c).state);
      if (o === "bina") {
        const k = [0, 1, 2].filter((x) => st.dev[x] < DEV_MAX).sort((a, b) => st.dev[a] - st.dev[b])[0];
        const cost = k === undefined ? Infinity : this.developCost(p, c, k);
        if (cost <= budget) { st.dev[k]++; if (k === 2) this.shift(c, p, 1.5); P.funds -= cost; budget -= cost; out.spent += cost; out.bina++; continue; }
        o = "kerja";      // nothing left to build, or no money: the division goes back to groundwork
      }
      if (o === "jentera") {
        const ok = this.hostileNeighbours(p, c).length && st.units.filter((u) => u.p === p).length < 2 && !st.rec;
        const type = ok ? this.bestUnitType(c, p) : null, cost = type ? UNITS[type].cost : Infinity;
        if (cost <= budget) { st.rec++; this.addUnit(c, p, type); P.funds -= cost; budget -= cost; out.spent += cost; out.jentera++; continue; }
        o = "kerja";
      }
      if (o === "pertahan") { for (const u of st.units) if (u.p === p) u.str = 100; out.pertahan++; continue; }
      if (o === "rehat") { out.rehat++; continue; }
      st.ground = Math.min(GROUND.cap, (st.ground || 0) + GROUND.perMonth + this.stats(st.mp).kar * GROUND.karBonus);
      out.kerja++;
    }
    return out;
  }
  // Jelajah negeri: the leadership tours one state; every seat there where the party has a following feels it.
  jelajahNegeriWait(p, state) { const last = this.s.cool[`jn:${p}:${state}`]; return last === undefined ? 0 : Math.max(0, last + JELAJAH_NEGERI.cooldown - this.s.turn); }
  jelajahNegeri(p, state) {
    const P = this.s.parties[p];
    const wait = this.jelajahNegeriWait(p, state);
    if (wait) return { ok: false, msg: M("The leadership toured {st} recently. Again in {n} months.", { st: { st: state }, n: wait }) };
    if (P.inf < JELAJAH_NEGERI.inf) return { ok: false, msg: M("Not enough influence (need {n}).", { n: JELAJAH_NEGERI.inf }) };
    const err = this.can(p, JELAJAH_NEGERI.ap, 0);
    if (err) return { ok: false, msg: err };
    const seats = this.stateSeats[state].filter((c) => (this.st(c).sup[p] || 0) >= 2 || this.st(c).owner === p);
    if (!seats.length) return { ok: false, msg: M("{party} has no following in {st} to rally.", { party: { p }, st: { st: state } }) };
    P.inf -= JELAJAH_NEGERI.inf; P.ap -= JELAJAH_NEGERI.ap;
    this.s.cool[`jn:${p}:${state}`] = this.s.turn;
    const ld = this.leaderOf(p), kar = ld ? this.stats(ld.i).kar : 50;
    let total = 0;
    for (const c of seats) total += this.shift(c, p, (0.6 + kar / 120) * (0.85 + this.rng() * 0.3));
    this.log("info", M("{party} takes its leaders on a jelajah through {st}: support rises in {n} seats.", { party: { p }, st: { st: state }, n: seats.length }), { parties: [p] });
    return { ok: true, seats: seats.length, gain: total, msg: M("Jelajah {st}: support rises in {n} seats.", { st: { st: state }, n: seats.length }) };
  }

  beginMonth(first = false) {
    const s = this.s;
    for (const p of Object.keys(s.parties)) {
      const P = s.parties[p];
      const n = this.seatsOf(p).length;
      P.ap = n || this.unitsOf(p).length ? this.maxAP(p) : 0;
      if (first) continue;
      const inc = this.income(p);
      P.funds += inc.net;
      P.inf += 1 + n * 0.15 + (s.federal.lead === p ? 6 : s.federal.partners.includes(p) ? 2 : 0)
        + Object.values(s.stateGov).filter((g) => g.lead === p).length * 2;
      P.inf = Math.min(P.inf, 400);
      if (P.funds < 0) {
        const mine = this.unitsOf(p);
        if (mine.length) {
          const u = mine[Math.floor(this.rng() * mine.length)];
          this.damage(u.seat, u.id, 30);
          // a computer-run party that cannot pay its way stands a unit down rather than sink further
          if (p !== s.player && inc.net < 0) {
            const w = mine.slice().sort((a, b) => a.str - b.str)[0], list = s.seats[w.seat].units, k = list.findIndex((x) => x.id === w.id);
            if (k >= 0 && list.length > 1) list.splice(k, 1);
          }
          if (p === s.player) this.log("warn", M("The party is in debt: unpaid volunteers are drifting away."));
        }
        P.funds = Math.max(P.funds, -200);
      }
    }
    for (const c of this.codes) { const st = s.seats[c]; st.rec = 0; for (const u of st.units) { u.moved = false; if (u.str < 100) u.str = Math.min(100, u.str + 6 + 2 * st.dev[1]); } }
  }
  damage(c, id, pts) {
    const st = this.s.seats[c];
    const u = st.units.find((x) => x.id === id);
    if (!u) return;
    u.str -= pts;
    if (u.str <= 12) st.units.splice(st.units.indexOf(u), 1);
  }

  // ------------------------------------------------------------ player / AI actions
  can(p, ap = 1, funds = 0) {
    const P = this.s.parties[p];
    if (P.ap < ap) return M("No action points left this month.");
    if (P.funds < funds) return M("Not enough funds (need RM{n}k).", { n: Math.round(funds) });
    return null;
  }
  pay(p, ap, funds) { const P = this.s.parties[p]; P.ap -= ap; P.funds -= funds; }

  develop(p, c, k) {
    const st = this.st(c);
    if (st.owner !== p) return { ok: false, msg: M("You can only develop seats you hold.") };
    if (st.dev[k] >= DEV_MAX) return { ok: false, msg: M("Already fully developed.") };
    const cost = Math.round(devCost(st.dev[k]) * (1 - (this.stats(st.mp).pen - 50) / 300) * (this.inGov(p, c) ? 0.85 : 1));
    const err = this.can(p, 1, cost);
    if (err) return { ok: false, msg: err };
    this.pay(p, 1, cost);
    st.dev[k]++;
    if (k === 2) this.shift(c, p, 1.5);
    return { ok: true, cost, msg: M("{dev} in {seat} raised to level {n}.", { dev: { dev: k }, seat: this.seat(c).name, n: st.dev[k] }) };
  }
  developCost(p, c, k) { const st = this.st(c); return Math.round(devCost(st.dev[k]) * (1 - (this.stats(st.mp).pen - 50) / 300) * (this.inGov(p, c) ? 0.85 : 1)); }

  recruit(p, c, type) {
    const st = this.st(c), seat = this.seat(c);
    if (st.owner !== p) return { ok: false, msg: M("You can only recruit in seats you hold.") };
    if (!recruitable(seat, this.year(), p, this.inGov(p, c)).includes(type)) return { ok: false, msg: M("That machinery cannot be raised here.") };
    if (st.units.filter((u) => u.p === p).length >= MAX_UNITS_PER_SEAT) return { ok: false, msg: M("A seat can hold at most {n} of your units.", { n: MAX_UNITS_PER_SEAT }) };
    if (st.rec >= 1 + (st.dev[1] >= 3 ? 1 : 0)) return { ok: false, msg: M("This seat has already recruited this month.") };
    const err = this.can(p, 1, UNITS[type].cost);
    if (err) return { ok: false, msg: err };
    this.pay(p, 1, UNITS[type].cost);
    st.rec++;
    const u = this.addUnit(c, p, type);
    u.moved = true;
    return { ok: true, unit: u, msg: M("{unit} raised in {seat}.", { unit: { u: type, w: p, y: this.year() }, seat: seat.name }) };
  }

  move(p, from, to, ids) {
    if (!this.adj[from].includes(to)) return { ok: false, msg: M("Not a neighbouring seat.") };
    if (!this.allied(p, this.st(to).owner)) return { ok: false, msg: this.s.camp ? M("You can only station units in friendly seats. Use Campaign to enter a rival seat.") : M("You can only station units in friendly seats. Go turun padang to enter a rival seat.") };
    const src = this.st(from), dst = this.st(to);
    const units = src.units.filter((u) => u.p === p && ids.includes(u.id) && !u.moved);
    if (!units.length) return { ok: false, msg: M("No units able to move.") };
    if (dst.units.filter((u) => u.p === p).length + units.length > MAX_UNITS_PER_SEAT) return { ok: false, msg: M("The destination is full.") };
    for (const u of units) { src.units.splice(src.units.indexOf(u), 1); u.moved = true; dst.units.push(u); }
    return { ok: true, msg: M("{n} unit(s) moved to {seat}.", { n: units.length, seat: this.seat(to).name }) };
  }

  militia(c) { const st = this.st(c); return (25 + (st.sup[st.owner] || 0) * 1.1) * (1 + 0.08 * st.dev[1]); }
  previewCampaign(p, from, to, ids) {
    const src = this.st(from), dst = this.st(to), seat = this.seat(to);
    const att = src.units.filter((u) => u.p === p && ids.includes(u.id) && !u.moved);
    const def = dst.units.filter((u) => this.allied(u.p, dst.owner));
    const leader = this.stats(src.mp), dleader = this.stats(dst.mp);
    const aidA = this.aid(p, dst.owner, to, from), aidD = this.aid(dst.owner, p, to, null);
    const terrain = this.terrain(p, to);
    const A = armyPower(att, seat, p, { leader: src.owner === p ? leader : null, enemyRoar: tigerRoar(def) }) * terrain.mult + aidA.power;
    const D = armyPower(def, seat, dst.owner, { defending: true, leader: dleader, infra: dst.dev[1], enemyRoar: tigerRoar(att) }) + this.militia(to) + aidD.power;
    const ratio = A / (A + D || 1);
    return { A, D, ratio, att, def, aidA, aidD, terrain, swing: ratio > 0.5 ? 4 + 44 * (ratio - 0.5) : 1 };
  }
  // Partners of `side` holding a seat next to `to` (other than `skip`, the attacker's staging seat)
  // send up to AID.max fresh units; never a party that is also allied with `foe`.
  aid(side, foe, to, skip) {
    const stamp = this.aidStamp(), seat = this.seat(to), cand = [];
    if (side === "BEBAS" || !side) return { power: 0, units: [], groups: [] };
    for (const n of this.adj[to] || []) {
      if (n === skip) continue;
      const st = this.st(n), q = st.owner;
      if (!q || q === side || !this.allied(side, q) || this.allied(q, foe)) continue;
      for (const u of st.units) if (u.p === q && !u.moved && u.str >= AID.minStr && u.aid !== stamp) cand.push({ u, n, q });
    }
    cand.sort((a, b) => b.u.str - a.u.str);
    const units = cand.slice(0, AID.max), groups = [];
    let power = 0;
    for (const q of new Set(units.map((x) => x.q))) {
      const mine = units.filter((x) => x.q === q);
      power += armyPower(mine.map((x) => x.u), seat, q, {}) * AID.share;
      for (const n of new Set(mine.map((x) => x.n))) groups.push({ p: q, from: n, types: mine.filter((x) => x.n === n).map((x) => x.u.type) });
    }
    return { power, units, groups };
  }
  aidStamp() { return `${this.s.turn}:${this.s.camp?.week || 0}`; }

  campaign(p, from, to, ids) {
    if (this.s.camp?.desk) this.closeNomination();
    const src = this.st(from), dst = this.st(to), seat = this.seat(to);
    if (!this.adj[from].includes(to)) return { ok: false, msg: M("Not a neighbouring seat.") };
    if (this.allied(p, dst.owner)) return { ok: false, msg: M("That seat is held by you or an ally.") };
    const camp = this.s.camp;
    if (camp?.unopposed[to]) return { ok: false, msg: M("{seat} was won unopposed on nomination day.", { seat: seat.name }) };
    const pv = this.previewCampaign(p, from, to, ids);
    if (!pv.att.length) return { ok: false, msg: M("Select at least one unit that has not acted this month.") };
    const cost = 15 * pv.att.length;
    const err = this.can(p, 1, cost);
    if (err) return { ok: false, msg: err };
    this.pay(p, 1, cost);
    const defender = dst.owner;
    const luck = 0.9 + this.rng() * 0.2;
    const A = pv.A * luck, D = pv.D;
    const ratio = A / (A + D);
    const win = ratio > 0.5;
    const tact = (this.stats(src.mp).str - 50) / 200;
    const lossA = clamp((win ? 14 + 40 * (1 - ratio) : 28 + 50 * (0.5 - ratio)) * (1 - tact), 6, 60) * (camp ? CAMPAIGN.loss : 1);
    const lossD = clamp(win ? 16 + 60 * (ratio - 0.5) : 8, 5, 55);
    const swing = (win ? 4 + 44 * (ratio - 0.5) : 1) * (camp ? CAMPAIGN.swing : 1);
    // support in the seat just before and after the swing, for the report
    const snap = () => Object.fromEntries(Object.entries(dst.sup).filter(([, v]) => v >= 0.5).map(([q, v]) => [q, Math.round(v * 10) / 10]));
    const sup0 = snap();
    const moved = this.shift(to, p, swing * 0.75, defender) + this.shift(to, p, swing * 0.25);
    const sup1 = snap();
    for (const u of pv.att) { u.moved = true; u.xp = (u.xp || 0) + (win ? 1 : 0.5); this.damage(from, u.id, lossA * (0.7 + this.rng() * 0.6)); }
    for (const u of pv.def) { if (!win) u.xp = (u.xp || 0) + 0.5; this.damage(to, u.id, lossD * (0.7 + this.rng() * 0.6)); }
    // allies who came to help share in the losses, at a discount, and are spent for this turn
    const stamp = this.aidStamp();
    for (const { u, n } of pv.aidA.units) { u.aid = stamp; u.xp = (u.xp || 0) + 0.5; this.damage(n, u.id, lossA * AID.loss * (0.7 + this.rng() * 0.6)); }
    for (const { u, n } of pv.aidD.units) { u.aid = stamp; u.xp = (u.xp || 0) + 0.5; this.damage(n, u.id, lossD * AID.loss * (0.7 + this.rng() * 0.6)); }
    const key = [p, defender].sort().join("|");
    this.s.attacks[key] = this.s.turn;
    const rep = { ok: true, attacker: p, defender, from, to, A: Math.round(A), D: Math.round(D), ratio, win, swing: moved, lossA, lossD,
      attTypes: pv.att.map((u) => u.type), defTypes: pv.def.map((u) => u.type), aidA: pv.aidA.groups, aidD: pv.aidD.groups, flipped: false, how: null, sup0, sup1 };
    const real = this.s.rules === "real";
    // in the campaign period nothing changes hands before polling day
    if (!camp && win && this.lead(to, p) >= FLIP_MARGIN && (!real || (!this.antiHop() && this.loyalty(dst.mp) < 60))) {
      rep.flipped = true;
      rep.oldMp = dst.mp;
      rep.how = this.flipSeat(to, p, from, real);
      rep.newMp = dst.mp;
    }
    const tv = { a: { p }, d: { p: defender }, seat: seat.name, n: moved.toFixed(1) };
    // between elections this is turun padang; in the campaign period it is the campaign itself
    const txt = camp
      ? (win ? M("{a} campaigned in {seat} against {d} and won: swing {n} pts.", tv) : M("{a} campaigned in {seat} but {d} held firm: swing {n} pts.", tv))
      : rep.flipped
        ? (rep.how === "defect" ? M("{a} went turun padang in {seat} and won a swing of {n} pts. {seat} FALLS to {a}: the MP crosses the floor.", tv) : M("{a} went turun padang in {seat} and won a swing of {n} pts. {seat} FALLS to {a} in a by-election.", tv))
        : win ? M("{a} went turun padang in {seat} against {d} and won: swing {n} pts.", tv) : M("{a} went turun padang in {seat} but {d} held firm: swing {n} pts.", tv);
    this.log(rep.flipped ? "flip" : "battle", txt, { seats: [to], parties: [p, defender] });
    return rep;
  }

  flipSeat(c, p, from = null, defectOnly = false) {
    const st = this.st(c), old = st.owner, mp = st.mp;
    let how = "byelection";
    if (defectOnly || (!this.antiHop() && this.loyalty(mp) < 62 + this.rng() * 20)) {
      how = "defect";
      this.s.loy[mp] = 50;
    } else {
      delete this.s.used[mp];
      st.mp = this.pickCandidate(p, c);
      this.s.used[st.mp] = c;
    }
    st.owner = p; st.ground = 0;
    st.base = { ...st.sup };
    // the loser's machinery pulls back to a neighbouring seat it still holds, or disbands
    const stay = [];
    for (const u of st.units) {
      if (this.allied(u.p, p)) { stay.push(u); continue; }
      const back = this.adj[c].filter((a) => this.st(a).owner === u.p && this.st(a).units.filter((x) => x.p === u.p).length < MAX_UNITS_PER_SEAT);
      if (back.length && u.str > 45) { u.str -= 20; u.moved = true; this.st(back[Math.floor(this.rng() * back.length)]).units.push(u); }
    }
    st.units = stay;
    // victorious units from the staging seat move in to hold it
    if (from) {
      const src = this.st(from);
      const movers = src.units.filter((u) => u.p === p && u.moved).slice(0, Math.max(1, Math.ceil(src.units.filter((u) => u.p === p).length / 2)));
      for (const u of movers) { if (st.units.length >= MAX_UNITS_PER_SEAT) break; src.units.splice(src.units.indexOf(u), 1); st.units.push(u); }
    }
    if (this.seatsOf(old).length === 0) this.log("fall", M("{party} no longer holds a single seat.", { party: { p: old } }), { parties: [old] });
    return how;
  }

  pickCandidate(p, c) {
    const sc = this.sc, state = this.seat(c).state;
    const free = (i) => this.s.used[i] === undefined;
    const local = sc.seats[c].res.find((r) => r[1] === p && free(r[0]));
    if (local) return local[0];
    let best = null, bv = -1;
    for (const code of this.stateSeats[state]) for (const r of sc.seats[code].res) if (r[1] === p && free(r[0]) && r[3] > bv) { bv = r[3]; best = r[0]; }
    if (best !== null) return best;
    for (const code of this.codes) for (const r of sc.seats[code].res) if (r[1] === p && free(r[0]) && r[3] > bv) { bv = r[3]; best = r[0]; }
    if (best !== null) return best;
    const seat = this.seat(c);
    const idx = sc.people.length + this.s.extra.length;
    const eth = ["M", "C", "I", "A", "O"][seat.demo.indexOf(Math.max(...seat.demo))];
    this.s.extra.push({ idx, id: `NEW${idx}`, ballot: `Calon ${p} ${seat.name}`, name: `New ${p} candidate for ${seat.name}`, sex: this.rng() < 0.25 ? "F" : "M", eth, age: 38 + Math.floor(this.rng() * 18), wins: 0, runs: 0, fictional: true });
    return idx;
  }

  ceramahTargets(p) {
    const own = new Set(this.seatsOf(p));
    const out = new Set(own);
    for (const c of own) for (const a of this.adj[c]) out.add(a);
    return out;
  }
  ceramah(p, c) {
    if (!this.ceramahTargets(p).has(c) && !this.contests(c).includes(p)) return { ok: false, msg: M("Hold a ceramah in your own seats or their neighbours.") };
    const err = this.can(p, 1, COST.ceramah);
    if (err) return { ok: false, msg: err };
    this.pay(p, 1, COST.ceramah);
    const st = this.st(c);
    const own = st.owner === p;
    const sp = this.leaderOf(p);
    const kar = own ? this.stats(st.mp).kar : sp ? this.stats(sp.i).kar * 0.85 : 45;
    const gain = (1.2 + (kar / 100) * 2.6) * (own ? 1 : 0.8) * (0.85 + this.rng() * 0.3) * (this.allied(p, st.owner) && !own ? 0.6 : 1) * (this.s.camp ? CAMPAIGN.ceramah : 1) * this.terrain(p, c).mult;
    const moved = this.shift(c, p, gain);
    return { ok: true, gain: moved, msg: M("Ceramah in {seat}: +{n} support.", { seat: this.seat(c).name, n: moved.toFixed(1) }) };
  }

  pujukChance(p, c) {
    const st = this.st(c);
    const P = this.s.parties[p];
    const mine = this.seatsOf(p).length, theirs = this.seatsOf(st.owner).length;
    // history mode: an MP does not cross to a rival's party, and listens to family and old allies
    const mine_ = this.leaderOf(p), tie = mine_ ? this.rel(st.mp, mine_.i) : null;
    const base = 18 + ((st.sup[p] || 0) - 20) * 0.5 - (this.loyalty(st.mp) - 60) * 0.9 + (mine > theirs ? 8 : -4) + (this.s.federal.lead === p ? 10 : 0) + Math.min(P.inf, 200) * 0.03;
    return clamp(tie === "rival" ? base * 0.3 : tie ? base + 14 : base, 2, 75);
  }
  pujuk(p, c) {
    const st = this.st(c);
    if (this.antiHop()) return { ok: false, msg: M("The anti-hopping law (October 2022) means an MP who changes party loses the seat.") };
    if (st.owner === p || this.allied(p, st.owner)) return { ok: false, msg: M("Choose a rival MP.") };
    if (!this.adj[c].some((a) => this.st(a).owner === p)) return { ok: false, msg: M("You need a neighbouring seat to make the approach.") };
    const P = this.s.parties[p];
    if (P.inf < COST.pujukInfluence) return { ok: false, msg: M("Not enough influence (need {n}).", { n: COST.pujukInfluence }) };
    const err = this.can(p, 1, COST.pujukFunds);
    if (err) return { ok: false, msg: err };
    this.pay(p, 1, COST.pujukFunds);
    P.inf -= COST.pujukInfluence;
    const chance = this.pujukChance(p, c);
    const old = st.owner, mp = st.mp;
    if (this.rng() * 100 < chance) {
      const take = (st.sup[old] || 0) * 0.45;
      this.shift(c, p, take, old);
      st.owner = p; st.ground = 0;
      st.base = { ...st.sup };
      this.s.loy[mp] = 45;
      st.units = st.units.filter((u) => this.allied(u.p, p));
      this.addUnit(c, p, "petugas").moved = true;
      this.s.attacks[[p, old].sort().join("|")] = this.s.turn;
      this.log("flip", M("{name} ({seat}) crosses the floor from {old} to {party}.", { name: this.person(mp).ballot, seat: this.seat(c).name, old: { p: old }, party: { p } }), { seats: [c], parties: [p, old] });
      return { ok: true, success: true, chance, msg: M("{name} has joined {party}, bringing {seat}.", { name: this.person(mp).ballot, party: { p }, seat: this.seat(c).name }) };
    }
    this.s.loy[mp] = Math.min(99, this.loyalty(mp) + 8);
    return { ok: true, success: false, chance, msg: M("{name} turned the offer down.", { name: this.person(mp).ballot }) };
  }

  // Diplomacy: a pact is a promise not to campaign against each other and to govern together.
  proposePact(p, other) {
    const a = this.blocOf(p), b = this.blocOf(other);
    if (a === b || this.allied(p, other)) return { ok: false, msg: M("You are already aligned.") };
    const P = this.s.parties[p];
    if (P.inf < 40) return { ok: false, msg: M("Not enough influence (need {n}).", { n: 40 }) };
    P.inf -= 40;
    const last = this.s.attacks[[p, other].sort().join("|")];
    const counts = this.seatCounts();
    const fed = this.s.federal;
    const bothOpp = fed.lead !== p && fed.lead !== other && !fed.partners.includes(p) && !fed.partners.includes(other);
    let score = 30 + (bothOpp ? 25 : 0) + (last !== undefined && this.s.turn - last < 18 ? -45 : 0) + Math.min(20, (counts[p] || 0) * 0.5) - Math.min(20, (counts[other] || 0) * 0.2)
      + this.leaderTie(p, other) * 18;
    if (this.rng() * 100 < score) {
      this.s.pacts.push([a, b]);
      this.log("info", M("{a} and {b} sign an electoral pact.", { a: { b: a }, b: { b } }), { parties: [p, other] });
      return { ok: true, success: true, msg: M("{b} accepts the pact.", { b: { b } }) };
    }
    return { ok: true, success: false, msg: M("{b} declines.", { b: { b } }) };
  }
  // Entice a whole party to walk out of its coalition and join yours: how governments have fallen without an election.
  lureChance(p, other) {
    const s = this.s, counts = this.seatCounts(), ob = this.blocOf(other);
    if (other === p || other === "BEBAS" || ob === this.blocOf(p) || !counts[other]) return 0;
    const mates = Object.keys(s.parties).filter((q) => q !== other && this.blocOf(q) === ob && counts[q]);
    if (!mates.length) return 0;                                   // a party standing alone is courted with a pact instead
    const blocSeats = mates.reduce((a, q) => a + counts[q], counts[other]);
    if (counts[other] * 2 > blocSeats) return 0;                   // the senior partner does not walk out of its own coalition
    const last = s.attacks[[p, other].sort().join("|")];
    let score = 12 + (1 - counts[other] / blocSeats) * 14 - (s.mood[ob] || 0) * 4 + (s.mood[this.blocOf(p)] || 0) * 3
      + Math.min(15, (counts[p] || 0) * 0.3) + (last !== undefined && s.turn - last < 18 ? -30 : 0);
    if (this.antiHop()) score += 5;                                // the law binds MPs, not parties
    score += this.leaderTie(p, other) * 12;
    return clamp(score, 0, 70);
  }
  lure(p, other) {
    const s = this.s, P = s.parties[p];
    const chance = this.lureChance(p, other);
    if (!chance) return { ok: false, msg: M("That party cannot be drawn out of its coalition.") };
    if (P.inf < 80) return { ok: false, msg: M("Not enough influence (need {n}).", { n: 80 }) };
    if (P.ap < 2) return { ok: false, msg: M("The approach takes 2 actions.") };
    P.inf -= 80; P.ap -= 2;
    const ob = this.blocOf(other), nb = this.blocOf(p);
    if (this.rng() * 100 >= chance) {
      this.log("info", M("{party} is rumoured to have courted {other}, which stays loyal to {b}.", { party: { p }, other: { p: other }, b: { b: ob } }), { parties: [p, other] });
      return { ok: true, success: false, msg: M("{other} stays where it is.", { other: { p: other } }) };
    }
    if (nb === p) { s.bloc[other] = other; s.pacts.push([p, other]); } else s.bloc[other] = nb;
    for (const g of [s.federal, ...Object.values(s.stateGov)]) g.partners = g.partners.filter((x) => x === g.lead || this.allied(x, g.lead));
    for (const g of [s.federal, ...Object.values(s.stateGov)]) if ((g.lead === p || g.partners.includes(p)) && g.lead !== other && !g.partners.includes(other)) g.partners.push(other);
    this.log("election", M("{other} walks out of {b} and throws in its lot with {party}.", { other: { p: other }, b: { b: ob }, party: { p } }), { parties: [p, other] });
    return { ok: true, success: true, msg: M("{other} has crossed over to your side.", { other: { p: other } }) };
  }
  // Culaan: how each seat stands today from one party's point of view, and what the count would be if the rakyat voted now.
  standing(c, p) {
    const st = this.st(c), tot = {};
    for (const [q, v] of Object.entries(st.sup)) { const b = q === "BEBAS" ? "BEBAS" : this.blocOf(q); tot[b] = (tot[b] || 0) + v; }
    // in a seat held by an ally, your side is the ally's candidate
    const side = this.allied(p, st.owner) ? this.blocOf(st.owner) : this.blocOf(p);
    let best = 0, n = 0;
    for (const [b, v] of Object.entries(tot)) { if (v >= DEPOSIT_SHARE) n++; if (b !== side && v > best) best = v; }
    const lead = (tot[side] || 0) - best;
    if (n < 2 && Object.values(tot).filter((v) => v >= 2).length > 1) n = 2;   // the runner-up always makes it a fight
    return { lead, corners: n, shade: lead >= 10 ? "putih" : lead > -10 ? "kelabu" : "hitam" };
  }
  // seats the party itself would win on today's support
  projected(p) {
    let n = 0;
    for (const c of this.codes) {
      const st = this.st(c);
      if (st.owner === p) { if (this.standing(c, p).lead >= 0) n++; }
      else if (!this.allied(p, st.owner) && this.topOfBloc(c, this.blocOf(p)) === p && this.standing(c, p).lead > 0) n++;
    }
    return n;
  }
  breakPact(p, other) {
    const a = this.blocOf(p), b = this.blocOf(other);
    const n = this.s.pacts.length;
    this.s.pacts = this.s.pacts.filter(([x, y]) => !((x === a && y === b) || (x === b && y === a)));
    if (this.s.pacts.length === n) return { ok: false, msg: M("No pact to break.") };
    this.s.parties[p].inf = Math.max(0, this.s.parties[p].inf - 15);
    this.log("info", M("{a} tears up its pact with {b}.", { a: { b: a }, b: { b } }), { parties: [p, other] });
    return { ok: true, msg: M("The pact is over.") };
  }
  // Jelajah: a national roadshow spends influence to lift the mood for your coalition before the rakyat vote.
  jelajah(p) {
    const P = this.s.parties[p], b = this.blocOf(p);
    if (P.inf < 60) return { ok: false, msg: M("Not enough influence (need {n}).", { n: 60 }) };
    if (P.ap < 2) return { ok: false, msg: M("A national roadshow takes 2 actions.") };
    if ((this.s.mood[b] || 0) >= 6) return { ok: false, msg: M("The mood is already running your way.") };
    P.inf -= 60; P.ap -= 2;
    this.s.mood[b] = clamp((this.s.mood[b] || 0) + 1.5, -8, 8);
    this.centreMood();
    this.log("info", M("{party} takes its leaders on a jelajah across the peninsula; the mood shifts towards {b}.", { party: { p }, b: { b } }), { parties: [p] });
    return { ok: true, msg: M("The jelajah draws crowds. National mood for {b} improves.", { b: { b } }) };
  }
  leaveBloc(p) {
    const b = this.blocOf(p);
    if (b === p) return { ok: false, msg: M("You are not in a coalition.") };
    this.s.bloc[p] = p;
    this.s.parties[p].inf = Math.max(0, this.s.parties[p].inf - 20);
    for (const g of [this.s.federal, ...Object.values(this.s.stateGov)]) {
      if (g.lead === p) continue;
      if (g.partners.includes(p) && !this.allied(p, g.lead)) g.partners = g.partners.filter((x) => x !== p);
      else if (g.lead !== p) g.partners = g.partners.filter((x) => this.allied(x, g.lead));
    }
    this.log("info", M("{party} leaves {b} to stand alone.", { party: { p }, b: { b } }), { parties: [p] });
    return { ok: true, msg: M("You have left {b}.", { b: { b } }) };
  }

  // The Prime Minister picks the moment: the party leading the federal government may go to the country early.
  dissolve(p) {
    const s = this.s;
    if (s.federal.lead !== p) return { ok: false, msg: M("Only the party that leads the federal government can advise a dissolution.") };
    if (s.dissolved) return { ok: false, msg: M("Parliament has already been dissolved.") };
    if (s.turn - (s.lastNational?.turn ?? 0) < 18) return { ok: false, msg: M("Too soon: this Parliament has sat for less than 18 months.") };
    if (s.nextNat - s.turn <= 2) return { ok: false, msg: M("The general election is already due.") };
    s.nextNat = s.turn + 2; s.dissolved = true; s.prk = null;
    this.log("election", M("Parliament is dissolved on the advice of {party}. Polling day is in two months.", { party: { p } }), { parties: [p] });
    return { ok: true, msg: M("Parliament is dissolved. Polling day is in two months.") };
  }
  // Bantuan Rakyat: the federal government announces cash aid. It costs money and it works.
  bantuan(p) {
    const s = this.s, b = this.blocOf(p);
    if (s.federal.lead !== p) return { ok: false, msg: M("Only the party that leads the federal government can announce national aid.") };
    if (s.turn - (s.cool.bantuan ?? -99) < 12) return { ok: false, msg: M("Aid was announced less than a year ago.") };
    const err = this.can(p, 2, 200);
    if (err) return { ok: false, msg: err };
    this.pay(p, 2, 200);
    s.cool.bantuan = s.turn;
    s.mood[b] = clamp((s.mood[b] || 0) + 1.5, -8, 8);
    this.centreMood();
    this.log("info", M("{party} announces a round of Bantuan Rakyat. The opposition calls it election sweets; the mood warms towards {b}.", { party: { p }, b: { b } }), { parties: [p] });
    return { ok: true, msg: M("Bantuan Rakyat is announced. National mood for {b} improves.", { b: { b } }) };
  }
  setManifesto(p, id) {
    const s = this.s, P = s.parties[p];
    if (!MANIFESTOS[id]) return { ok: false, msg: M("No such manifesto.") };
    if (P.manifesto === id) return { ok: false, msg: M("That is already your manifesto.") };
    if (P.pledged && s.nextNat - s.turn <= 3) return { ok: false, msg: M("Too late: the manifesto has been launched for this election.") };
    if (P.pledged && P.inf < 40) return { ok: false, msg: M("Not enough influence (need {n}).", { n: 40 }) };
    if (P.pledged) P.inf -= 40;
    P.manifesto = id; P.pledged = true;
    return { ok: true, msg: M("The party adopts a new manifesto.") };
  }
  // A government that can no longer count a majority of MPs falls without an election, as in 2020:
  // whoever can show the Palace enough statutory declarations is sworn in.
  checkConfidence() {
    const s = this.s, f = s.federal, counts = this.seatCounts(), total = this.codes.length;
    if (!f?.lead || s.turn < 6 || s.turn - (s.govChange ?? -99) < 9 || s.frozen > s.turn) return null;
    const have = [f.lead, ...f.partners].reduce((a, q) => a + (counts[q] || 0), 0);
    if (have * 2 > total) return null;
    const alt = this.formGovernment(counts, total);
    if (!alt.lead || !alt.majority) return null;
    const old = f.lead, oldPartners = f.partners.slice();
    if (alt.lead === old && alt.partners.length === oldPartners.length && alt.partners.every((q) => oldPartners.includes(q))) return null;
    s.federal = { lead: alt.lead, partners: alt.partners };
    s.govChange = s.turn;
    for (const a of [alt.lead, ...alt.partners]) for (const b of [alt.lead, ...alt.partners]) if (a < b && !this.allied(a, b)) s.pacts.push([this.blocOf(a), this.blocOf(b)]);
    const rep = { old, lead: alt.lead, partners: alt.partners, seats: alt.seats, total, reshuffle: alt.lead === old };
    if (rep.reshuffle) {
      this.log("election", M("{party} has lost its majority in the Dewan Rakyat and rebuilds its government with new partners: {n} of {total} seats.", { party: { p: old }, n: alt.seats, total }), { parties: [old] });
    } else {
      // a government formed without an election starts with a mandate problem
      const b = this.blocOf(alt.lead);
      s.mood[b] = clamp((s.mood[b] || 0) - 1, -8, 8); this.centreMood();
      this.log("election", M("THE GOVERNMENT FALLS: {old} has lost its majority in the Dewan Rakyat. With statutory declarations from {n} of {total} MPs, {party} is sworn in at Istana Negara.", { old: { p: old }, party: { p: alt.lead }, n: alt.seats, total }), { parties: [alt.lead, old] });
      if (!s.won && alt.lead === s.player) s.won = { turn: s.turn, kind: "pm" };
    }
    return rep;
  }
  // By-elections: now and then a seat falls vacant, and every party treats the contest as a referendum.
  maybeVacancy() {
    const s = this.s;
    if (s.prk || s.dissolved || s.frozen > s.turn || s.nextNat - s.turn <= 24 || this.rng() > (s.rules === "real" ? 0.09 : 0.045)) return null;
    // any seat can fall vacant, but the close ones are the by-elections people remember
    const close = this.codes.filter((c) => { const v = Object.values(this.st(c).sup).sort((a, b) => b - a); return v[0] - (v[1] || 0) < 12; });
    const pool = close.length && this.rng() < 0.6 ? close : this.codes;
    const c = pool[Math.floor(this.rng() * pool.length)];
    s.prk = { c, turn: s.turn + 2 };
    this.log("event", M("The seat of {seat} has fallen vacant. A by-election will be held in two months.", { seat: this.seat(c).name }), { seats: [c] });
    return { c, turn: s.prk.turn };
  }
  // the count as declared, kept on the seat so it can be looked up afterwards
  record(c, res, from, kind) {
    const cands = this.s.camp?.cands?.[c] || {}, st = this.st(c);
    const rows = res.map((r) => { const o = { p: r.party, v: Math.round(r.pct * 10) / 10 }; const i = cands[r.party] ?? (r.party === from ? st.mp : null); if (i != null) o.i = i; if (r.unopposed) o.u = 1; return o; });
    st.last = { t: this.s.turn, kind, from, res: rows };
    return rows;
  }
  resolveByElection() {
    const s = this.s;
    if (!s.prk || s.turn < s.prk.turn) return null;
    const c = s.prk.c, st = this.st(c), old = st.owner;
    s.prk = null;
    const swing = { nat: {}, state: {} };
    for (const [b, m] of Object.entries(s.mood)) swing.nat[b] = m * 0.9;
    const res = this.seatVote(c, 5, swing), w = res[0];
    this.record(c, res, old, "by");
    for (const r of res) { const d = r.pct - Object.entries(st.sup).filter(([q]) => (q === "BEBAS" ? "BEBAS" : this.blocOf(q)) === r.bloc).reduce((a, [, v]) => a + v, 0); if (d > 0.5) this.shift(c, r.party, d * 0.6); }
    if (w.party !== old) this.changeOwner(c, w.party);
    else { const prev = st.mp; st.mp = this.pickCandidate(old, c); delete s.used[prev]; s.used[st.mp] = c; }   // the seat was vacated: a new face
    st.base = { ...st.sup };
    // a by-election is read as a verdict on the national mood
    const wb = this.blocOf(w.party);
    if (wb in s.mood) s.mood[wb] = clamp(s.mood[wb] + (w.party !== old ? 1.2 : 0.5), -8, 8);
    this.centreMood();
    const rep = { c, party: w.party, from: old, pct: w.pct, margin: w.pct - (res[1]?.pct || 0), mp: st.mp, gain: w.party !== old };
    const tv = { seat: this.seat(c).name, party: { p: w.party }, old: { p: old }, n: rep.margin.toFixed(1) };
    this.log(rep.gain ? "flip" : "election", rep.gain ? M("BY-ELECTION: {party} takes {seat} from {old}, by a margin of {n} points.", tv) : M("BY-ELECTION: {party} holds {seat}, by a margin of {n} points.", tv), { seats: [c], parties: [w.party, old] });
    return rep;
  }
  changeOwner(c, party) {
    const s = this.s, st = this.st(c);
    delete s.used[st.mp];
    const named = s.camp?.cands?.[c]?.[party];
    st.mp = named != null && s.used[named] === undefined ? named : this.pickCandidate(party, c);
    s.used[st.mp] = c;
    st.owner = party; st.ground = 0;
    st.units = st.units.filter((u) => {
      if (this.allied(u.p, party)) return true;
      const back = this.adj[c].filter((a) => this.st(a).owner === u.p && this.st(a).units.length < MAX_UNITS_PER_SEAT + 2);
      if (back.length) this.st(back[0]).units.push(u);
      return false;
    });
    if (!st.units.length) this.addUnit(c, party, "petugas");
  }

  // ------------------------------------------------------------ elections
  // One-off campaign-period swing for each bloc, nationally and state by state.
  // the national swing of polling day; in the campaign it is drawn on nomination day and the
  // weekly polls see a growing share of it (reveal < 1), so they close in on the result
  pollingSwing() {
    const d = {}, wave = this.rng() < 0.3 ? 1.9 : 1;
    for (const b of Object.keys(this.s.mood)) d[b] = this.gauss() * 6.5 * wave;
    return { d, wave: wave > 1 };
  }
  electionSwing(scale = 1, reveal = 1) {
    const sw = { nat: {}, state: {} };
    const blocs = Object.keys(this.s.mood);
    // swings are centred on the vote-weighted mean, so that a tiny bloc cannot move the big ones
    const w = {};
    for (const c of this.codes) for (const [p, v] of Object.entries(this.st(c).sup)) { const b = p === "BEBAS" ? "BEBAS" : this.blocOf(p); if (b in this.s.mood) w[b] = (w[b] || 0) + v; }
    const wt = blocs.reduce((a, b) => a + (w[b] || 0), 0) || 1;
    const centre = (o) => { const m = blocs.reduce((a, b) => a + o[b] * (w[b] || 0), 0) / wt; for (const b of blocs) o[b] -= m; return o; };
    // most elections confirm the map; now and then a wave ("tsunami") redraws it
    const dr = this.s.camp?.drift || this.pollingSwing();
    for (const b of blocs) sw.nat[b] = ((dr.d[b] || 0) * reveal + this.s.mood[b] * 0.8) * scale;
    centre(sw.nat);
    sw.wave = dr.wave && reveal >= 1;
    if (reveal < 1) return sw;
    for (const st of this.states) { sw.state[st] = {}; for (const b of blocs) sw.state[st][b] = this.gauss() * 3 * scale; centre(sw.state[st]); }
    return sw;
  }
  seatVote(c, noise = 3, swing = null, ballotList = null) {
    const st = this.st(c);
    let blocs = {};
    for (const [p, v] of Object.entries(st.sup)) {
      if (v <= 0.2) continue;
      const b = p === "BEBAS" ? "BEBAS" : this.blocOf(p);
      const e = (blocs[b] ||= { bloc: b, votes: 0, cand: null, top: -1, parts: [] });
      e.parts.push([p, v]);
      if (p === st.owner) { e.cand = p; e.top = 1e9; } else if (v > e.top) { e.cand = p; e.top = v; }
    }
    for (const e of Object.values(blocs)) for (const [p, v] of e.parts) e.votes += p === e.cand ? v : v * 0.85;
    // after nomination day only the candidates on the ballot count: a stood-down ally's voters mostly follow the pact
    const list = ballotList || this.s.camp?.contests[c];
    if (list) {
      const bl = (q) => (q === "BEBAS" ? "BEBAS" : this.blocOf(q));
      if (list.length === 1) return [{ bloc: bl(list[0]), party: list[0], pct: 100, unopposed: true }];
      const ballot = {}, gift = [];
      for (const [b, e] of Object.entries(blocs)) {
        const cs = list.filter((q) => bl(q) === b);
        // the side's vote follows the party that carries its flag: its own following in full, its partners' a little less
        // and how well its flag suits the seat's communities, against the party whose following this mostly is
        if (cs.length === 1) {
          const q = cs[0], top = e.parts.reduce((m, x) => (x[1] > m[1] ? x : m), [q, -1])[0], seat = this.seat(c);
          const fit = q === top ? 1 : clamp(1 + 0.6 * (partyFit(q, seat) - partyFit(top, seat)), 0.7, 1.15);
          ballot[q] = { bloc: b, votes: e.parts.reduce((a, [x, v]) => a + (x === q ? v : v * 0.85), 0) * fit, cand: q };
        }
        else if (cs.length > 1) {
          // partners on the same ballot: the coalition vote splits by each party's own following, and some of it stays at home
          const own = cs.map((q) => Math.max(0.5, st.sup[q] || 0)), sum = own.reduce((a, x) => a + x, 0);
          cs.forEach((q, i) => (ballot[q] = { bloc: b, votes: (e.votes * CAMPAIGN.clashKeep * own[i]) / sum, cand: q }));
        } else gift.push(e);
      }
      // a stood-down side's voters mostly follow a partner in the pact
      for (const e of gift) { const q = e.cand && e.cand !== "BEBAS" && list.find((x) => ballot[x] && x !== "BEBAS" && this.allied(x, e.cand)); if (q) ballot[q].votes += e.votes * CAMPAIGN.transfer * this.transferFactor(q, e.cand); }
      for (const q of list) if (!ballot[q]) ballot[q] = { bloc: bl(q), votes: Math.max(1, st.sup[q] || 1), cand: q };
      blocs = ballot;
    }
    let total = 0;
    for (const e of Object.values(blocs)) {
      const b = e.bloc;
      if (list && e.cand && e.cand !== "BEBAS" && e.cand !== st.owner) e.votes += (this.candKar(c, e.cand) - 50) * 0.06;   // the quality of a new candidate
      if (e.cand === st.owner) {
        e.votes += (this.stats(st.mp).kar - 50) * 0.06 + (st.ground || 0);
        e.votes += Math.min(2.5, armyPower(st.units.filter((u) => this.allied(u.p, st.owner)), this.seat(c), st.owner) / 260);
      }
      if (swing && e.votes >= 6) e.votes += ((swing.nat[b] || 0) + (swing.state[this.seat(c).state]?.[b] || 0)) * Math.min(1, e.votes / 30);
      if (swing && e.cand && e.cand !== "BEBAS") {
        e.votes += this.manifestoBonus(e.cand, c) * Math.min(1, e.votes / 30);
        // polling and counting agents guard the count for whoever holds the seat
        if (e.cand === st.owner) e.votes += Math.min(1.6, 0.8 * st.units.filter((u) => UNITS[u.type].paca && this.allied(u.p, st.owner)).length);
      }
      if (noise) e.votes = e.votes * (1 + (this.rng() * 2 - 1) * noise / 100) + (this.rng() * 2 - 1) * noise * 0.5;
      e.votes = Math.max(0.1, e.votes);
      total += e.votes;
    }
    const out = Object.values(blocs).map((e) => ({ bloc: e.bloc, party: e.cand, pct: (e.votes * 100) / total })).sort((a, b) => b.pct - a.pct);
    return out;
  }

  formGovernment(counts, total) {
    const blocs = {};
    for (const [p, n] of Object.entries(counts)) { if (p === "BEBAS" || !n) continue; (blocs[this.blocOf(p)] ||= []).push([p, n]); }
    const list = Object.entries(blocs).map(([b, ps]) => ({ b, ps, n: ps.reduce((a, x) => a + x[1], 0) })).sort((a, b) => b.n - a.n || (a.b < b.b ? -1 : 1));
    if (!list.length) return { lead: null, partners: [], seats: 0, majority: false };
    const gov = [list[0]];
    let n = list[0].n;
    const friendly = (x) => gov.some((g) => g.ps.some(([p]) => x.ps.some(([q]) => this.allied(p, q))));
    for (const x of list.slice(1)) if (friendly(x)) { gov.push(x); n += x.n; }
    const hung = n * 2 <= total;
    if (hung) {
      for (const x of list.slice(1)) {
        if (gov.includes(x)) continue;
        const feud = gov.some((g) => g.ps.some(([p]) => x.ps.some(([q]) => { const t = this.s.attacks[[p, q].sort().join("|")]; return t !== undefined && this.s.turn - t < 12; })));
        if (feud) continue;
        gov.push(x); n += x.n;
        if (n * 2 > total) break;
      }
    }
    const members = gov.flatMap((g) => g.ps).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return { lead: members[0][0], partners: members.slice(1).map((x) => x[0]), seats: n, majority: n * 2 > total, hung, blocs: gov.map((g) => g.b) };
  }

  nationalElection() {
    const s = this.s;
    const before = this.seatCounts();
    const changes = [], results = [];
    const votes = {}, deposits = {};
    const swing = this.electionSwing();
    for (const c of this.codes) {
      const st = this.st(c);
      const res = this.seatVote(c, 5, swing);
      // the result becomes the new baseline of support in the seat
      for (const r of res) { if (r.unopposed) continue; const d = r.pct - Object.entries(st.sup).filter(([p]) => (p === "BEBAS" ? "BEBAS" : this.blocOf(p)) === r.bloc).reduce((a, [, v]) => a + v, 0); if (d > 0.5) this.shift(c, r.party, d * 0.6); }
      const w = res[0];
      results.push({ c, party: w.party, from: st.owner, pct: w.pct, margin: w.pct - (res[1]?.pct || 0), res: this.record(c, res, st.owner, "ge") });
      for (const r of res) votes[r.party] = (votes[r.party] || 0) + r.pct * this.seat(c).electors / 100;
      // a candidate who polls under one-eighth of the vote forfeits the deposit
      for (const r of res.slice(1)) if (r.party && r.party !== "BEBAS" && r.pct >= 2 && r.pct < DEPOSIT_SHARE) deposits[r.party] = (deposits[r.party] || 0) + 1;
      if (w.party !== st.owner) {
        const old = st.owner;
        changes.push({ c, from: old, to: w.party, pct: w.pct, margin: w.pct - (res[1]?.pct || 0) });
        this.changeOwner(c, w.party);
      }
      st.lastVote = res.slice(0, 4).map((r) => [r.party, Math.round(r.pct * 10) / 10]);
      for (const q of new Set([...Object.keys(st.sup), ...Object.keys(st.base)])) st.base[q] = ((st.base[q] || 0) + (st.sup[q] || 0)) / 2;
    }
    const after = this.seatCounts();
    const gov = this.formGovernment(after, this.codes.length);
    const prev = s.federal;
    s.federal = { lead: gov.lead, partners: gov.partners };
    for (const p of [gov.lead, ...gov.partners]) for (const q of [gov.lead, ...gov.partners]) {
      if (p < q && !this.allied(p, q)) s.pacts.push([this.blocOf(p), this.blocOf(q)]);
    }
    for (const [p, n] of Object.entries(deposits)) if (s.parties[p]) s.parties[p].funds = Math.max(-200, s.parties[p].funds - DEPOSIT * n);
    for (const P of Object.values(s.parties)) P.pledged = false;
    for (const c of this.codes) s.seats[c].ground = 0;
    s.govChange = s.turn;
    const rep = { type: "national", date: this.dateLabel(), t: this.s.turn, before, after, changes, results, gov, prevLead: prev.lead, votes, deposits, total: this.codes.length, swing: swing.nat, wave: !!swing.wave };
    for (const b of Object.keys(s.mood)) s.mood[b] *= 0.4;
    s.lastNational = { turn: s.turn, after, gov };
    this.log("election", M(gov.majority ? "GENERAL ELECTION {year}: {party} leads the new federal government with {n} of {total} seats." : "GENERAL ELECTION {year}: {party} leads a minority federal government with {n} of {total} seats.", { year: this.year(), party: { p: gov.lead }, n: gov.seats, total: this.codes.length }), { parties: [gov.lead] });
    if (!s.won && gov.lead === s.player) s.won = { turn: s.turn, kind: (after[s.player] || 0) * 3 >= this.codes.length * 2 ? "supermajority" : "pm" };
    if ((after[s.player] || 0) === 0) s.lost = true;
    return rep;
  }

  stateElections() {
    const s = this.s;
    const results = [];
    const swing = this.electionSwing(0.8);
    for (const state of this.states) {
      if (FT(state)) continue;
      const counts = {};
      for (const c of this.stateSeats[state]) { const w = this.seatVote(c, 4, swing)[0]; counts[w.party] = (counts[w.party] || 0) + 1; }
      const gov = this.formGovernment(counts, this.stateSeats[state].length);
      const prev = s.stateGov[state];
      if (gov.lead) s.stateGov[state] = { lead: gov.lead, partners: gov.partners };
      results.push({ state, counts, gov, prevLead: prev?.lead, changed: prev?.lead !== gov.lead });
      if (prev?.lead !== gov.lead) this.log("election", M("{state} changes hands: {party} forms the state government (was {old}).", { state: { st: state }, party: { p: gov.lead }, old: { p: prev?.lead } }), { parties: [gov.lead, prev?.lead] });
    }
    this.log("election", M("State elections {year} concluded.", { year: this.year() }));
    return { type: "state", date: this.dateLabel(), t: this.s.turn, results };
  }

  // ------------------------------------------------------------ monthly drift, events, AI
  // Loyalties are sticky: support in a seat slowly returns to its baseline unless someone keeps working it.
  drift() {
    const s = this.s;
    for (const c of this.codes) {
      const st = s.seats[c];
      const o = st.owner, sup = st.sup, base = st.base;
      for (const p of new Set([...Object.keys(sup), ...Object.keys(base)])) sup[p] = (sup[p] || 0) + ((base[p] || 0) - (sup[p] || 0)) * 0.02;
      const fedGov = s.federal.lead === o || s.federal.partners.includes(o);
      const ceiling = (base[o] || 0) + 1.5 * st.dev[2];
      if ((sup[o] || 0) < ceiling) this.shift(c, o, 0.1 * st.dev[2] + Math.max(0, (this.stats(st.mp).pen - 50) / 300));
      if (fedGov) this.shiftAway(c, o, 0.1);
      // complacency: a very safe seat slowly drifts back towards a contest
      const ob = this.blocOf(o);
      let rival = null, rv = 0, own = 0;
      for (const [q, v] of Object.entries(base)) {
        if (q !== "BEBAS" && this.blocOf(q) === ob) own += v;
        else if (v > rv) { rv = v; rival = q; }
      }
      const excess = own - rv - 16;
      if (rival && excess > 0 && (base[o] || 0) > 1) { const d = Math.min(base[o] - 1, excess * 0.012); base[o] -= d; base[rival] += d; }
      for (const [b, m] of Object.entries(s.mood)) {
        const top = this.topOfBloc(c, b);
        if (!top) continue;
        if (m > 0) this.shift(c, top, m * 0.06); else this.shiftAway(c, top, -m * 0.06);
      }
    }
  }

  randomEvent() {
    if (this.rng() > 0.14) return null;
    const s = this.s;
    const state = this.states[Math.floor(this.rng() * this.states.length)];
    const seats = this.stateSeats[state];
    const roll = this.rng(), sv = { state: { st: state } };
    let ev;
    if (roll < 0.3) {
      const hit = seats.filter((c) => this.seat(c).cls !== "urban");
      for (const c of hit) { const st = this.st(c); if (st.dev[2] < 3) { const o = st.owner; const r = Object.keys(st.sup).filter((p) => p !== o && st.sup[p] > 3); if (r.length) this.shift(c, r[0], 2.2 - st.dev[2] * 0.5, o); } }
      ev = { kind: "flood", state, title: M("Monsoon floods in {state}", sv), text: M("Rural seats in {state} are under water. Where welfare is weak, voters blame the sitting MP.", sv), seats: hit };
    } else if (roll < 0.5) {
      for (const c of seats) if (this.seat(c).cls !== "urban") s.parties[this.st(c).owner].funds += 12;
      ev = { kind: "boom", state, title: M("Commodity boom in {state}", sv), text: M("Rubber and palm oil prices jump. Rural seats in {state} pay their holders a windfall of RM12k each.", sv), seats: seats.filter((c) => this.seat(c).cls !== "urban") };
    } else if (roll < 0.7) {
      const big = Object.entries(this.seatCounts()).filter(([p]) => p !== "BEBAS").sort((a, b) => b[1] - a[1]).slice(0, 4);
      const p = big[Math.floor(this.rng() * big.length)][0];
      for (const c of this.seatsOf(p)) { const st = this.st(c); const r = Object.keys(st.sup).filter((q) => q !== p && st.sup[q] > 3); if (r.length) this.shift(c, r[Math.floor(this.rng() * r.length)], 1.3, p); }
      s.parties[p].inf = Math.max(0, s.parties[p].inf - 10);
      ev = { kind: "scandal", party: p, title: M("Scandal rocks {party}", { party: { p } }), text: M("A leaked report embarrasses {party}. It loses support in every seat it holds.", { party: { p } }), parties: [p], seats: this.seatsOf(p) };
    } else if (roll < 0.85) {
      const gov = this.govOf(state);
      if (gov?.lead) { for (const c of seats) if (this.st(c).owner === gov.lead) this.shift(c, gov.lead, 1.2); }
      ev = { kind: "highway", state, party: gov?.lead || null, title: M("New highway opens in {state}", sv), text: M("The {party} state government cuts the ribbon; its MPs in {state} gain support.", { ...sv, party: { p: gov?.lead } }), seats };
    } else {
      const urban = this.codes.filter((c) => this.seat(c).cls === "urban");
      const fed = s.federal.lead;
      for (const c of urban) if (this.st(c).owner === fed || s.federal.partners.includes(this.st(c).owner)) { const st = this.st(c); const r = Object.keys(st.sup).filter((q) => !this.allied(q, fed) && st.sup[q] > 3); if (r.length) this.shift(c, r[0], 1.4, st.owner); }
      ev = { kind: "protest", party: fed, title: M("Cost of living protests"), text: M("Prices are rising in the cities. Urban voters turn on the parties of the federal government."), seats: urban };
    }
    this.log("event", M("{title}. {text}", { title: ev.title, text: ev.text }), { seats: ev.seats });
    return ev;
  }

  hostileNeighbours(p, c) { return this.adj[c].filter((a) => !this.allied(p, this.st(a).owner)); }

  aiTurn(p, battles) {
    const s = this.s, P = s.parties[p];
    const mine = this.seatsOf(p);
    if (!mine.length || p === "BEBAS") return;
    // a Prime Minister riding a favourable mood goes to the country early
    if (s.federal.lead === p && !s.dissolved && s.turn - (s.lastNational?.turn ?? 0) >= 30 && s.nextNat - s.turn > 6
      && (s.mood[this.blocOf(p)] || 0) >= 2.5 && this.rng() < 0.2) this.dissolve(p);
    if (P.inf >= 160 && P.ap >= 3 && s.federal.lead !== p && !s.federal.partners.includes(p) && mine.length >= 12 && this.rng() < 0.06) {
      const counts = this.seatCounts(), have = [s.federal.lead, ...s.federal.partners].reduce((a, q) => a + (counts[q] || 0), 0);
      const t = s.federal.partners.filter((q) => q !== s.player && have - (counts[q] || 0) <= this.codes.length / 2 && this.lureChance(p, q) > 20);
      if (t.length) this.lure(p, t[0]);
    }
    const nextE = this.nextElection();
    if (s.federal.lead === p && nextE.in <= 8 && P.funds > 700 && P.ap >= 3 && this.rng() < 0.3) this.bantuan(p);
    const borders = mine.filter((c) => this.hostileNeighbours(p, c).length);
    const pick = (arr) => arr[Math.floor(this.rng() * arr.length)];
    let guard = 0;
    const reserve = 60;
    const threat = (c) => this.hostileNeighbours(p, c).reduce((a, n) => a + this.st(n).units.length, 0);

    // 1. campaigns
    let attacks = 0;
    const maxAttacks = Math.max(1, Math.ceil(mine.length / 8));
    const aggr = 0.54 - (s.difficulty - 1) * 0.02;
    const options = [];
    for (const c of borders) {
      const st = this.st(c);
      const avail = st.units.filter((u) => u.p === p && !u.moved && u.str >= 60);
      if (avail.length < 2) continue;
      const ids = avail.slice(0, Math.max(1, avail.length - 1)).map((u) => u.id);
      for (const t of this.hostileNeighbours(p, c)) {
        if (this.st(t).owner === "BEBAS" && this.rng() < 0.5) continue;
        const pv = this.previewCampaign(p, c, t, ids);
        const gap = this.lead(t, p);
        const score = pv.ratio - aggr + (gap > -15 ? 0.06 : 0) + (gap + pv.swing >= FLIP_MARGIN ? 0.08 : 0) + (this.st(t).owner === s.player ? (s.difficulty - 1) * 0.03 : 0);
        if (pv.ratio > aggr) options.push({ c, t, ids, score });
      }
    }
    options.sort((a, b) => b.score - a.score);
    const usedFrom = new Set();
    for (const o of options) {
      if (attacks >= maxAttacks || P.ap < 1 || P.funds < reserve + 15 * o.ids.length) break;
      if (usedFrom.has(o.c) || this.allied(p, this.st(o.t).owner) || this.rng() < 0.25) continue;
      const rep = this.campaign(p, o.c, o.t, o.ids);
      if (rep.ok) { attacks++; usedFrom.add(o.c); battles.push(rep); }
    }
    // 2. persuasion
    if (!this.antiHop() && P.ap > 0 && P.inf > 90 && P.funds > 300 && this.rng() < 0.15) {
      const targets = [...new Set(borders.flatMap((c) => this.hostileNeighbours(p, c)))].filter((t) => this.pujukChance(p, t) > 35);
      if (targets.length) { const t = pick(targets); const r = this.pujuk(p, t); if (r.ok && r.success) battles.push({ ok: true, pujuk: true, attacker: p, defender: null, to: t, msg: r.msg }); }
    }
    // 3. recruit where the border is thin
    const want = borders.slice().sort((a, b) => threat(b) - threat(a));
    for (const c of want) {
      if (P.ap < 1 || guard++ > 40) break;
      const st = this.st(c);
      const n = st.units.filter((u) => u.p === p).length;
      const need = Math.min(MAX_UNITS_PER_SEAT, 2 + Math.min(2, Math.floor(threat(c) / 4)) + (P.funds > 350 ? 1 : 0) + (P.funds > 700 ? 1 : 0));
      if (n >= need || st.rec) continue;
      const type = this.bestUnitType(c, p);
      if (P.funds < UNITS[type].cost + reserve) break;
      this.recruit(p, c, type);
    }
    if (nextE.in <= 6 && mine.length >= 8 && P.inf >= 200 && P.ap >= 3 && this.rng() < 0.2) this.jelajah(p);
    if (s.camp) {
      const mine2 = Object.keys(s.camp.contests).filter((c) => s.camp.contests[c].includes(p));
      const tight = mine2.map((c) => [c, Math.abs(this.standing(c, p).lead)]).sort((a, b) => a[1] - b[1]);
      if (tight.length && P.funds > CAMPAIGN.rally.cost + 120 && this.rng() < 0.55) this.rally(p, tight[0][0]);
      if (s.camp.week === CAMPAIGN.weeks && P.funds > CAMPAIGN.buses.cost + 150 && mine2.length >= 6 && this.rng() < 0.5) this.buses(p);
    }
    // 4. ceramah before an election, in the seats that are close
    if (nextE.in <= 6) {
      const close = mine.filter((c) => { const sup = this.st(c).sup; const top = Math.max(...Object.entries(sup).filter(([q]) => !this.allied(q, p)).map(([, v]) => v), 0); return (sup[p] || 0) - top < 10; });
      for (const c of close) { if (P.ap < 1 || P.funds < COST.ceramah + reserve) break; this.ceramah(p, c); }
    }
    // 5. develop
    guard = 0;
    while (P.ap > 0 && P.funds > 220 && guard++ < 8) {
      const c = pick(mine);
      const st = this.st(c);
      const k = st.dev[2] < 2 ? 2 : st.dev[0] <= st.dev[2] ? 0 : st.dev[1] < st.dev[2] ? 1 : 2;
      if (st.dev[k] >= DEV_MAX || this.developCost(p, c, k) + 120 > P.funds) continue;
      this.develop(p, c, k);
    }
    // 6. shuffle idle interior units towards the border
    for (const c of mine) {
      if (borders.includes(c)) continue;
      const st = this.st(c);
      const idle = st.units.filter((u) => u.p === p && !u.moved);
      if (idle.length <= 1) continue;
      const to = this.adj[c].filter((a) => this.st(a).owner === p && this.st(a).units.filter((u) => u.p === p).length < MAX_UNITS_PER_SEAT - 1);
      if (to.length) this.move(p, c, to.sort((a, b) => this.hostileNeighbours(p, b).length - this.hostileNeighbours(p, a).length)[0], idle.slice(1).map((u) => u.id));
    }
  }

  // Auto-manage: lets the AI spend the player's remaining action points on safe, defensive choices.
  autoManage(p) {
    const P = this.s.parties[p];
    const mine = this.seatsOf(p);
    let n = 0, guard = 0;
    const borders = mine.filter((c) => this.hostileNeighbours(p, c).length);
    for (const c of borders) {
      if (P.ap < 1) break;
      const st = this.st(c);
      if (st.units.filter((u) => u.p === p).length >= 2 || st.rec) continue;
      const type = this.bestUnitType(c, p);
      if (P.funds < UNITS[type].cost + 40) break;
      if (this.recruit(p, c, type).ok) n++;
    }
    while (P.ap > 0 && P.funds > 150 && guard++ < 30) {
      const c = mine[Math.floor(this.rng() * mine.length)];
      const st = this.st(c);
      const k = st.dev[2] < 2 ? 2 : st.dev[0] <= st.dev[2] ? 0 : st.dev[1] < st.dev[2] ? 1 : 2;
      if (st.dev[k] >= DEV_MAX || this.developCost(p, c, k) + 60 > P.funds) continue;
      if (this.develop(p, c, k).ok) n++;
    }
    return n;
  }

  // ------------------------------------------------------------ end of month
  endTurn() {
    if (this.s.camp?.desk) this.closeNomination();
    for (const k of Object.keys(this.s.goodwill)) this.s.goodwill[k] += (50 - this.s.goodwill[k]) * 0.04;
    const s = this.s;
    this.rng = mulberry32(s.seed + s.turn * 7919 + 13);
    const battles = [];
    const order = Object.keys(s.parties).filter((p) => p !== s.player).sort((a, b) => hashStr(a + s.turn) - hashStr(b + s.turn));
    this.aiFocus();
    for (const p of order) this.aiTurn(p, battles);
    let divisions = null;
    for (const p of Object.keys(s.parties)) { const d = this.divisionWork(p); if (p === s.player) divisions = d; }
    this.stepMood();
    this.drift();
    // move the calendar on: one month in the campaign, else `step` months, stopping the month before polling day
    // (nomination day) and then on polling day itself
    const poll = s.nextState < s.nextNat ? s.nextState : s.nextNat;
    let to = s.turn + (s.camp ? 1 : this.step);
    to = s.turn < poll - 1 ? Math.min(to, poll - 1) : Math.min(to, poll);
    s.turn = Math.max(s.turn + 1, to);
    const event = this.randomEvent();
    const vacancy = this.maybeVacancy();
    let election = null, byelection = null, fall = null;
    if (s.turn >= s.nextNat) {
      s.prk = null;
      election = this.nationalElection();
      s.nextNat = s.turn + ELECTION_CYCLE; s.dissolved = false;
      if (s.nextState <= s.turn) s.nextState = s.turn + 1;
    } else {
      byelection = this.resolveByElection();
      if (s.turn >= s.nextState) { election = this.stateElections(); s.nextState = s.turn + ELECTION_CYCLE; }
      fall = this.checkConfidence();
    }
    if (election) s.camp = null;
    const history = election ? null : this.historyTick();
    const stances = this.issueTick(!!history || !!election);
    let nomination = null;
    if (!s.camp && s.turn + 1 === s.nextNat) nomination = this.startCampaign("national");
    else if (!s.camp && s.turn + 1 === s.nextState && s.nextState < s.nextNat) nomination = this.startCampaign("state");
    if (!this.seatsOf(s.player).length && !this.unitsOf(s.player).length) s.lost = true;
    if (!s.won && this.seatsOf(s.player).length === this.codes.length) s.won = { turn: s.turn, kind: "unify" };
    this.beginMonth();
    return { battles, event, election, vacancy, byelection, fall, divisions, nomination, history, stances };
  }

  // ------------------------------------------------------------ the campaign period
  // Nomination day opens the month before polling day. Each side puts up one candidate per seat
  // where it has a following; the big coalitions contest nearly every seat. Within a coalition (and
  // between pact partners) the seat goes to the sitting MP's party; otherwise to the partner with the
  // best chance of winning it, counting the candidate it would name. A seat with a single nomination
  // is won unopposed.
  // Before the papers are filed the player negotiates (the nomination desk): partners propose swaps
  // or demand seats, and the player may step aside, claim a partner's seat, stand against an ally or
  // try an open seat. Every deal moves the goodwill between partners, which decides how loyally their
  // voters follow each other and whether an angry partner fields spoilers. The month is then played
  // as three campaign weeks.
  contests(c) { return this.s.camp?.contests[c] || []; }
  // blocs with a big enough national following to contest almost everywhere
  majorBlocs() {
    const w = {}; let all = 0;
    for (const c of this.codes) for (const [q, v] of Object.entries(this.st(c).sup)) { if (q === "BEBAS") continue; const b = this.blocOf(q); w[b] = (w[b] || 0) + v; all += v; }
    return Object.keys(w).filter((b) => w[b] >= all * CAMPAIGN.majorShare);
  }
  // goodwill between two parties, 0 to 100; 50 is neutral
  gwKey(p, q) { return p < q ? `${p}|${q}` : `${q}|${p}`; }
  goodwill(p, q) { return this.s.goodwill?.[this.gwKey(p, q)] ?? 50; }
  addGoodwill(p, q, d) { const k = this.gwKey(p, q); this.s.goodwill[k] = clamp((this.s.goodwill[k] ?? 50) + d, 0, 100); }
  // how loyally a stood-down partner's voters follow the pact candidate
  transferFactor(p, q) { return clamp(0.55 + this.goodwill(p, q) / 110, 0.55, 1.2); }
  // the person a party would name in a seat: its local figure, else its strongest free name in the state
  candidateFor(p, c, taken = null) {
    const key = `${p}|${c}`;
    if (!taken && this._cand?.has(key)) return this._cand.get(key);
    const sc = this.sc, free = (i) => this.s.used[i] === undefined && !taken?.has(i);
    let best = sc.seats[c].res.find((r) => r[1] === p && free(r[0]))?.[0] ?? null, bv = -1;
    if (best === null) for (const code of this.stateSeats[this.seat(c).state]) for (const r of sc.seats[code].res) if (r[1] === p && free(r[0]) && r[3] > bv) { bv = r[3]; best = r[0]; }
    if (!taken) (this._cand ||= new Map()).set(key, best);
    return best;
  }
  // While the desk is open: who each party would actually name, one seat per person, its default seats first
  previewCand(p, c) {
    const camp = this.s.camp;
    if (this._prev?.turn !== this.s.turn) this._prev = { turn: this.s.turn, maps: {} };
    let map = this._prev.maps[p];
    if (!map) {
      const lists = camp.defaults || camp.contests, seats = Object.keys(lists), taken = new Set();
      map = this._prev.maps[p] = {};
      for (const x of [...seats.filter((x) => lists[x].includes(p)), ...seats.filter((x) => !lists[x].includes(p))]) {
        if (this.st(x).owner === p) continue;
        const i = this.candidateFor(p, x, taken); map[x] = i; if (i != null) taken.add(i);
      }
    }
    return map[c] ?? null;
  }
  candKar(c, q) { const i = this.s.camp?.cands?.[c]?.[q] ?? (this.s.camp?.desk ? this.previewCand(q, c) : this.candidateFor(q, c)); return i == null ? 45 : this.stats(i).kar; }
  // the chance that q wins c if it carries its side's flag, on today's support, the projected swing and its candidate
  winChance(c, q, list) {
    const ballot = list.filter((x) => x === "BEBAS" || x === q || !this.allied(x, q));
    if (!ballot.includes(q)) ballot.push(q);
    const res = this.seatVote(c, 0, this.s.camp?.proj || null, ballot);
    if (res.length === 1) return res[0].party === q ? 1 : 0;
    const mine = res.find((r) => r.party === q)?.pct ?? 0, best = Math.max(...res.filter((r) => r.party !== q).map((r) => r.pct));
    return 1 / (1 + Math.exp(-(mine - best) / 4));
  }
  nominate(c, major = [], skip = null) {
    const st = this.st(c), side = {};
    for (const [q, v] of Object.entries(st.sup)) {
      if (q === skip) continue;
      const b = q === "BEBAS" ? "BEBAS" : this.blocOf(q), e = (side[b] ||= { v: 0, cand: null, top: -1 });
      e.v += v;
      if (q === st.owner) { e.cand = q; e.top = 1e9; } else if (v > e.top) { e.cand = q; e.top = v; }
    }
    const need = (b) => (b === "BEBAS" ? CAMPAIGN.standBebas : major.includes(b) ? CAMPAIGN.standMajor : CAMPAIGN.stand);
    // the sitting MP's side comes first, so that a pact never asks an incumbent to stand aside
    const list = Object.entries(side).filter(([b, e]) => e.cand && (e.cand === st.owner || e.v >= need(b)))
      .sort((a, b) => (b[1].cand === st.owner) - (a[1].cand === st.owner) || b[1].v - a[1].v).map(([, e]) => e.cand);
    const stood = [];
    // partners in a pact agree on one candidate
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      if (list[i] !== "BEBAS" && list[j] !== "BEBAS" && this.allied(list[i], list[j])) { stood.push(list[j]); list.splice(j, 1); j--; }
    }
    // on each side the incumbent's party defends the seat; otherwise the partner most likely to win it carries the flag
    if (this.s.camp?.proj) for (let i = 0; i < list.length; i++) {
      const cur = list[i];
      if (cur === "BEBAS" || cur === st.owner) continue;
      if (st.owner && st.owner !== skip && st.owner !== "BEBAS" && this.allied(st.owner, cur) && !list.includes(st.owner)) { list[i] = st.owner; continue; }
      let best = cur, bw = -1;
      for (const q of Object.keys(st.sup)) {
        if (q === "BEBAS" || q === skip || (st.sup[q] || 0) < 1 || !this.s.parties[q] || !this.allied(q, cur) || (q !== cur && list.includes(q))) continue;
        const w = this.winChance(c, q, list);
        if (w > bw + 1e-9) { bw = w; best = q; }
      }
      list[i] = best;
    }
    return { list, stood };
  }
  startCampaign(type) {
    const s = this.s, poll = type === "national" ? s.nextNat : s.nextState;
    const seats = type === "national" ? this.codes : this.codes.filter((c) => !FT(this.seat(c).state));
    this._cand = new Map(); this._desk = null; this._prev = null;
    s.camp = { type, poll, week: 1, contests: {}, unopposed: {}, kinds: {}, pacts: 0, rally: {}, buses: {}, dropped: [], events: [], drift: this.pollingSwing(),
      desk: true, major: this.majorBlocs(), lineup: null, cands: {}, talks: [] };
    s.camp.proj = this.electionSwing(1, 0);
    for (const c of seats) { const { list, stood } = this.nominate(c, s.camp.major); s.camp.contests[c] = list; s.camp.pacts += stood.length; }
    s.camp.defaults = JSON.parse(JSON.stringify(s.camp.contests));
    s.camp.talks = this.talks(s.player);
    this.tallyContests();
    return { type, poll, desk: true };
  }
  tallyContests() {
    const camp = this.s.camp, kinds = { straight: 0, three: 0, multi: 0, unopposed: 0 }, unopposed = {};
    for (const [c, list] of Object.entries(camp.contests)) {
      if (list.length === 1) { unopposed[c] = list[0]; kinds.unopposed++; }
      else if (list.length > 1) kinds[list.length === 2 ? "straight" : list.length === 3 ? "three" : "multi"]++;
    }
    camp.kinds = kinds; camp.unopposed = unopposed;
  }
  // Partners open talks on nomination eve: a swap of seats, or a demand for one of yours.
  talks(p) {
    const camp = this.s.camp, out = [], busy = new Set();   // a seat is on the table in one offer at most
    if (!this.s.parties[p]) return out;
    const odds = (c, q) => this.winChance(c, q, camp.contests[c]);
    const mine = Object.keys(camp.contests).filter((c) => camp.contests[c].includes(p) && this.st(c).owner !== p);
    const partners = [...new Set(Object.values(camp.contests).flat())].filter((q) => q !== p && q !== "BEBAS" && this.s.parties[q] && this.allied(p, q));
    for (const q of partners) {
      // the seat of yours the partner covets: one it could win, and not too precious to you
      const want = mine.filter((c) => !busy.has(c)).map((c) => ({ c, wq: odds(c, q), wp: odds(c, p) }))
        .filter((x) => x.wq >= 0.08).sort((a, b) => b.wq - b.wp * 0.5 - (a.wq - a.wp * 0.5))[0];
      if (!want) continue;
      // in exchange, the seat of its own that you would win best, as long as it values that one less
      const give = Object.keys(camp.contests).filter((c) => camp.contests[c].includes(q) && this.st(c).owner !== q && !busy.has(c))
        .map((c) => ({ c, wq: odds(c, q), wp: odds(c, p) })).filter((x) => x.wq < want.wq).sort((a, b) => b.wp - a.wp)[0];
      const gw = this.goodwill(p, q);
      if (give && gw >= 30) { out.push({ kind: "swap", q, take: want.c, give: give.c, wq: want.wq, wp: want.wp, gq: give.wq, gp: give.wp }); busy.add(want.c); busy.add(give.c); }
      else if (want.wq >= want.wp - 0.03 || gw < 40) { out.push({ kind: "demand", q, take: want.c, wq: want.wq, wp: want.wp }); busy.add(want.c); }
      if (out.length >= 4) break;
    }
    return out;
  }
  // what a partner asks for a seat it was given: a fair claim is cheap, a greedy one costs dear,
  // and a partner with little goodwill left will not hear of it; nobody gives up a sitting MP's seat
  claimTerms(p, c, q) {
    const st = this.st(c), l = this.s.camp.defaults[c], wp = this.winChance(c, p, l), wq = this.winChance(c, q, l), K = CAMPAIGN.claim;
    if (st.owner === q) return { ok: false, why: "incumbent", wp, wq };
    const gap = wq - wp;
    if (gap <= K.fairGap) return { ok: true, fair: true, inf: K.fairInf, gw: -K.fairGw, wp, wq };
    if (this.goodwill(p, q) < K.minGw) return { ok: false, why: "goodwill", wp, wq };
    return { ok: true, fair: false, inf: K.inf + Math.round(gap * 20), gw: -Math.min(20, K.gw + Math.round(gap * 30)), wp, wq };
  }
  // The player's side of nomination day: every seat where the party could file papers, with what it may do there.
  //  mine: the coalition's candidate here is the party       → stand | down (leave it to a partner, or to no one)
  //  ally: a partner is the candidate                        → leave | claim (on the partner's terms) | clash
  //  open: nobody on the party's side stands                 → skip | stand
  deskRows(p) {
    const camp = this.s.camp; if (!camp?.defaults) return [];
    if (this._desk?.p === p && this._desk.turn === this.s.turn) return this._desk.rows;
    const rows = [];
    for (const [c, list] of Object.entries(camp.defaults)) {
      const st = this.st(c), mine = st.sup[p] || 0;
      if (list.includes(p)) { rows.push({ c, kind: "mine", opts: ["stand", "down"], wp: this.winChance(c, p, list) }); continue; }
      const ally = list.find((q) => q !== "BEBAS" && this.allied(p, q));
      // a partner's seat: the coalition's voters mostly follow whoever carries the flag, so any of them can be asked for
      if (ally) { const t = this.claimTerms(p, c, ally); rows.push({ c, kind: "ally", ally, terms: t, wp: t.wp, wq: t.wq, opts: t.ok ? ["leave", "claim", "clash"] : ["leave", "clash"] }); continue; }
      if (mine >= CAMPAIGN.standOpen) rows.push({ c, kind: "open", opts: ["skip", "stand"], wp: this.winChance(c, p, list) });
    }
    this._desk = { p, turn: this.s.turn, rows };
    return rows;
  }
  // Work out (and with apply, carry out) a set of nomination choices: talks, seats, influence and goodwill.
  // choices: { [seat]: option, talk0: "accept" | "decline", ... }. What the party cannot afford is dropped, in seat order.
  planNomination(p, choices = {}, apply = false) {
    const camp = this.s.camp, P = this.s.parties[p], rows = this.deskRows(p), K = CAMPAIGN.talk;
    const contests = apply ? camp.contests : JSON.parse(JSON.stringify(camp.contests));
    let budget = P ? P.inf : 0;
    const gw = {}, bump = (q, d) => (gw[q] = (gw[q] || 0) + d), touched = new Set();
    const out = { down: [], claim: [], clash: [], open: [], swaps: [], conceded: [], refused: [], spoilers: [] };
    const swap = (c, a, b) => (contests[c] = contests[c].map((x) => (x === a ? b : x)));
    (camp.talks || []).forEach((o, i) => {
      const yes = choices["talk" + i] === "accept";
      if (o.kind === "swap") {
        if (yes) { swap(o.take, p, o.q); swap(o.give, o.q, p); touched.add(o.take); touched.add(o.give); bump(o.q, K.swap); out.swaps.push(i); }
        else bump(o.q, -K.decline);
      } else if (yes) { swap(o.take, p, o.q); touched.add(o.take); bump(o.q, K.concede); out.conceded.push(o.take); }
      else { bump(o.q, -K.refuse); out.refused.push(o.take); }
    });
    const against = {};
    for (const r of rows) {
      const ch = touched.has(r.c) ? null : choices[r.c];
      if (!ch || ch === r.opts[0] || !r.opts.includes(ch)) continue;
      if (ch === "down") {
        const heir = this.nominate(r.c, camp.major, p).list.find((q) => q !== "BEBAS" && q !== p && this.allied(p, q));
        contests[r.c] = contests[r.c].filter((q) => q !== p).concat(heir && !contests[r.c].includes(heir) ? [heir] : []);
        if (heir) bump(heir, K.stepAside);
        out.down.push(r.c);
      } else if (ch === "claim") {
        if (!r.terms.ok || budget < r.terms.inf) continue;
        budget -= r.terms.inf; bump(r.ally, r.terms.gw); swap(r.c, r.ally, p); out.claim.push(r.c);
      } else if (ch === "clash") {
        if (budget < CAMPAIGN.clashInf) continue;
        budget -= CAMPAIGN.clashInf; bump(r.ally, -CAMPAIGN.clashGw); contests[r.c].push(p); out.clash.push(r.c); against[r.ally] = (against[r.ally] || 0) + 1;
      } else if (ch === "stand") { contests[r.c].push(p); out.open.push(r.c); }
    }
    // a partner that is crossed, or whose goodwill runs out, puts up spoilers in seats of yours where it has a following
    for (const q of Object.keys(gw)) {
      const after = this.goodwill(p, q) + gw[q], k = Math.min(3, (against[q] || 0) + (after < K.spoilAt ? 1 : 0));
      if (!k) continue;
      const seats = Object.keys(contests).filter((c) => contests[c].includes(p) && !contests[c].includes(q) && (this.st(c).sup[q] || 0) >= 2)
        .sort((a, b) => (this.st(b).sup[q] || 0) - (this.st(a).sup[q] || 0)).slice(0, k);
      for (const c of seats) contests[c].push(q);
      if (seats.length) out.spoilers.push({ q, seats });
    }
    const n = Object.values(contests).filter((l) => l.includes(p)).length;
    if (apply && P) { P.inf = budget; for (const [q, d] of Object.entries(gw)) this.addGoodwill(p, q, d); }
    return { inf: (P ? P.inf : 0) - budget, n, gw, out };
  }
  deskCost(p, choices = {}) { return this.planNomination(p, choices, false); }
  // File the papers: the player's choices are carried out and every side names its candidates.
  closeNomination(p = this.s.player, choices = {}) {
    const s = this.s, camp = s.camp;
    if (!camp?.desk) return null;
    const plan = s.parties[p] ? this.planNomination(p, choices, true) : { out: null };
    camp.desk = false; camp.lineup = plan.out;
    const taken = new Set();
    for (const [c, list] of Object.entries(camp.contests)) {
      camp.cands[c] = {};
      for (const q of list) if (q !== "BEBAS" && q !== this.st(c).owner) { const i = this.candidateFor(q, c, taken); if (i != null) { taken.add(i); camp.cands[c][q] = i; } }
    }
    this._cand = new Map(); this._desk = null; this._prev = null;
    this.tallyContests();
    camp.polls = [this.poll()];
    const v = { n: Object.keys(camp.contests).length, u: camp.kinds.unopposed };
    this.log("election", camp.type === "national" ? M("NOMINATION DAY: candidates are named in {n} parliamentary seats; {u} are won unopposed. Polling day is at the end of the month.", v) : M("NOMINATION DAY: candidates are named for the state elections; {u} seats are won unopposed. Polling day is at the end of the month.", v));
    const L = plan.out, nm = (cs) => cs.map((c) => this.seat(c).name).join(", ");
    if (L) {
      for (const i of L.swaps) { const o = camp.talks[i]; this.log("info", M("{party} and {ally} swap seats: {party} takes {give}, {ally} takes {take}.", { party: { p }, ally: { p: o.q }, give: this.seat(o.give).name, take: this.seat(o.take).name }), { seats: [o.give, o.take], parties: [p, o.q] }); }
      for (const c of L.clash) { const q = this.deskRows(p).find((r) => r.c === c)?.ally; this.log("warn", M("{party} fields its own candidate against its partner {ally} in {seat}.", { party: { p }, ally: { p: q }, seat: this.seat(c).name }), { seats: [c], parties: [p, q] }); }
      if (L.claim.length) this.log("info", M("{party} takes over {n} seats from its partners for this election.", { party: { p }, n: L.claim.length }), { parties: [p] });
      for (const x of L.spoilers) this.log("warn", M("Angry at {party}, {ally} fields its own candidates against it in {seats}.", { party: { p }, ally: { p: x.q }, seats: nm(x.seats) }), { seats: x.seats, parties: [p, x.q] });
    }
    return { type: camp.type, poll: camp.poll, kinds: camp.kinds, pacts: camp.pacts, seats: Object.keys(camp.contests).length, unopposed: camp.unopposed, lineup: L };
  }
  // A seat-by-seat projection on today's support and the national mood, without the luck of the day.
  poll() {
    const camp = this.s.camp, seats = {}, close = [];
    const swing = this.electionSwing(1, (camp?.week || 0) / (CAMPAIGN.weeks + 1));
    for (const c of Object.keys(camp?.contests || {})) {
      const res = this.seatVote(c, 0, swing), w = res[0];
      seats[w.party] = (seats[w.party] || 0) + 1;
      if (res[1]) close.push({ c, party: w.party, second: res[1].party, margin: w.pct - res[1].pct });
    }
    close.sort((a, b) => a.margin - b.margin);
    return { week: camp?.week || 0, seats, close: close.slice(0, 12) };
  }
  canDrop(p, c) {
    const camp = this.s.camp, st = this.st(c);
    if (!camp || camp.week !== 1) return M("Candidates can only be changed in the first week of the campaign.");
    if (st.owner !== p || !this.contests(c).includes(p)) return M("Only your own sitting MPs can be dropped.");
    if (camp.dropped.includes(c)) return M("You have already named a new candidate here.");
    return null;
  }
  // The incumbents a party might want to replace: low karisma or shaky loyalty.
  weakIncumbents(p) {
    return this.seatsOf(p).filter((c) => this.contests(c).includes(p) && !this.s.camp.dropped.includes(c))
      .map((c) => ({ c, mp: this.st(c).mp, kar: this.stats(this.st(c).mp).kar, loy: this.loyalty(this.st(c).mp) }))
      .filter((x) => x.kar < 46 || x.loy < 45).sort((a, b) => a.kar - b.kar).slice(0, 6);
  }
  // Drop a sitting MP for a fresh face. A dropped MP with little loyalty may stand as an independent.
  dropCandidate(p, c) {
    const err = this.canDrop(p, c);
    if (err) return { ok: false, msg: err };
    const s = this.s, st = this.st(c), old = st.mp, loy = this.loyalty(old), name = this.person(old).ballot;
    s.camp.dropped.push(c);
    const fresh = this.pickCandidate(p, c);
    delete s.used[old]; st.mp = fresh; s.used[fresh] = c;
    this.shift(c, p, CAMPAIGN.freshFace);
    const rebel = this.rng() < clamp(0.3 + (55 - loy) / 80, 0.08, 0.7);
    const v = { name, seat: this.seat(c).name, party: { p }, fresh: this.person(fresh).ballot };
    if (rebel) {
      const take = (st.sup[p] || 0) * 0.22;
      st.sup[p] -= take; st.sup.BEBAS = (st.sup.BEBAS || 0) + take;
      if (!s.camp.contests[c].includes("BEBAS")) s.camp.contests[c].push("BEBAS");
      delete s.camp.unopposed[c];
      this.log("warn", M("{name}, dropped by {party} in {seat}, files papers as an independent.", v), { seats: [c], parties: [p] });
      return { ok: true, rebel: true, msg: M("{fresh} is your new candidate in {seat}, but {name} is standing as an independent and splits the vote.", v) };
    }
    this.log("info", M("{party} drops {name} in {seat} for a new face, {fresh}.", v), { seats: [c], parties: [p] });
    return { ok: true, rebel: false, msg: M("{fresh} is your new candidate in {seat}. {name} accepts the decision.", v) };
  }
  // Ceramah perdana: the party leader's mega-rally in a seat the party contests, felt in its neighbours too.
  rally(p, c) {
    const camp = this.s.camp, P = this.s.parties[p];
    if (!camp) return { ok: false, msg: M("Ceramah perdana are held in the campaign period.") };
    if (!this.contests(c).includes(p)) return { ok: false, msg: M("You have no candidate in {seat}.", { seat: this.seat(c).name }) };
    if (camp.rally[p] === camp.week) return { ok: false, msg: M("Your leader has already held a ceramah perdana this week.") };
    const err = this.can(p, CAMPAIGN.rally.ap, CAMPAIGN.rally.cost);
    if (err) return { ok: false, msg: err };
    this.pay(p, CAMPAIGN.rally.ap, CAMPAIGN.rally.cost);
    camp.rally[p] = camp.week;
    const lead = this.leaderOf(p), kar = lead ? this.stats(lead.i).kar : 50;
    const gain = this.shift(c, p, (2 + kar / 40) * (0.85 + this.rng() * 0.3));
    let near = 0;
    for (const a of this.adj[c]) if (this.contests(a).includes(p)) { this.shift(a, p, 0.9); near++; }
    const b = this.blocOf(p);
    if (b in this.s.mood) { this.s.mood[b] = clamp(this.s.mood[b] + 0.12, -8, 8); this.centreMood(); }
    const crowd = Math.round((8 + kar / 6 + this.rng() * 10)) * 1000;
    this.log("battle", M("{party} holds a ceramah perdana in {seat}: a crowd of {n}.", { party: { p }, seat: this.seat(c).name, n: crowd.toLocaleString("en") }), { seats: [c], parties: [p] });
    const v = { seat: this.seat(c).name, n: crowd.toLocaleString("en"), x: gain.toFixed(1), m: near };
    const msg = near > 1 ? M("Ceramah perdana in {seat}: a crowd of {n}, +{x} support there and a lift in {m} neighbouring seats.", v)
      : near === 1 ? M("Ceramah perdana in {seat}: a crowd of {n}, +{x} support there and a lift in one neighbouring seat.", v)
      : M("Ceramah perdana in {seat}: a crowd of {n} and +{x} support there.", v);
    return { ok: true, gain, near, crowd, msg };
  }
  busTargets(p) {
    const m = CAMPAIGN.buses.margin;
    return Object.keys(this.s.camp?.contests || {}).filter((c) => this.contests(c).includes(p) && Math.abs(this.standing(c, p).lead) <= m);
  }
  // Balik mengundi: buses bring outstation voters home for the final week, in the marginal seats.
  buses(p) {
    const camp = this.s.camp;
    if (!camp) return { ok: false, msg: M("Buses home are laid on in the campaign period.") };
    if (camp.week < CAMPAIGN.weeks) return { ok: false, msg: M("Buses home run in the final week of the campaign.") };
    if (camp.buses[p]) return { ok: false, msg: M("Your buses are already booked.") };
    const err = this.can(p, CAMPAIGN.buses.ap, CAMPAIGN.buses.cost);
    if (err) return { ok: false, msg: err };
    const list = this.busTargets(p);
    if (!list.length) return { ok: false, msg: M("No marginal seat of yours is close enough for buses to matter.") };
    this.pay(p, CAMPAIGN.buses.ap, CAMPAIGN.buses.cost);
    camp.buses[p] = true;
    for (const c of list) this.shift(c, p, CAMPAIGN.buses.lift);
    this.log("info", M("{party} charters buses to bring outstation voters home: {n} marginal seats get a lift.", { party: { p }, n: list.length }), { parties: [p] });
    return { ok: true, seats: list, msg: M("Balik mengundi: buses for {n} marginal seats are booked.", { n: list.length }) };
  }
  // The week's campaign focus (one a week). Takes effect at once in the seats the party stands in.
  focusOptions(p) {
    const F = CAMPAIGN.focus, mine = this.campSeats(p), gov = mine.filter((c) => this.governsState(p, c));
    return [
      { id: "economy", cost: 0, n: mine.filter((c) => this.seat(c).cls !== "rural").length },
      { id: "pledges", cost: F.pledges.cost, n: gov.length, off: !gov.length },
      { id: "online", cost: F.online.cost, n: mine.length },
      { id: "debate", cost: 0, chance: this.debateChance(p) },
    ];
  }
  campSeats(p) { const k = this.s.camp?.contests || {}; return Object.keys(k).filter((c) => k[c].length > 1 && k[c].includes(p)); }   // contested seats it stands in
  governsState(p, c) { const g = this.govOf(this.seat(c).state); return !!g && (g.lead === p || g.partners.includes(p)); }
  debateChance(p) { const L = this.leaderOf(p); return clamp(0.2 + (L ? this.stats(L.i).kar : 45) / 170, 0.3, 0.75); }
  focusOf(p) { const f = this.s.camp?.focus?.[p]; return f && f.w === this.s.camp.week ? f : null; }
  campaignFocus(p, id) {
    const camp = this.s.camp, F = CAMPAIGN.focus;
    if (!camp || camp.desk) return { ok: false, msg: M("Pick the week's campaign focus once nominations close.") };
    if (this.focusOf(p)) return { ok: false, msg: M("You have already set this week's campaign focus.") };
    const opt = this.focusOptions(p).find((o) => o.id === id);
    if (!opt || opt.off) return { ok: false, msg: M("That focus is not open to you.") };
    if (this.s.parties[p].funds < opt.cost) return { ok: false, msg: M("Not enough funds (need RM{n}k).", { n: opt.cost }) };
    this.s.parties[p].funds -= opt.cost;
    const mine = this.campSeats(p), b = this.blocOf(p), r = { ok: true, id, seats: 0, gain: 0 };
    const lift = (list, f) => { for (const c of list) { const g = this.shift(c, p, f(c)); if (g > 0.05) { r.seats++; r.gain += g; } } };
    if (id === "economy") lift(mine, (c) => F.economy[this.seat(c).cls] ?? 0.3);
    else if (id === "pledges") lift(mine.filter((c) => this.governsState(p, c)), () => F.pledges.lift);
    else if (id === "online") lift(mine, () => F.online.lift);
    else if (id === "debate") {
      r.won = this.rng() < opt.chance;
      if (b in this.s.mood) { this.s.mood[b] = clamp(this.s.mood[b] + (r.won ? F.debate.win : F.debate.lose), -8, 8); this.centreMood(); }
      if (r.won) lift(mine, () => F.debate.lift);
      const L = this.leaderOf(p), v = { party: { p }, name: L ? this.person(L.i).ballot : "" };
      this.log("event", r.won ? M("{party}'s {name} wins the televised debate.", v) : M("{party}'s {name} stumbles in the televised debate.", v), { parties: [p] });
    }
    camp.focus ||= {};
    camp.focus[p] = { w: camp.week, id, won: r.won };
    const v = { n: r.seats, x: r.gain.toFixed(1) };
    r.msg = id === "debate" ? (r.won ? M("You win the debate: your coalition's mood lifts, and +{x} support across {n} seats.", v) : M("You lose the debate: your coalition's mood dips."))
      : r.seats ? M("+{x} support in all, across {n} seats.", v) : M("It made little difference.");
    return r;
  }
  // Every other party picks its focus for the week.
  aiFocus() {
    const s = this.s, camp = s.camp;
    if (!camp || camp.desk) return;
    for (const p of Object.keys(s.parties)) {
      if (p === s.player || p === "BEBAS" || this.focusOf(p)) continue;
      const opts = this.focusOptions(p).filter((o) => !o.off && s.parties[p].funds >= o.cost + 60);
      if (!opts.length || !this.campSeats(p).length) continue;
      const all = this.campSeats(p).length;
      const val = (o) => (o.id === "debate" ? all * (o.chance * 0.9 - 0.2) : o.id === "online" ? o.n * 0.4 : o.id === "pledges" ? o.n * 0.85 : o.n * 0.6) * (0.7 + this.rng() * 0.6);
      const best = opts.map((o) => ({ o, v: val(o) })).sort((a, b) => b.v - a.v)[0].o;
      this.campaignFocus(p, best.id);
    }
  }
  battlegrounds() {
    const camp = this.s.camp, out = [];
    if (!camp) return out;
    const swing = this.electionSwing(1, camp.week / (CAMPAIGN.weeks + 1));
    for (const c of Object.keys(camp.contests)) {
      const res = this.seatVote(c, 0, swing);
      if (res[1] && res[0].pct - res[1].pct < CAMPAIGN.battleground) out.push({ c, party: res[0].party, second: res[1].party, margin: res[0].pct - res[1].pct });
    }
    return out.sort((a, b) => a.margin - b.margin);
  }
  // A campaign week: the rivals campaign, things happen, the pollsters report.
  campaignEvents() {
    const s = this.s, out = [], parties = Object.keys(s.parties).filter((p) => p !== "BEBAS" && this.seatsOf(p).length + Object.values(s.camp.contests).filter((l) => l.includes(p)).length >= 3);
    if (!parties.length) return out;
    const pick = (a) => a[Math.floor(this.rng() * a.length)];
    const moodBy = (p, d) => { const b = this.blocOf(p); if (b in s.mood) { s.mood[b] = clamp(s.mood[b] + d, -8, 8); } };
    const seatOf = (p) => { const l = Object.keys(s.camp.contests).filter((c) => s.camp.contests[c].includes(p)); return l.length ? pick(l) : null; };
    const n = 1 + (this.rng() < 0.6 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const p = pick(parties), q = pick(parties.filter((x) => !this.allied(x, p))) || p, c = seatOf(p), r = this.rng();
      const v = { party: { p }, other: { p: q }, seat: c ? this.seat(c).name : "", state: c ? { st: this.seat(c).state } : "" };
      let m;
      if (r < 0.18) { moodBy(p, 0.6); m = M("A clip from a {party} ceramah goes viral overnight.", v); }
      else if (r < 0.33 && c) { moodBy(p, -0.5); m = M("A {party} candidate's remark at a forum in {seat} backfires badly.", v); }
      else if (r < 0.46 && c) { for (const x of this.stateSeats[this.seat(c).state]) if (this.inGov(s.federal.lead, x)) this.shift(x, s.federal.lead, 0.5); m = M("Floods hit {state}: relief work becomes the campaign.", v); }
      else if (r < 0.6 && c) { this.shift(c, p, 1.6); m = M("{party} draws a huge crowd in {seat}.", v); }
      else if (r < 0.72 && q !== p) { const w = this.rng() < 0.5 ? p : q; moodBy(w, 0.45); m = M("{party} and {other} leaders face off in a televised debate; {winner} is judged the winner.", { ...v, winner: { p: w } }); }
      else if (r < 0.84) { moodBy(p, 0.3); m = M("Cyber troopers flood social media for {party}.", v); }
      else { moodBy(p, 0.4); m = M("Fence-sitters break late towards {party}.", v); }
      out.push({ party: p, seat: c, msg: m });
      this.log("event", m, { parties: [p], seats: c ? [c] : [] });
    }
    this.centreMood();
    return out;
  }
  endWeek() {
    if (this.s.camp?.desk) this.closeNomination();   // papers not filed by hand: the coalition's line-up stands
    const s = this.s, camp = s.camp;
    if (!camp || camp.week >= CAMPAIGN.weeks) return null;
    this.rng = mulberry32(s.seed + s.turn * 7919 + camp.week * 104729);
    const battles = [];
    const order = Object.keys(s.parties).filter((p) => p !== s.player).sort((a, b) => hashStr(a + s.turn + camp.week) - hashStr(b + s.turn + camp.week));
    this.aiFocus();
    for (const p of order) this.aiTurn(p, battles);
    const events = this.campaignEvents();
    camp.week++;
    for (const p of Object.keys(s.parties)) { const P = s.parties[p]; P.ap = this.seatsOf(p).length || this.unitsOf(p).length ? this.maxAP(p) : 0; }
    for (const c of this.codes) { const st = s.seats[c]; st.rec = 0; for (const u of st.units) { u.moved = false; if (u.str < 100) u.str = Math.min(100, u.str + 10); } }
    const prev = camp.polls[camp.polls.length - 1], now = this.poll();
    camp.polls.push(now);
    return { week: camp.week, battles, events, poll: now, prev };
  }

  // ------------------------------------------------------------ history mode: lookups
  pidx(id) { this._pid ||= new Map(this.sc.people.map((r, i) => [r[0], i])); return this._pid.get(id) ?? -1; }
  // the seat a person sits for now (optionally: for that party), or null
  sitting(id, party = null) {
    const i = this.pidx(id); if (i < 0) return null;
    const c = this.s.used[i]; if (c === undefined || this.s.seats[c].mp !== i) return null;
    return !party || this.s.seats[c].owner === party ? c : null;
  }
  has(p) { return !!this.s.parties[p]; }
  n(p) { return this.seatsOf(p).length; }
  following(p) { let t = 0; for (const c of this.codes) t += this.s.seats[c].sup[p] || 0; return t; }
  governs(p) { const f = this.s.federal; return !!f && (f.lead === p || f.partners.includes(p)); }
  govParties() { const f = this.s.federal; return [f.lead, ...f.partners].filter((p) => this.s.parties[p]); }
  govSeats() { const n = this.seatCounts(); return this.govParties().reduce((a, p) => a + (n[p] || 0), 0); }
  leaderIs(p, id) { const L = this.leaderRow(p); return !!L && L[0] === this.pidx(id); }
  feud(a, b) { const t = this.s.attacks[[a, b].sort().join("|")]; return t !== undefined && this.s.turn - t < 12; }
  // the strongest party in a seat that is not allied with `p`
  rivalIn(c, p) { let best = null, bv = 3; for (const [q, v] of Object.entries(this.s.seats[c].sup)) if (q !== "BEBAS" && v > bv && !this.allied(q, p)) { bv = v; best = q; } return best; }
  stateCount(state, p) { return (this.stateSeats[state] || []).filter((c) => this.s.seats[c].owner === p).length; }
  // the share of a state's seats held by its government
  stateShare(state) { const g = this.s.stateGov[state], all = this.stateSeats[state] || []; if (!g || !all.length) return 1; return [g.lead, ...g.partners].reduce((a, p) => a + this.stateCount(state, p), 0) / all.length; }
  sheratonCount() {
    const n = this.seatCounts(), ids = ["39C6H", "EZTZ6", "Q00F7", "XCY7K", "G5N62", "TM7QF", "2XB94"];
    return ["BERSATU", "UMNO", "PAS", "MCA", "MIC"].reduce((a, p) => a + (n[p] || 0), 0) + ids.filter((id) => this.sitting(id, "PKR")).length;
  }

  // ------------------------------------------------------------ history mode: what an event can do
  hMood(b, d) { if (!b) return; this.s.mood[b] = clamp((this.s.mood[b] || 0) + d, -8, 8); this.centreMood(); }
  hLeader(p, id, title) {
    const i = this.pidx(id); if (i < 0 || !this.s.parties[p]) return false;
    this.s.leaders[p] = [i, title]; this._leaders = null; this._stats.clear();
    return true;
  }
  hNewParty(code, en, bm, leaderId = null, title = null) {
    const s = this.s;
    if (!s.parties[code]) {
      const meta = this.sc.parties[code] || { en, bm, coal: "ALONE", won: 0, ran: 10, votes: 0 };
      this.sc.parties[code] = meta; s.born[code] = meta;
      s.parties[code] = { funds: 150, inf: 30, ap: 0, seats0: 0, manifesto: PARTY_MANIFESTO[code] || "sara" };
      s.bloc[code] = code;
    }
    if (leaderId) this.hLeader(code, leaderId, title);
  }
  // a sitting MP takes the seat, the machinery and a share of the old party's vote to another party
  hCross(c, to, share = 0.5) {
    const st = this.st(c), old = st.owner; if (old === to) return;
    const take = (st.sup[old] || 0) * share;
    st.sup[old] = (st.sup[old] || 0) - take; st.sup[to] = (st.sup[to] || 0) + take;      // not through shift(): the cap is for campaigning
    st.owner = to; st.ground = 0; st.base = { ...st.sup }; this.s.loy[st.mp] = 72;
    for (const u of st.units) if (u.p === old) u.p = to;
    if (!st.units.some((u) => u.p === to)) this.addUnit(c, to, "petugas");
  }
  // named MPs, then the least loyal, cross from one party to another; returns the seats that moved
  hSplit(from, to, { ids = [], n = 0, where = null, share = 0.5 } = {}) {
    const moved = [];
    for (const id of ids) { const c = this.sitting(id, from); if (c) { this.hCross(c, to, share); moved.push(c); } }
    if (n > moved.length) {
      const lead = this.leaderRow(from)?.[0];
      const pool = this.seatsOf(from).filter((c) => this.st(c).mp !== lead && (!where || where(c)))
        .sort((a, b) => this.loyalty(this.st(a).mp) - this.loyalty(this.st(b).mp) || (a < b ? -1 : 1));
      for (const c of pool) { if (moved.length >= n) break; this.hCross(c, to, share); moved.push(c); }
    }
    return moved;
  }
  // across the seats that match, a fraction of one party's following moves to another
  hSeed(to, from, frac, where = null) {
    for (const c of this.codes) {
      if (where && !where(c)) continue;
      const st = this.st(c), v = st.sup[from] || 0; if (v < 2) continue;
      const take = v * frac; st.sup[from] = v - take; st.sup[to] = (st.sup[to] || 0) + take;
      const bt = (st.base[from] || 0) * frac; st.base[from] = (st.base[from] || 0) - bt; st.base[to] = (st.base[to] || 0) + bt;
    }
  }
  hJoin(p, bloc, en = null, bm = null) {
    const s = this.s; if (!s.parties[p]) return;
    if (!this.sc.coalitions[bloc] && !this.sc.parties[bloc]) { const m = { en: en || bloc, bm: bm || en || bloc }; this.sc.coalitions[bloc] = m; s.bornCo[bloc] = m; }
    const old = s.bloc[p];
    s.bloc[p] = bloc;
    s.pacts = s.pacts.filter(([a, b]) => a !== p && b !== p && !(a === bloc && b === old && old === p));
    if (s.mood[bloc] === undefined) s.mood[bloc] = s.mood[old] || 0;
  }
  hLeave(p) {
    const s = this.s; if (!s.parties[p] || s.bloc[p] === p) return;
    s.bloc[p] = p;
    for (const g of [s.federal, ...Object.values(s.stateGov)]) if (g.lead !== p) g.partners = g.partners.filter((x) => this.allied(x, g.lead));
  }
  hPact(a, b) { if (this.s.parties[a] && this.s.parties[b] && !this.allied(a, b)) this.s.pacts.push([this.blocOf(a), this.blocOf(b)]); }
  // a coalition takes a new name: every member moves with it
  hRebloc(old, neu, en, bm) {
    const s = this.s;
    if (!this.sc.coalitions[neu]) { const m = { en, bm }; this.sc.coalitions[neu] = m; s.bornCo[neu] = m; }
    for (const p of Object.keys(s.bloc)) if (s.bloc[p] === old && p !== old) s.bloc[p] = neu;
    if (s.parties[old] && s.bloc[old] === old && old !== neu) s.bloc[old] = neu;      // a party that stood alone under its own name
    s.pacts = s.pacts.map(([a, b]) => [a === old ? neu : a, b === old ? neu : b]);
    if (s.mood[old] !== undefined) { s.mood[neu] = s.mood[old]; delete s.mood[old]; }
  }
  // one party becomes another (a new name, or a merger into a party that already exists)
  hRename(old, neu, en = null, bm = null) {
    const s = this.s; if (!s.parties[old] || old === neu) return;
    const merge = !!s.parties[neu];
    if (!merge) {
      const meta = this.sc.parties[neu] || { ...this.sc.parties[old], en: en || neu, bm: bm || en || neu, leader: undefined };
      this.sc.parties[neu] = meta; s.born[neu] = meta;
      s.parties[neu] = s.parties[old];
      s.bloc[neu] = s.bloc[old] === old ? neu : s.bloc[old];
      if (!s.leaders[neu] && this.leaderRow(old)) s.leaders[neu] = this.leaderRow(old).slice();
    } else { s.parties[neu].funds += Math.max(0, s.parties[old].funds); s.parties[neu].inf = Math.min(400, s.parties[neu].inf + s.parties[old].inf * 0.5); }
    for (const c of this.codes) {
      const st = s.seats[c];
      if (st.owner === old) { st.owner = neu; if (merge) this.s.loy[st.mp] = 70; }
      const had = st.sup[old] || 0;
      for (const k of ["sup", "base"]) if (st[k][old] !== undefined) { st[k][neu] = (st[k][neu] || 0) + st[k][old]; delete st[k][old]; }
      if (merge && had > 1) this.shiftAway(c, neu, had * 0.25);       // not every voter follows a merger
      for (const u of st.units) if (u.p === old) u.p = neu;
    }
    s.pacts = s.pacts.map(([a, b]) => [a === old ? (merge ? this.blocOf(neu) : neu) : a, b === old ? (merge ? this.blocOf(neu) : neu) : b]).filter(([a, b]) => a !== b);
    for (const g of [s.federal, ...Object.values(s.stateGov)]) {
      if (g.lead === old) g.lead = neu;
      g.partners = [...new Set(g.partners.map((x) => (x === old ? neu : x)))].filter((x) => x !== g.lead);
    }
    if (s.mood[old] !== undefined) { if (!merge) s.mood[neu] = s.mood[old]; delete s.mood[old]; }
    if (s.player === old) s.player = neu;
    delete s.parties[old]; delete s.bloc[old]; delete s.leaders[old];
    this._leaders = null; this._stats.clear();
  }
  // after a realignment: who commands the Dewan Rakyat? `prefer` is tried first, then the sitting government.
  hGov(prefer = null) {
    const s = this.s, counts = this.seatCounts(), total = this.codes.length, f = s.federal, old = f.lead;
    const side = (lead) => { const ps = Object.keys(s.parties).filter((q) => q !== "BEBAS" && counts[q] && (q === lead || this.allied(q, lead))); return { ps, n: ps.reduce((a, q) => a + counts[q], 0) }; };
    let lead = null, got = null;
    for (const cand of [prefer, old]) { if (!cand || !s.parties[cand]) continue; const x = side(cand); if (x.n * 2 > total) { lead = cand; got = x; break; } }
    if (!lead) { const alt = this.formGovernment(counts, total); if (alt.majority) { lead = alt.lead; got = { ps: [alt.lead, ...alt.partners], n: alt.seats }; } }
    if (!lead) { f.partners = f.partners.filter((q) => this.allied(q, f.lead) && counts[q]); return { changed: false, minority: true, lead: old, n: side(old).n, total }; }
    s.federal = { lead, partners: got.ps.filter((q) => q !== lead) };
    for (const a of got.ps) for (const b of got.ps) if (a < b && !this.allied(a, b)) s.pacts.push([this.blocOf(a), this.blocOf(b)]);
    if (lead !== old) { s.govChange = s.turn; if (!s.won && lead === s.player) s.won = { turn: s.turn, kind: "pm" }; }
    return { changed: lead !== old, lead, old, n: got.n, total };
  }
  // state governments after a realignment: partners who walked out are dropped, and a government left
  // without a majority of the state's seats gives way to an alliance that has one
  hStates() {
    const s = this.s, out = [];
    for (const [state, g] of Object.entries(s.stateGov)) {
      const all = this.stateSeats[state] || []; if (!all.length) continue;
      g.partners = g.partners.filter((x) => this.allied(x, g.lead));
      const counts = {}; for (const c of all) counts[s.seats[c].owner] = (counts[s.seats[c].owner] || 0) + 1;
      const have = Object.keys(counts).filter((q) => q === g.lead || this.allied(q, g.lead)).reduce((a, q) => a + counts[q], 0);
      if (have * 2 > all.length) { g.partners = Object.keys(counts).filter((q) => q !== g.lead && q !== "BEBAS" && this.allied(q, g.lead)); continue; }
      const alt = this.formGovernment(counts, all.length);
      if (alt.lead && alt.majority && alt.lead !== g.lead) {
        out.push({ state, old: g.lead, lead: alt.lead });
        this.log("election", M("{state} changes hands: {party} forms the state government (was {old}).", { state: { st: state }, party: { p: alt.lead }, old: { p: g.lead } }), { parties: [alt.lead, g.lead] });
        s.stateGov[state] = { lead: alt.lead, partners: alt.partners };
      }
    }
    return out;
  }

  // ------------------------------------------------------------ history mode: the events
  // Each month the events whose date has come are checked against their conditions. One that needs a
  // decision from the player waits a month for it; left unanswered, history takes its course.
  eventChoices(e) { return e.choices ? (typeof e.choices === "function" ? e.choices(this) : e.choices) : null; }
  historyTick() {
    const s = this.s; if (s.mode !== "history" || s.camp) return null;
    const out = [];
    if (s.pending) { const e = EVENT[s.pending.id]; s.pending = null; if (e && !s.hist.done[e.id] && e.needs(this).every((x) => x[1])) out.push(this.fireEvent(e, null)); }
    const now = this.year() * 12 + this.month();
    const start = s.year0 * 12 + s.month0;
    for (const e of EVENTS) {
      if (s.hist.done[e.id]) continue;
      const at = e.at[0] * 12 + e.at[1] - 1, until = e.until[0] * 12 + e.until[1] - 1;
      if (until < start) { s.hist.done[e.id] = { t: 0, out: "past" }; continue; }
      if (now < at) continue;
      if (now - this.step >= until) { s.hist.done[e.id] = { t: s.turn, out: "lapsed" }; continue; }
      if (!e.needs(this).every((x) => x[1])) continue;
      const actor = e.actor ? e.actor(this) : null;
      if (e.choices && actor && actor === s.player && !s.autoHistory) { if (!out.length) { s.pending = { id: e.id, turn: s.turn }; out.push({ id: e.id, pending: true }); } break; }
      out.push(this.fireEvent(e, null));
      if (out.length >= 2) break;
    }
    return out.length ? out : null;
  }
  fireEvent(e, choice) {
    const s = this.s, list = this.eventChoices(e);
    const pick = list ? list.find((x) => x.id === choice) || list.find((x) => x.hist) || list[0] : null;
    const before = { counts: this.seatCounts(), lead: s.federal.lead };
    const res = e.run(this, pick ? pick.id : null) || {};
    const out = res.out || "fired";
    s.hist.done[e.id] = { t: s.turn, out, choice: pick ? pick.id : null };
    const seats = res.seats || [], parties = (res.parties || []).filter((p) => s.parties[p]);
    this.log("history", M("{title}. {text}", { title: M(e.title), text: res.text || M("History takes its course.") }), { seats, parties });
    return { id: e.id, out, choice: pick ? pick.id : null, text: res.text || null, seats, parties, before, after: { counts: this.seatCounts(), lead: s.federal.lead } };
  }
  // the player's answer to the event that is waiting
  decide(choice) {
    const s = this.s, id = s.pending?.id; if (!id) return null;
    s.pending = null;
    const e = EVENT[id]; if (!e || s.hist.done[id]) return null;
    return this.fireEvent(e, choice);
  }
  // for the History page: every event from this game's start onward, with its conditions as they stand
  historyStatus() {
    const s = this.s, start = s.year0 * 12 + s.month0, now = this.year() * 12 + this.month(), out = [];
    for (const e of EVENTS) {
      const at = e.at[0] * 12 + e.at[1] - 1, until = e.until[0] * 12 + e.until[1] - 1;
      if (until < start || at > start + 12 * 22) continue;
      const done = s.hist.done[e.id];
      let needs = null;
      if (!done && at - now <= 36) { try { needs = e.needs(this); } catch { needs = null; } }
      out.push({ id: e.id, title: e.title, history: e.history, at: e.at, done: done || null, due: !done && now >= at, soon: !done && now < at && at - now <= 36, needs, pending: s.pending?.id === e.id });
    }
    return out;
  }

  // ------------------------------------------------------------ the issue of the day
  // points of support a stand is worth to party p in seat c
  stanceIn(p, c, eff) {
    const seat = this.sc.seats[c], d = seat.demo;
    let x = (eff.all || 0) + ((eff.m || 0) * d[0] + (eff.c || 0) * d[1] + (eff.i || 0) * d[2] + (eff.oa || 0) * d[3]) / 100 + (eff[seat.cls] || 0);
    if (eff.tag) for (const t of seat.tags || []) x += eff.tag[t] || 0;
    if (eff.st) x += eff.st[seat.state] || 0;
    if (eff.base !== undefined) {
      const m = partyFit(p, { demo: [100, 0, 0, 0, 0] }), ch = partyFit(p, { demo: [0, 100, 0, 0, 0] });
      const own = m > ch + 0.3 ? d[0] : ch > m + 0.3 ? d[1] + d[2] * 0.5 : 0;         // a party with no community of its own only loses by it
      x += (eff.base * own + (eff.rest || 0) * (100 - own)) / 100;
    }
    return x;
  }
  applyStance(p, eff, scale = 1) {
    const s = this.s, P = s.parties[p]; let up = 0, down = 0, net = 0;
    for (const c of this.codes) {
      const st = s.seats[c], have = st.sup[p] || 0;
      if (have < 1 && st.owner !== p) continue;
      const d = this.stanceIn(p, c, eff) * scale * clamp(have / 25, 0.3, 1.2);
      if (d > 0.05) { net += this.shift(c, p, d); up++; } else if (d < -0.05) { net -= this.shiftAway(c, p, -d); down++; }
    }
    if (eff.inf) P.inf = clamp(P.inf + eff.inf * scale, 0, 400);
    if (eff.funds && this.governs(p)) P.funds += eff.funds * scale;
    // partners notice when you court, or insult, the voters they answer to
    const gw = [];
    for (const q of Object.keys(s.parties)) {
      if (q === p || q === "BEBAS" || !this.allied(p, q) || !this.n(q)) continue;
      const m = partyFit(q, { demo: [100, 0, 0, 0, 0] }), ch = partyFit(q, { demo: [0, 100, 0, 0, 0] });
      const v = m > ch + 0.3 ? (eff.m || 0) : ch > m + 0.3 ? (eff.c || 0) : 0;
      const d = clamp(Math.round(v * 3 * scale), -10, 8);
      if (d) { this.addGoodwill(p, q, d); gw.push([q, d]); }
    }
    return { up, down, net, gw };
  }
  // the stand that does most for the party where it already has a following
  bestStance(p, q) {
    let best = q.choices[0], bv = -1e9;
    for (const ch of q.choices) {
      let v = (ch.eff.inf || 0) * 0.4 + (this.governs(p) ? (ch.eff.funds || 0) * 0.03 : 0);
      for (const c of this.codes) { const st = this.s.seats[c], have = st.sup[p] || 0; if (have < 1 && st.owner !== p) continue; v += this.stanceIn(p, c, ch.eff) * clamp(have / 25, 0.3, 1.2) * (st.owner === p ? 1.6 : 1); }
      if (v > bv) { bv = v; best = ch; }
    }
    return best;
  }
  issueTick(busy) {
    const s = this.s;
    let missed = null;
    if (s.issue) missed = this.takeStance(null);                      // the player never answered: silence
    if (busy || s.camp || s.turn < 2 || s.turn - (s.lastIssue ?? -9) < 3 || this.rng() > 0.34) return missed ? { missed } : null;
    const y = this.year();
    const pool = ISSUES.filter((q) => y >= q.from && y <= q.to && (s.issues[q.id] === undefined || s.turn - s.issues[q.id] >= 48));
    if (!pool.length) return missed ? { missed } : null;
    const q = pool[Math.floor(this.rng() * pool.length)];
    const others = [], counts = this.seatCounts();
    for (const p of Object.keys(s.parties)) {
      if (p === s.player || p === "BEBAS" || (counts[p] || 0) < 4) continue;
      const ch = this.bestStance(p, q);
      this.applyStance(p, ch.eff, 0.6);
      others.push([p, ch.id]);
    }
    s.issue = { id: q.id, turn: s.turn, others }; s.lastIssue = s.turn; s.issues[q.id] = s.turn;
    return { id: q.id, others, missed };
  }
  // the player's stand: a choice id, or null to say nothing
  takeStance(choice) {
    const s = this.s, cur = s.issue; if (!cur) return null;
    const q = ISSUE[cur.id]; s.issue = null; if (!q) return null;
    const ch = q.choices.find((x) => x.id === choice) || null;
    const rep = this.applyStance(s.player, ch ? ch.eff : SILENT, 1);
    this.log("issue", ch ? M("{title}. {party}: “{stand}”", { title: M(q.title), party: { p: s.player }, stand: M(ch.label) })
      : M("{title}. {party} says nothing, and pleases nobody.", { title: M(q.title), party: { p: s.player } }), { parties: [s.player] });
    return { id: q.id, choice: ch ? ch.id : null, ...rep };
  }
}
