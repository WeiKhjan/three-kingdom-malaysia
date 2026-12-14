// avatar.js — deterministic procedural SVG portraits ("leader medallions") for Tiga Negeri.
//
//   avatarSVG(person, opts)  -> '<svg ...>…</svg>'  (viewBox 0 0 100 100)
//   avatarParams(person)     -> resolved parameter object (star override merged in)
//
// person = { id, name, sex:'M'|'F', ethnicity, age, party, year }
// opts   = { size:96, bg:'#rrggbb' (default: party colour), ring:true }
//
// Pure string building: no DOM, no dependencies, works in the browser and in Node.
// The same person always produces the same portrait; permanent traits (skin, face,
// eyes …) are seeded from person.id only, so a figure stays recognisable while
// age- and era-dependent traits (greying, glasses, headwear, attire) evolve.
//
// Parameter schema (what avatarParams returns and what a star override / opts.override
// may set — every key optional):
//   skin '#hex'            face 'round'|'oval'|'square'|'long'   jaw 0..1   build 0..1
//   hair  M: 'side'|'swept'|'crew'|'fringe'|'wavy'|'receding'|'balding'|'bald'
//         F: 'bob'|'perm'|'bun'|'tied'|'shoulder'|'long'|'pixie'
//   hairColor '#hex' (pins colour)   hairDark '#hex' (base before greying)
//   hairByAge false (never grey)     grey 0..1 (pin greyness)   greyOnset age
//   brows 'flat'|'soft'|'thick'|'arched'|'thin'     eyes 'almond'|'round'|'narrow'|'hooded'
//   nose 'soft'|'line'|'broad'|'pointed'            mouth 'smile'|'neutral'|'firm'|'grin'
//   glasses 'none'|'round'|'rect'|'halfrim'|'rimless'   glassesColor '#hex'
//   facialHair 'none'|'moustache'|'goatee'|'beard'|'longbeard'|'stubble'
//   facialHairColor '#hex'   goateeLinked false (moustache and chin tuft not joined)
//   headwear 'none'|'songkok'|'kopiah'|'serban'|'turban'|'tudung'|'tudungLabuh'|'selendang'
//   headwearColor '#hex'     innerCap true (contrast band under a tudung)
//   attire 'suit'|'bajuMelayu'|'jubah'|'batik'|'bush'|'shirt'|'bajuKurung'|'kebaya'|'saree'|'blazer'|'cheongsam'
//   attireColor '#hex'   accent '#hex' (tie / trim / motif / blazer top)   tie bool   floral bool
//   lines 0|1|2 (age lines)   bindi bool   earrings bool   lipstick bool   lipColor '#hex'
//   eras [{ until: year, ...partial }]  (stars only)
// See docs/AVATARS.md.

import { STARS } from './avatar-stars.js';
import { PARTY_STYLE } from './logos.js';

const NAVY = '#1c2938';

// ───────────────────────────── utilities ──────────────────────────────

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function hash32(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One independent uniform [0,1) per (person, trait) so traits never reshuffle each other. */
const uni = (id, key) => mulberry32(hash32(key + '\u0001' + id))();

/** Weighted pick driven by a uniform u. table = [[value, weight], …] */
function wpick(u, table) {
  let tot = 0;
  for (const [, w] of table) tot += w;
  let x = u * tot;
  for (const [v, w] of table) { if ((x -= w) < 0) return v; }
  return table[table.length - 1][0];
}

function rgb(h) {
  let s = String(h || '').trim().replace('#', '');
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = /^[0-9a-f]{6}$/i.test(s) ? parseInt(s, 16) : 0x1c2938;
  return [n >> 16, (n >> 8) & 255, n & 255];
}
const hex = c => '#' + c.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
function mix(a, b, t) {
  const A = rgb(a), B = rgb(b);
  return hex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}
const dk = (c, t) => mix(c, '#000000', t);
const lt = (c, t) => mix(c, '#ffffff', t);
function dist(a, b) {
  const A = rgb(a), B = rgb(b);
  return Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]);
}
const lum = c => { const [r, g, b] = rgb(c); return (0.299 * r + 0.587 * g + 0.114 * b) / 255; };

/** Rotating pick from a palette that avoids colours too close to the background. */
function pickClear(list, u, bg, min = 62) {
  const k = Math.floor(u * list.length) % list.length;
  for (let i = 0; i < list.length; i++) {
    const c = list[(k + i) % list.length];
    if (!bg || dist(c, bg) >= min) return c;
  }
  return list[k];
}

// Path template tag: numbers are rounded to 1 decimal to keep the markup compact.
const fmt = v => String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');
const P = (s, ...v) => s.reduce((o, str, i) => o + str + (i < v.length ? (typeof v[i] === 'number' ? fmt(v[i]) : v[i]) : ''), '');

// ───────────────────────────── palettes ───────────────────────────────

// Overlapping, continuous ranges — never a single tone per community.
const SKIN = {
  malay:   ['#efc9a2', '#e6b98d', '#dcab7c', '#cf9b6a', '#c18a59', '#b07a4c'],
  chinese: ['#f6dcc2', '#f1d0ae', '#ebc59f', '#e2b68b', '#d7a678'],
  indian:  ['#d6a577', '#c49061', '#b17c50', '#9c6a42', '#875836', '#70472b'],
  asli:    ['#cf9b6a', '#b98455', '#a37246', '#8c5f39'],
  other:   ['#f0cba4', '#e4b88c', '#d6a577', '#c49061', '#b17c50'],
};
const HAIR_DARK = ['#15110f', '#1c1613', '#241a14', '#2b1f18'];
const GREY = '#a3a19c', WHITE = '#ecebe6';

const PAL = {
  suit:       ['#2b2f3a', '#33363d', '#26303f', '#3a3530', '#4a4d55', '#2a2a2e', '#3c4450'],
  suitOld:    ['#6b6860', '#57524a', '#2b2f3a', '#33363d', '#7a7468', '#3a3530'],
  shirtDress: ['#f3f1ea', '#f3f1ea', '#e2e9f1', '#f0e9da'],
  tie:        ['#8c2f39', '#2f4b7c', '#a67c2e', '#4a5a3a', '#5a3d6b', '#70747c', '#1f1f24', '#7a4a2a'],
  bajuMelayu: ['#e8dcc0', '#b9c7d6', '#3f5d73', '#6d3440', '#2c2c31', '#eeeae2', '#9bb3a0', '#c9a9a6', '#7a6a8a', '#b89b5e', '#40624f'],
  jubah:      ['#efece4', '#e3dcc9', '#c9cdd2', '#b8ad98', '#8f9aa3', '#ded5c0'],
  batik:      ['#5b3a2e', '#2f4a5a', '#6a2f3a', '#3d4f36', '#4a3a66', '#8a5a2b', '#27435f', '#2f5a52'],
  bush:       ['#b9b3a2', '#a9b4bd', '#cfc9b8', '#8d9a8a', '#d9d5cc', '#9c9a90'],
  shirt:      ['#f1efe9', '#dfe7f0', '#e9dfcf', '#cfdbe6', '#e6d5d5', '#bfd0c4', '#f1efe9'],
  bajuKurung: ['#c9a3ae', '#9fb7c9', '#b7a6cf', '#a8c3ad', '#e2cf9f', '#d49a8a', '#7f95b5', '#e6ddd0', '#8a6f9a', '#5d7f86'],
  kebaya:     ['#a8405a', '#3f6f8f', '#7a4f8a', '#2f6f5f', '#c9973f', '#b85c3e', '#e5d8c5'],
  saree:      ['#a3324a', '#2f6b6b', '#8a5a9a', '#c27a2c', '#3f5d9a', '#2e7d4f', '#b8456a'],
  blazer:     ['#3a3f4f', '#6a3a4a', '#2f4f5f', '#7a6a5a', '#c9c2b5', '#4f3f6a', '#a04a4a'],
  top:        ['#f1efe9', '#e6d5d5', '#cfdbe6', '#f1efe9', '#2a2a2e'],
  cheongsam:  ['#a3324a', '#2f5f7a', '#c9a35a', '#3d6a55', '#6a4a7a', '#d7c7b0'],
  tudung:     ['#d9c7b8', '#b7a6cf', '#9fb7c9', '#c9a3ae', '#e6ddd0', '#7f95b5', '#a8c3ad', '#d49a8a', '#6f5a7a', '#3f5d73', '#8c4a5a', '#e2cf9f', '#2f3640'],
  tudungLabuh: ['#ecebe6', '#2a2c33', '#d9c7b8', '#3d5a4a', '#5a4a6a', '#8a8f98', '#6b4a3a', '#c9b9a6'],
  selendang:  ['#e6ddd0', '#c9a3ae', '#9fb7c9', '#e2cf9f', '#b7a6cf', '#f1efe9', '#a8c3ad'],
  songkok:    ['#1b1b20', '#1b1b20', '#1b1b20', '#1b1b20', '#241820', '#1a2030'],
  kopiah:     ['#f3f1ea', '#f3f1ea', '#f3f1ea', '#ddd6c6', '#b9b8b4'],
  serban:     ['#f3f1ea', '#f3f1ea', '#eee6d2'],
  turban:     ['#27408b', '#1b1b20', '#7a1f2b', '#f1efe9', '#d98a1f', '#2f5f4a', '#5a6a7a', '#a04a6a'],
  frame:      ['#1c1c1f', '#1c1c1f', '#3b2a1f', '#8a6d2f', '#9a9da3'],
  lipstick:   ['#b5485a', '#a03a4a', '#c0606a', '#8f3a52', '#b8604a'],
};
const GOLD = '#d9b46a';

// ──────────────────────── procedural parameters ───────────────────────

const LEFT = new Set(['LPM', 'PR', 'PRM', 'PSRM', 'PSM', 'SDP', 'PEKEMAS']);
const ISLAMIST = new Set(['PAS', 'BERJASA', 'HAMIM']);
const MALAY_NATIONAL = new Set(['BERSATU', 'PEJUANG', 'S46', 'NEG', 'PKR', 'PKN', 'PUTRA', 'NCP', 'BEBAS']);

function ethGroup(e) {
  const s = String(e || '').toLowerCase();
  if (s.startsWith('malay')) return 'malay';
  if (s.startsWith('chin')) return 'chinese';
  if (s.startsWith('ind')) return 'indian';
  if (s.includes('asli')) return 'asli';
  return 'other';
}

function context(person) {
  const p = person || {};
  const id = String(p.id != null ? p.id : (p.name || 'anon'));
  const year = clamp(Number(p.year) || 2000, 1950, 2035);
  const ageIn = Number(p.age);
  const age = ageIn > 0 ? clamp(ageIn, 18, 99) : 48;
  const name = String(p.name || '');
  return {
    id, name, year, age,
    sex: p.sex === 'F' ? 'F' : 'M',
    eth: ethGroup(p.ethnicity),
    party: String(p.party || '').toUpperCase(),
    sikh: /\bSingh\b/i.test(name),
  };
}

/** Trait *types* decided by seed + sex + ethnicity + party + era + age (no colours yet). */
function proceduralTypes(c) {
  const { id, sex, eth, age, year, party } = c;
  const U = k => uni(id, k);
  const M = sex === 'M';
  const t = {};

  // — permanent traits —
  const pal = SKIN[c.sikh && eth !== 'indian' ? 'other' : eth];
  const sp = U('skin') * (pal.length - 1), si = Math.floor(sp);
  t.skin = mix(pal[si], pal[Math.min(si + 1, pal.length - 1)], sp - si);
  t.face = wpick(U('face'), M
    ? [['oval', 34], ['round', 26], ['square', 22], ['long', 18]]
    : [['oval', 42], ['round', 30], ['long', 16], ['square', 12]]);
  t.jaw = U('jaw');
  t.build = clamp(U('build') * 0.85 + (age - 30) * 0.005, 0, 1);
  t.brows = wpick(U('brows'), M
    ? [['flat', 30], ['soft', 25], ['thick', 25], ['arched', 20]]
    : [['arched', 50], ['soft', 35], ['flat', 15]]);
  t.eyes = wpick(U('eyes'), [['almond', 40], ['round', 20], ['narrow', 20], ['hooded', 20]]);
  t.nose = wpick(U('nose'), [['soft', 35], ['line', 25], ['broad', 20], ['pointed', 20]]);
  t.mouth = wpick(U('mouth'), [['smile', 40], ['neutral', 30], ['firm', 18], ['grin', 12]]);
  t.hairDark = HAIR_DARK[Math.floor(U('hd') * HAIR_DARK.length)];
  const dyed = U('dye') < (M ? 0.12 : 0.5);
  t.greyOnset = (M ? 38 : 42) + U('grey') * 20 + (dyed ? 22 : 0);

  // — hair —
  if (M) {
    const w = { malay: [36, 26, 16, 12, 10], chinese: [36, 22, 14, 6, 22], indian: [28, 22, 12, 34, 4] }[eth] || [34, 24, 16, 18, 8];
    let h = wpick(U('hair'), [['side', w[0]], ['swept', w[1]], ['crew', w[2]], ['wavy', w[3]], ['fringe', w[4]]]);
    if (h === 'fringe' && age > 55) h = 'side';
    const rec = 28 + U('bald') * 75;
    if (age >= rec + 18 && U('bald2') < 0.3) h = 'bald';
    else if (age >= rec + 12) h = 'balding';
    else if (age >= rec) h = 'receding';
    t.hair = h;
  } else {
    const old = age >= 60, mid = age >= 40;
    const w = old ? { perm: 40, bob: 30, bun: 22, pixie: 8, shoulder: 0, long: 0 }
      : mid ? { bob: 34, perm: 20, shoulder: 20, bun: 14, long: 6, pixie: 6 }
        : { shoulder: 30, long: 30, bob: 25, bun: 10, pixie: 5, perm: 0 };
    if (year < 1975) { w.bun *= 3.5; w.long *= 0.3; w.perm = w.perm * 1.5 + 8; }
    if (eth === 'indian') { w.bun *= 2.2; w.long = w.long * 1.5 + 6; }
    if (eth === 'malay' && year < 1985) w.bun = w.bun * 1.6 + 10;
    t.hair = wpick(U('hair'), Object.entries(w));
    if (t.hair === 'bun' && U('bun') < 0.5) t.hair = 'tied';
  }

  // — glasses: likelier with age, and from the 1970s on —
  const pG = clamp(0.12 + (age - 30) * 0.012, 0.08, 0.6) * (year < 1970 ? 0.7 : 1);
  t.glasses = 'none';
  if (U('glasses') < pG) {
    t.glasses = wpick(U('gstyle'), year < 1970 ? [['halfrim', 45], ['round', 40], ['rect', 15]]
      : year < 1995 ? [['rect', 60], ['halfrim', 15], ['round', 15], ['rimless', 10]]
        : year < 2010 ? [['rect', 45], ['rimless', 35], ['round', 20]]
          : [['rect', 50], ['round', 30], ['rimless', 15], ['halfrim', 5]]);
  }

  // — headwear —
  t.headwear = 'none';
  const hw = U('headwear');
  if (M) {
    if (c.sikh) { if (U('sikh') < 0.5) t.headwear = 'turban'; }
    else if (eth === 'malay') {
      let tb;
      if (ISLAMIST.has(party)) {
        tb = year < 1978 ? [['songkok', 50], ['serban', 16], ['kopiah', 14], ['none', 20]]
          : [['kopiah', 36], ['serban', 26], ['songkok', 16], ['none', 22]];
      } else if (party === 'UMNO') {
        const s = year < 1970 ? 68 : year < 2000 ? 52 : 42;
        tb = [['songkok', s], ['none', 100 - s]];
      } else if (party === 'AMANAH') tb = [['songkok', 25], ['kopiah', 20], ['none', 55]];
      else if (MALAY_NATIONAL.has(party)) {
        const s = year < 1970 ? 50 : 36;
        tb = [['songkok', s], ['kopiah', 5], ['none', 95 - s]];
      } else tb = [['songkok', 12], ['none', 88]];
      t.headwear = wpick(hw, tb);
    }
  } else if (eth === 'malay') {
    let pT, pS; // tudung / selendang shares; tudung first so it only ever grows with the era
    if (ISLAMIST.has(party)) { pT = year >= 1980 ? 0.97 : 0.35; pS = year >= 1980 ? 0.03 : 0.55; }
    else if (LEFT.has(party) || party === 'DAP' || party === 'MUDA') { pT = year >= 2010 ? 0.6 : year >= 1990 ? 0.3 : 0.05; pS = year < 1985 ? 0.3 : 0.05; }
    else if (year < 1970) { pT = 0; pS = 0.35; }
    else if (year < 1985) { pT = 0.12; pS = 0.38; }
    else if (year < 2000) { pT = 0.55; pS = 0.2; }
    else if (year < 2013) { pT = 0.85; pS = 0.03; }
    else { pT = 0.93; pS = 0.02; }
    if (hw < pT) t.headwear = ISLAMIST.has(party) && (year >= 1980 || U('labuh') < 0.5) ? 'tudungLabuh' : 'tudung';
    else if (hw < pT + pS) t.headwear = 'selendang';
    if (t.headwear === 'none' || t.headwear === 'selendang') {
      if ((t.hair === 'long' || t.hair === 'shoulder') && t.headwear === 'selendang') t.hair = 'tied';
    }
  }

  // — facial hair —
  t.facialHair = 'none';
  if (M) {
    const f = U('fh');
    let tb;
    if (t.headwear === 'turban') tb = [['beard', 100]];
    else if (eth === 'malay' && ISLAMIST.has(party)) {
      tb = year >= 1980 ? [['beard', 30], ['goatee', 30], ['moustache', 12], ['none', 28]]
        : [['beard', 12], ['goatee', 15], ['moustache', 20], ['none', 53]];
    } else if (eth === 'malay' && party === 'AMANAH') tb = [['goatee', 30], ['beard', 12], ['moustache', 12], ['none', 46]];
    else if (eth === 'malay') {
      const m = year >= 1965 && year < 2000 ? 30 : 16, g = year >= 2005 ? 14 : 8;
      tb = [['moustache', m], ['goatee', g], ['beard', 3], ['none', 97 - m - g]];
    } else if (eth === 'indian') {
      const m = year < 1965 ? 38 : 55;
      tb = [['moustache', m], ['goatee', 6], ['beard', 5], ['none', 89 - m]];
    } else if (eth === 'chinese') tb = [['moustache', 4], ['goatee', 2], ['none', 94]];
    else tb = [['moustache', 20], ['goatee', 5], ['beard', 3], ['none', 72]];
    let fh = wpick(f, tb);
    if (age < 30 && fh !== 'none' && t.headwear !== 'turban' && U('fhy') < 0.5) fh = 'none';
    if (t.headwear === 'serban' && fh === 'none' && U('fhs') < 0.8) fh = 'goatee';
    if (fh === 'beard' && ISLAMIST.has(party) && age > 55 && U('fhl') < 0.5) fh = 'longbeard';
    t.facialHair = fh;
  }

  // — attire —
  const a = U('attire');
  let at;
  if (M) {
    if (t.headwear === 'turban') at = 'suit';
    else if (eth === 'asli') at = 'shirt';
    else if (t.headwear === 'songkok') {
      at = wpick(a, year < 1970 ? [['bajuMelayu', 60], ['suit', 40]]
        : year < 1993 ? [['bajuMelayu', 45], ['suit', 30], ['batik', 15], ['bush', 10]]
          : [['bajuMelayu', 50], ['suit', 30], ['batik', 20]]);
    } else if (t.headwear === 'kopiah' || t.headwear === 'serban') {
      at = wpick(a, [['jubah', t.headwear === 'serban' ? 62 : 40], ['bajuMelayu', 40], ['shirt', 10]]);
    } else if (eth === 'malay') {
      at = wpick(a, year < 1970 ? [['suit', 70], ['shirt', 20], ['bajuMelayu', 10]]
        : year < 1993 ? [['suit', 40], ['bush', 25], ['batik', 20], ['shirt', 15]]
          : year < 2010 ? [['suit', 50], ['batik', 25], ['shirt', 20], ['bajuMelayu', 5]]
            : [['suit', 40], ['shirt', 30], ['batik', 20], ['bajuMelayu', 10]]);
    } else {
      at = wpick(a, year < 1970 ? [['suit', 75], ['shirt', 25]]
        : year < 1993 ? [['suit', 50], ['bush', 25], ['shirt', 15], ['batik', 10]]
          : year < 2010 ? [['suit', 60], ['shirt', 22], ['batik', 18]]
            : [['suit', 45], ['shirt', 38], ['batik', 17]]);
    }
    if (at === 'suit' && (LEFT.has(party) || party === 'MUDA') && U('left') < 0.55) at = 'shirt';
  } else if (eth === 'malay') {
    if (t.headwear === 'tudungLabuh') at = 'bajuKurung';
    else if (t.headwear === 'tudung') at = wpick(a, [['bajuKurung', 88], ['kebaya', 12]]);
    else at = wpick(a, year < 1985 ? [['kebaya', 52], ['bajuKurung', 48]] : [['bajuKurung', 68], ['kebaya', 32]]);
  } else if (eth === 'chinese') {
    at = wpick(a, year < 1975 ? [['cheongsam', 50], ['shirt', 35], ['blazer', 15]] : [['blazer', 50], ['shirt', 32], ['cheongsam', 18]]);
  } else if (eth === 'indian') {
    at = wpick(a, year < 1990 ? [['saree', 80], ['shirt', 12], ['blazer', 8]] : [['saree', 58], ['blazer', 22], ['shirt', 20]]);
  } else at = wpick(a, [['blazer', 38], ['shirt', 40], ['kebaya', 22]]);
  t.attire = at;
  t.tie = at === 'suit' && (year < 2010 || U('tie') < 0.6);

  t.floral = at === 'bajuKurung' && U('floral') < 0.4;
  t.bindi = !M && eth === 'indian' && U('bindi') < 0.55;
  t.earrings = !M && U('ear') < 0.55;
  t.lipstick = !M && U('lip') < 0.7;
  return t;
}

function hairColour(age, onset, dark) {
  const g = clamp((age - onset) / 15, 0, 1);
  if (g <= 0.08) return [dark, g];
  if (g < 0.6) return [mix(dark, GREY, 0.15 + (g / 0.6) * 0.85), g];
  return [mix(GREY, WHITE, (g - 0.6) / 0.4), g];
}

/**
 * Resolved parameters for a person: procedural defaults with any star override merged on top.
 * A star may carry `eras: [{ until: 1990, ...partial }, …]`; the first entry whose `until`
 * is >= the scenario year is merged over the star's base values.
 */
export function avatarParams(person, override) {
  const c = context(person);
  const U = k => uni(c.id, k);
  const bg = person && person._bg ? person._bg : (PARTY_STYLE[c.party] ? PARTY_STYLE[c.party].color : NAVY);

  const t = proceduralTypes(c);
  let ov = {};
  const star = STARS[c.id];
  if (star) {
    ov = { ...star };
    if (Array.isArray(star.eras)) {
      const e = star.eras.find(x => c.year <= (x.until == null ? Infinity : x.until));
      if (e) Object.assign(ov, e);
    }
  }
  if (override) Object.assign(ov, override);
  delete ov.eras; delete ov.until; delete ov.name; delete ov.demo;
  const p = { ...t, ...ov };

  // derived, unless pinned by the override
  if (ov.hairColor == null) {
    if (ov.hairByAge === false) { p.hairColor = p.hairDark; p.grey = 0; }
    else if (ov.grey != null) {
      const g = clamp(ov.grey, 0, 1);
      p.hairColor = g <= 0.08 ? p.hairDark : g < 0.6 ? mix(p.hairDark, GREY, 0.15 + (g / 0.6) * 0.85) : mix(GREY, WHITE, (g - 0.6) / 0.4);
      p.grey = g;
    } else [p.hairColor, p.grey] = hairColour(c.age, p.greyOnset, p.hairDark);
  } else if (p.grey == null) p.grey = lum(p.hairColor) > 0.45 ? 0.8 : 0;
  if (ov.lines == null) p.lines = c.age >= 72 ? 2 : c.age >= 60 ? 1 : 0;
  if (ov.tie == null && ov.attire != null) p.tie = p.attire === 'suit';

  // colours for whatever types we ended up with
  const A = p.attire;
  if (ov.attireColor == null) {
    const key = A === 'suit' ? (c.year < 1970 ? 'suitOld' : 'suit') : A === 'shirt' && c.sex === 'F' ? 'bajuKurung' : A;
    p.attireColor = pickClear(PAL[key] || PAL.shirt, U('ac'), bg);
  }
  if (ov.accent == null) {
    p.accent = A === 'suit' ? pickClear(PAL.tie, U('tie2'), p.attireColor, 40)
      : A === 'blazer' ? PAL.top[Math.floor(U('top') * PAL.top.length)]
        : A === 'batik' ? (U('bk') < 0.5 ? GOLD : lt(p.attireColor, 0.55))
          : GOLD;
  }
  const H = p.headwear;
  if (ov.headwearColor == null && H !== 'none') {
    p.headwearColor = H === 'songkok' || H === 'kopiah' || H === 'serban'
      ? PAL[H][Math.floor(U('hc') * PAL[H].length)]
      : pickClear(PAL[H] || PAL.tudung, U('hc'), H === 'turban' ? bg : p.attireColor, H === 'turban' ? 62 : 30);
  }
  if (ov.glassesColor == null) {
    p.glassesColor = p.glasses === 'rimless' ? '#9a9da3'
      : PAL.frame[Math.floor(U('gc') * (c.year < 1975 ? 3 : PAL.frame.length))];
  }
  if (ov.lipColor == null) p.lipColor = PAL.lipstick[Math.floor(U('lc') * PAL.lipstick.length)];

  p.sex = c.sex; p.age = c.age; p.year = c.year; p.party = c.party; p.ethnicity = c.eth;
  p.star = !!star;
  return p;
}

// ───────────────────────────── rendering ──────────────────────────────

const FACES = {
  round:  { hw: 16.2, jw: 12.8, cw: 5.2, chin: 64.2 },
  oval:   { hw: 15.2, jw: 10.8, cw: 3.8, chin: 65.6 },
  square: { hw: 15.6, jw: 13.6, cw: 6.4, chin: 65.0 },
  long:   { hw: 14.4, jw: 10.6, cw: 4.2, chin: 67.2 },
};
const T = 23;       // top of skull
const EY = 45;      // eye line

function geom(p) {
  const F = FACES[p.face] || FACES.oval;
  const b = clamp(+p.build || 0, 0, 1), j = clamp(p.jaw == null ? 0.5 : +p.jaw, 0, 1), f = p.sex === 'F';
  return {
    hw: F.hw + (b - 0.5) * 2.8 - (f ? 0.7 : 0),
    jw: F.jw + (j - 0.5) * 2.6 + (b - 0.5) * 3.2 - (f ? 1.3 : 0),
    cw: F.cw + (j - 0.5) * 1.4 - (f ? 0.8 : 0),
    chin: F.chin - (f ? 0.8 : 0),
    nw: (f ? 5.4 : 6.6) + b * 1.8,
    sw: (f ? 33 : 38.5) + b * 3.5,
    b,
  };
}

const el = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
const ln = (d, stroke, w, extra = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${fmt(w)}"${extra}/>`;
const RC = ' stroke-linecap="round"';

function drawAttire(p, g, S, S2) {
  const { nw, sw } = g;
  const C = p.attireColor, C2 = dk(C, 0.22), C3 = lt(C, 0.14), acc = p.accent;
  const xl = 50 - nw, xr = 50 + nw;
  const bodyD = P`M${xl - 1} 68C${xl - 7} 72 ${50 - sw + 7} 72.5 ${50 - sw} 79.5L${50 - sw - 3} 100H${50 + sw + 3}L${50 + sw} 79.5C${50 + sw - 7} 72.5 ${xr + 7} 72 ${xr + 1} 68Z`;
  const shadeD = P`M${xr + 5} 70L${50 + sw} 79.5L${50 + sw + 3} 100H${xr + 11}Z`;
  let under = el(bodyD, C), over = '';
  const shade = `<path d="${shadeD}" opacity=".14"/>`;
  const leaf = (bx, by, cx2, cy2, fill, st) => // mirrored collar leaves
    `<path d="${P`M${xl - 1.2} 66.5L${50 - bx} ${by}L${50 - cx2} ${cy2}ZM${xr + 1.2} 66.5L${50 + bx} ${by}L${50 + cx2} ${cy2}Z`}" fill="${fill}" stroke="${st}" stroke-width=".5" stroke-linejoin="round"/>`;
  const lapels = (fill, st) =>
    `<path d="${P`M${xl - 1.6} 67.6L${xl - 9} 76L${xl - 5} 78.6L50 90.5ZM${xr + 1.6} 67.6L${xr + 9} 76L${xr + 5} 78.6L50 90.5Z`}" fill="${fill}" stroke="${st}" stroke-width=".5" stroke-linejoin="round"/>`;
  const dots = (n, ca, cb) => { // deterministic sprinkling of motifs on the chest
    let s = '';
    const pts = [[31, 85], [40, 80], [61, 81], [69, 86], [43, 91], [57, 92], [25, 92], [75, 93], [50, 84], [36, 95], [64, 96]];
    for (let i = 0; i < n && i < pts.length; i++) {
      const [x, y] = pts[i];
      s += i % 2 ? `<circle cx="${x}" cy="${y}" r="1.7" fill="${cb}"/>` : el(P`M${x} ${y - 2.6}l2 2.6l-2 2.6l-2-2.6Z`, ca);
    }
    return s;
  };

  switch (p.attire) {
    case 'suit': {
      const sh = '#f3f1ea';
      under += shade + el(P`M${xl - 1.5} 67.5L50 90.5L${xr + 1.5} 67.5Z`, sh);
      if (p.tie !== false) {
        under += el('M48.2 72.6h3.6l-.7 3.7l1.8 13.9L50 93l-2.9-2.8l1.8-13.9Z', acc);
        over += leaf(0.8, 72.8, nw - 1.8, 77.2, '#ffffff', '#cfcbc0');
      } else {
        under += el(P`M${xl + 1} 69L50 80L${xr - 1} 69Z`, S2);
        over += leaf(1, 79, nw + 0.5, 79.5, '#ffffff', '#cfcbc0');
      }
      over += lapels(C3, C2);
      break;
    }
    case 'blazer': {
      under += shade + el(P`M${xl - 1.5} 67.5L50 90.5L${xr + 1.5} 67.5Z`, acc);
      over += lapels(C3, C2);
      break;
    }
    case 'bajuMelayu':
    case 'jubah':
    case 'cheongsam': {
      const jub = p.attire === 'jubah', che = p.attire === 'cheongsam';
      under += shade;
      if (che) under += ln(P`M50 75Q${xr + 2} 76 ${xr + 9} 83`, C2, 0.8) + `<circle cx="${fmt(xr + 3)}" cy="77.6" r="1" fill="${acc}"/><circle cx="${fmt(xr + 8)}" cy="82" r="1" fill="${acc}"/>`;
      else under += ln(P`M50 75V${jub ? 84 : 100}`, C2, 0.8) + (jub ? '' : `<circle cx="50" cy="80.5" r="1.2" fill="${acc}"/><circle cx="50" cy="87" r="1.2" fill="${acc}"/>`);
      const h = jub ? 3.6 : 5;
      over += el(P`M${xl - 1.3} 65.5V${65.5 + h}Q50 ${74 + h} ${xr + 1.3} ${65.5 + h}V65.5Q50 74 ${xl - 1.3} 65.5Z`, C3, ` stroke="${C2}" stroke-width=".5"`)
        + ln(P`M50 69.8V${70.2 + h * 0.86}`, C2, 0.8);
      break;
    }
    case 'batik': {
      under += dots(11, acc, lt(C, 0.3)) + shade + ln('M50 76V100', C2, 0.7);
      over += leaf(0.6, 73.6, nw - 1.5, 78, C3, C2);
      break;
    }
    case 'bush':
    case 'shirt': {
      const open = p.sex === 'F' || p.attire === 'bush' || lum(C) < 0.99;
      under += shade + ln('M50 79V100', C2, 0.7);
      if (p.attire === 'bush') under += ln('M29 85.5h9M62 85.5h9', C2, 1.5) + ln('M29 88.5h9M62 88.5h9', C2, 0.5);
      if (open) under += el(P`M${xl + 0.5} 69L50 80.5L${xr - 0.5} 69Z`, S2);
      over += leaf(1, 79.6, nw + 1.4, 80.5, C3, C2);
      break;
    }
    case 'bajuKurung': {
      under += (p.floral ? dots(7, lt(C, 0.4), dk(C, 0.18)) : '') + shade;
      over += ln(P`M${xl - 0.8} 66.5Q50 79.5 ${xr + 0.8} 66.5`, C3, 1.5) + ln('M50 73.4v5', C2, 0.8) + `<circle cx="50" cy="73.9" r="1" fill="${acc}"/>`;
      break;
    }
    case 'kebaya': {
      under += shade + el(P`M${xl - 0.5} 68L50 83L${xr + 0.5} 68Z`, S) + el(P`M50 83L${xr + 0.5} 68L${xr - 2.5} 68Z`, S2);
      over += ln(P`M${xl - 1} 67L50 83.5L${xr + 1} 67`, acc, 1.6, ' stroke-linejoin="round"') + `<circle cx="50" cy="87" r="1.2" fill="${acc}"/><circle cx="50" cy="91" r="1.2" fill="${acc}"/>`;
      break;
    }
    case 'saree': {
      under = el(bodyD, dk(C, 0.3)) + `<ellipse cx="50" cy="69.5" rx="${fmt(nw + 3.6)}" ry="5.6" fill="${S}"/>`
        + el(P`M${xr + 2.5} 68.4L${50 + sw} 79.5L${50 + sw + 3} 100H22Z`, C) + shade
        + ln(P`M22 100L${xr + 2.5} 68.4`, acc, 1.7) + ln(P`M27.5 100L${xr + 5} 70.2`, acc, 0.5);
      break;
    }
    default:
      under += shade;
  }
  return [under, over];
}

function facePath(g) {
  const { hw, jw, cw, chin } = g;
  return P`M50 ${T}C${50 + hw * 0.7} ${T} ${50 + hw} ${T + 7} ${50 + hw} 40C${50 + hw} 48 ${50 + jw + 1.5} 54 ${50 + jw} 58.5C${50 + jw - 1.5} ${chin - 3.2} ${50 + cw + 2.2} ${chin} 50 ${chin}C${50 - cw - 2.2} ${chin} ${50 - jw + 1.5} ${chin - 3.2} ${50 - jw} 58.5C${50 - jw - 1.5} 54 ${50 - hw} 48 ${50 - hw} 40C${50 - hw} ${T + 7} ${50 - hw * 0.7} ${T} 50 ${T}Z`;
}

function faceShade(g) {
  const { hw, jw, cw, chin } = g;
  return P`M${50 + hw} 37C${50 + hw} 48 ${50 + jw + 1.5} 54 ${50 + jw} 58.5C${50 + jw - 1.5} ${chin - 3.2} ${50 + cw + 2.2} ${chin} 51 ${chin}C${50 + cw + 1.5} ${chin - 2.6} ${50 + jw - 4.2} 58 ${50 + hw - 4.4} 49Q${50 + hw - 4.6} 42 ${50 + hw} 37Z`;
}

// Hair on top of the head. Returns [backLayer, topLayer, coversEars].
function drawHair(p, g, H) {
  const { hw } = g;
  const style = p.hair;
  const hat = p.headwear;
  const H2 = lum(H) > 0.5 ? dk(H, 0.14) : lt(H, 0.13);
  if (hat === 'tudung' || hat === 'tudungLabuh' || hat === 'turban' || style === 'bald') {
    if (style === 'bald' && hat === 'none') {
      // faint stubble band at the sides so the head doesn't look like an egg
      const d = x => P`M${50 + x * (hw + 0.4)} 43C${50 + x * (hw + 1)} 38 ${50 + x * (hw + 0.2)} 34 ${50 + x * (hw - 1.4)} 31Q${50 + x * (hw - 1.6)} 37 ${50 + x * (hw - 1.4)} 43Z`;
      return ['', el(d(1) + d(-1), H, ' opacity=".45"'), false];
    }
    return ['', '', false];
  }
  const side = (x, o, top, sy) => // sideburn strip hugging the temple
    P`M${50 + x * (hw + o * 0.7)} ${sy}C${50 + x * (hw + o)} 37 ${50 + x * (hw + 0.7)} ${top + 3} ${50 + x * (hw - 1.4)} ${top}L${50 + x * (hw - 3.6)} ${top}Q${50 + x * (hw - 2.2)} 36 ${50 + x * (hw - 1.6)} ${sy}Z`;
  if (hat === 'songkok' || hat === 'kopiah' || hat === 'serban') {
    const fem = p.sex === 'F';
    if (fem) return ['', '', false];
    return ['', el(side(1, 1.4, T + 6, 43) + side(-1, 1.4, T + 6, 43), H), false];
  }
  if (style === 'balding') {
    const d = x => P`M${50 + x * (hw + 1.2)} 44C${50 + x * (hw + 2.6)} 37 ${50 + x * (hw + 1.2)} 30 ${50 + x * (hw - 2.8)} 27.5Q${50 + x * (hw - 2.4)} 35 ${50 + x * (hw - 1.6)} 44Z`;
    return ['', el(d(1) + d(-1), H), false];
  }

  let o = 2.3, sy = 43, fh = T + 8, back = '', hl, cover = false;
  // hairline from right temple to left temple (mirrors where symmetric)
  switch (style) {
    case 'swept':
      o = 3.1; fh = T + 6.5;
      hl = P`L${50 + hw - 1.6} ${sy}L${50 + hw - 2.2} 36Q${50 + hw - 3} ${fh + 1} ${50 + 6} ${fh - 0.6}Q50 ${fh - 1.8} ${50 - 6} ${fh - 0.6}Q${50 - hw + 3} ${fh + 1} ${50 - hw + 2.2} 36L${50 - hw + 1.6} ${sy}`;
      break;
    case 'crew':
      o = 1.5; sy = 40; fh = T + 7;
      hl = P`L${50 + hw - 1.4} ${sy}Q${50 + hw - 2.6} ${fh + 1} ${50 + 7} ${fh}Q50 ${fh - 0.8} ${50 - 7} ${fh}Q${50 - hw + 2.6} ${fh + 1} ${50 - hw + 1.4} ${sy}`;
      break;
    case 'fringe':
      o = 2.6; fh = T + 11.5;
      hl = P`L${50 + hw - 1.6} ${sy}L${50 + hw - 2} 38Q${50 + hw - 3} ${fh + 1.6} ${50 + 3} ${fh + 0.6}Q${50 - 7} ${fh - 0.6} ${50 - hw + 4} ${fh - 4}L${50 - hw + 2.2} 37L${50 - hw + 1.6} ${sy}`;
      break;
    case 'wavy':
      o = 3.5; sy = 44; fh = T + 7.5;
      hl = P`L${50 + hw - 1.6} ${sy}L${50 + hw - 2.2} 37Q${50 + hw - 1.5} ${fh + 1} ${50 + 8} ${fh + 0.8}Q${50 + 4.5} ${fh - 2.6} ${50 + 1} ${fh}Q${50 - 3} ${fh - 2.8} ${50 - 7} ${fh - 0.2}Q${50 - hw + 1.5} ${fh + 1} ${50 - hw + 2.2} 37L${50 - hw + 1.6} ${sy}`;
      break;
    case 'receding':
      o = 2; fh = T + 5.6;
      hl = P`L${50 + hw - 1.6} ${sy}L${50 + hw - 2} 37Q${50 + hw - 2} ${T + 6.5} ${50 + 8.5} ${T + 3.2}Q${50 + 4} ${fh + 0.6} 50 ${fh}Q${50 - 4} ${fh + 0.6} ${50 - 8.5} ${T + 3.2}Q${50 - hw + 2} ${T + 6.5} ${50 - hw + 2} 37L${50 - hw + 1.6} ${sy}`;
      break;
    case 'bun':
    case 'tied':
    case 'long':
    case 'shoulder': {
      // centre parting, hair drawn back or falling behind the shoulders
      const up = style === 'bun' || style === 'tied';
      o = up ? 2 : 3; sy = up ? 43 : 50; fh = T + 7; cover = !up;
      const iy = up ? 37 : 41;
      hl = P`L${50 + hw - (cover ? 0.6 : 1.6)} ${sy}L${50 + hw - 1.8} ${iy}Q${50 + hw - 4} ${fh + 3.4} 50.5 ${fh - 0.6}Q${50 - hw + 4} ${fh + 3.4} ${50 - hw + 1.8} ${iy}L${50 - hw + (cover ? 0.6 : 1.6)} ${sy}`;
      if (style === 'bun') back = `<ellipse cx="50" cy="${fmt(T - 3)}" rx="7.4" ry="4.4" fill="${H}"/>`;
      else if (!up) {
        const by = style === 'long' ? 84 : 73;
        back = el(P`M${50 - hw - 3.5} 40C${50 - hw - 6} 52 ${50 - hw - 6.5} ${by - 8} ${50 - hw - 3} ${by}H${50 + hw + 3}C${50 + hw + 6.5} ${by - 8} ${50 + hw + 6} 52 ${50 + hw + 3.5} 40Z`, dk(H, 0.12));
      }
      break;
    }
    case 'bob':
    case 'perm': {
      // side-swept fringe over a fuller shape that covers the ears
      o = style === 'perm' ? 4.4 : 3.2; sy = style === 'perm' ? 50 : 54; fh = T + 8; cover = true;
      hl = P`L${50 + hw - 0.4} ${sy}L${50 + hw - 1.6} 41Q${50 + hw - 2.5} ${fh + 3.5} ${50 + 3} ${fh + 1.5}Q${50 - 5} ${fh} ${50 - 8} ${fh - 2.5}Q${50 - hw + 3} ${fh + 2} ${50 - hw + 1.6} 41L${50 - hw + 0.4} ${sy}`;
      if (style === 'bob') back = el(P`M${50 - hw - 2.5} 42C${50 - hw - 5} 52 ${50 - hw - 4} 60 ${50 - hw} 63H${50 + hw}C${50 + hw + 4} 60 ${50 + hw + 5} 52 ${50 + hw + 2.5} 42Z`, dk(H, 0.12));
      break;
    }
    case 'pixie':
      o = 2.8; sy = 44; fh = T + 9;
      hl = P`L${50 + hw - 1.4} ${sy}L${50 + hw - 2} 38Q${50 + hw - 3} ${fh + 2} ${50 + 3} ${fh + 0.5}Q${50 - 6} ${fh - 0.5} ${50 - hw + 4.5} ${fh - 3.5}L${50 - hw + 2.2} 37L${50 - hw + 1.4} ${sy}`;
      break;
    default: // 'side' — neat side parting
      hl = P`L${50 + hw - 1.6} ${sy}L${50 + hw - 2.2} 36Q${50 + hw - 2.6} ${fh + 1.6} ${50 + 5} ${fh + 0.4}Q${50 - 3} ${fh - 0.8} ${50 - 7.5} ${fh - 2.4}Q${50 - hw + 3.2} ${fh + 0.4} ${50 - hw + 2.2} 36L${50 - hw + 1.6} ${sy}`;
  }
  const outer = P`M${50 - hw - o * 0.7} ${sy}C${50 - hw - o} ${T + 5} ${50 - hw * 0.72} ${T - o} 50 ${T - o}C${50 + hw * 0.72} ${T - o} ${50 + hw + o} ${T + 5} ${50 + hw + o * 0.7} ${sy}`;
  let top = el(outer + hl + 'Z', H);
  // soft highlight arc on the lit (left) side
  top += ln(P`M${50 - hw + 1.5} ${T + 3.6}Q${50 - hw * 0.5} ${T - o + 1.6} ${50 - 1} ${T - o + 1.5}`, H2, 1.3, RC + ' opacity=".7"');
  return [back, top, cover];
}

function drawFacialHair(p, g, H) {
  const { hw, jw, cw, chin } = g;
  const kind = p.facialHair;
  if (!kind || kind === 'none') return '';
  const my = 57.6 + (chin - 65) * 0.35;
  const mo = P`M${50 - 6.4} ${my - 1.3}Q${50 - 3.4} ${my - 4.4} 50 ${my - 3.3}Q${50 + 3.4} ${my - 4.4} ${50 + 6.4} ${my - 1.3}Q${50 + 3} ${my - 2.3} 50 ${my - 1.9}Q${50 - 3} ${my - 2.3} ${50 - 6.4} ${my - 1.3}Z`;
  if (kind === 'moustache') return el(mo, H);
  if (kind === 'goatee') {
    return el(P`M${50 - 5.8} ${my - 1.5}Q${50 - 3.2} ${my - 4} 50 ${my - 3.1}Q${50 + 3.2} ${my - 4} ${50 + 5.8} ${my - 1.5}Q${50 + 3} ${my - 2.5} 50 ${my - 2.1}Q${50 - 3} ${my - 2.5} ${50 - 5.8} ${my - 1.5}Z`, H)
      + el(P`M${50 - 3.6} ${my + 3.4}Q50 ${my + 2.4} ${50 + 3.6} ${my + 3.4}L${50 + cw} ${chin - 0.2}Q50 ${chin + 2.4} ${50 - cw} ${chin - 0.2}Z`, H)
      + (p.goateeLinked === false ? '' : ln(P`M${50 - 5.6} ${my - 1.6}Q${50 - 6.6} ${my + 2} ${50 - 3.8} ${my + 4.2}M${50 + 5.6} ${my - 1.6}Q${50 + 6.6} ${my + 2} ${50 + 3.8} ${my + 4.2}`, H, 1.1, RC));
  }
  const bl = kind === 'longbeard' ? 8.5 : kind === 'stubble' ? 0.4 : 2.6; // how far it hangs below the chin
  const d = P`M${50 - hw} 44C${50 - hw} 51 ${50 - jw - 2} 56 ${50 - jw - 0.6} 59.5C${50 - jw + 0.6} ${chin + bl * 0.5} ${50 - cw - 1.5} ${chin + bl} 50 ${chin + bl}C${50 + cw + 1.5} ${chin + bl} ${50 + jw - 0.6} ${chin + bl * 0.5} ${50 + jw + 0.6} 59.5C${50 + jw + 2} 56 ${50 + hw} 51 ${50 + hw} 44L${50 + hw - 2.4} 46C${50 + hw - 3} 53 ${50 + 9.5} ${my - 3.4} ${50 + 5.6} ${my - 3.2}Q50 ${my - 4.6} ${50 - 5.6} ${my - 3.2}C${50 - 9.5} ${my - 3.4} ${50 - hw + 3} 53 ${50 - hw + 2.4} 46Z`;
  return el(d, H, kind === 'stubble' ? ' opacity=".22"' : '');
}

function drawFeatures(p, g, S, S2, S3, brow) {
  const { chin } = g;
  const fem = p.sex === 'F';
  const k = (chin - 65) * 0.35;          // stretch lower features on long faces
  const ex = 7.1, ny = 52.6 + k * 0.6, my = 57.6 + k;
  let s = '';
  const ink = '#2a1b14';

  // eyes
  const ev = { almond: [2.7, 1.65, 2.5], round: [2.6, 1.9, 2.7], narrow: [2.8, 1.25, 1.7], hooded: [2.7, 1.4, 1.5] }[p.eyes] || [2.7, 1.65, 2.5];
  const [rx, ry, lid] = ev;
  const white = mix('#fbf8f2', S, 0.14);
  for (const x of [50 - ex, 50 + ex]) {
    s += `<ellipse cx="${fmt(x)}" cy="${EY}" rx="${rx}" ry="${ry}" fill="${white}"/>`
      + `<circle cx="${fmt(x)}" cy="${fmt(EY + (ry < 1.5 ? 0.1 : 0))}" r="${fmt(Math.min(1.55, ry + 0.12))}" fill="${ink}"/>`
      + `<circle cx="${fmt(x - 0.55)}" cy="${fmt(EY - 0.5)}" r=".42" fill="#fff"/>`;
  }
  const lidD = x => P`M${x - rx - 0.3} ${EY + 0.1}Q${x} ${EY - lid} ${x + rx + 0.3} ${EY + 0.1}`;
  s += ln(lidD(50 - ex) + lidD(50 + ex), ink, fem ? 1.15 : 0.9, RC);
  if (p.eyes === 'hooded') s += ln(P`M${50 - ex - 2.6} ${EY - 1.7}Q${50 - ex} ${EY - 3.2} ${50 - ex + 2.6} ${EY - 1.9}M${50 + ex - 2.6} ${EY - 1.9}Q${50 + ex} ${EY - 3.2} ${50 + ex + 2.6} ${EY - 1.7}`, S3, 0.6, RC);

  // brows (inner end toward the nose)
  const bw = { flat: 1.5, soft: 1.4, thick: 2.2, arched: 1.25, thin: 0.9 }[p.brows] || 1.4;
  const bd = sgn => {
    const xi = 50 + sgn * (ex - 3.7), xo = 50 + sgn * (ex + 3.9), xm = 50 + sgn * (ex + 0.4);
    switch (p.brows) {
      case 'arched': return P`M${xi} 41.5Q${xm} 38.7 ${xo} 41.2`;
      case 'soft': return P`M${xi} 41.8Q${xm} 39.6 ${xo} 41.6`;
      case 'thick': return P`M${xi} 41.4Q${xm} 39.8 ${xo} 41.3`;
      default: return P`M${xi} 41.3Q${xm} 40.3 ${xo} 41.3`;
    }
  };
  s += ln(bd(-1) + bd(1), brow, fem ? bw * 0.8 : bw, RC);

  // nose
  const nd = {
    soft: P`M47.7 ${ny}Q50 ${ny + 1.9} 52.3 ${ny}`,
    line: P`M50.9 ${ny - 6.4}L51.8 ${ny - 0.8}Q50.6 ${ny + 1.1} 48.3 ${ny + 0.2}`,
    broad: P`M46.8 ${ny - 0.6}Q47.3 ${ny + 1.3} 48.9 ${ny + 0.6}Q50 ${ny + 1.6} 51.1 ${ny + 0.6}Q52.7 ${ny + 1.3} 53.2 ${ny - 0.6}`,
    pointed: P`M50.7 ${ny - 5.6}L52.1 ${ny - 0.2}L49.1 ${ny + 0.7}`,
  }[p.nose] || P`M47.7 ${ny}Q50 ${ny + 1.9} 52.3 ${ny}`;
  s += ln(nd, S3, 1, RC + ' stroke-linejoin="round"');

  // mouth
  const mc = mix(S, '#7a2a22', 0.58);
  const bearded = p.facialHair === 'beard' || p.facialHair === 'longbeard';
  if (fem && p.lipstick !== false && p.mouth !== 'grin') {
    const up = p.mouth === 'smile' ? 1 : 0;
    s += el(P`M${50 - 4.6} ${my - 0.3 - up * 0.5}Q${50 - 2} ${my - 1.5} 50 ${my - 0.7}Q${50 + 2} ${my - 1.5} ${50 + 4.6} ${my - 0.3 - up * 0.5}Q50 ${my + 2.9 + up * 0.5} ${50 - 4.6} ${my - 0.3 - up * 0.5}Z`, mix(p.lipColor || '#b5485a', S, 0.15));
    s += ln(P`M${50 - 4.2} ${my - 0.2 - up * 0.4}Q50 ${my + 0.9 + up * 0.6} ${50 + 4.2} ${my - 0.2 - up * 0.4}`, dk(p.lipColor || '#b5485a', 0.35), 0.5, RC);
  } else if (p.mouth === 'grin') {
    s += el(P`M${50 - 5} ${my - 0.9}Q50 ${my + 0.3} ${50 + 5} ${my - 0.9}Q50 ${my + 4.4} ${50 - 5} ${my - 0.9}Z`, '#fbf8f2', ` stroke="${mc}" stroke-width=".8" stroke-linejoin="round"`);
  } else {
    const d = p.mouth === 'smile' ? P`M${50 - 4.9} ${my - 0.7}Q50 ${my + 2.8} ${50 + 4.9} ${my - 0.7}`
      : p.mouth === 'firm' ? P`M${50 - 4.2} ${my + 0.3}Q50 ${my - 0.2} ${50 + 4.2} ${my + 0.3}`
        : P`M${50 - 4.4} ${my - 0.1}Q50 ${my + 1.3} ${50 + 4.4} ${my - 0.1}`;
    s += ln(d, bearded ? lt(mc, 0.25) : mc, 1.15, RC);
    if (!bearded && p.facialHair !== 'goatee') s += ln(P`M${50 - 1.9} ${my + 2.7}Q50 ${my + 3.3} ${50 + 1.9} ${my + 2.7}`, S2, 0.8, RC);
  }

  // age lines
  const L = p.lines | 0;
  if (L > 0) {
    let d = bearded ? '' : P`M${50 - 4.2} ${ny - 0.6}Q${50 - 6.4} ${ny + 2.4} ${50 - 6} ${my + 0.2}M${50 + 4.2} ${ny - 0.6}Q${50 + 6.4} ${ny + 2.4} ${50 + 6} ${my + 0.2}`;
    d += P`M${50 - ex - 2.2} ${EY + 2.8}Q${50 - ex} ${EY + 3.7} ${50 - ex + 2.2} ${EY + 2.8}M${50 + ex - 2.2} ${EY + 2.8}Q${50 + ex} ${EY + 3.7} ${50 + ex + 2.2} ${EY + 2.8}`;
    const hat = p.headwear;
    const brim = hat === 'none' || hat === 'selendang';
    if (L > 1 || brim) d += P`M${50 - 5} 36.8Q50 35.9 ${50 + 5} 36.8`;
    if (L > 1 && brim && p.hair !== 'fringe') d += P`M${50 - 4} 34.6Q50 33.8 ${50 + 4} 34.6`;
    s += ln(d, S3, 0.6, RC + ' opacity=".5"');
  }
  if (p.bindi) s += `<circle cx="50" cy="40.4" r="1" fill="#a8202c"/>`;
  return s;
}

function drawGlasses(p, g) {
  const kind = p.glasses;
  if (!kind || kind === 'none') return '';
  const { hw } = g;
  const c = p.glassesColor || '#1c1c1f';
  const ex = 7.1, y = EY + 0.3;
  let lens, w = 0.95;
  if (kind === 'round') lens = [50 - ex, 50 + ex].map(x => `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="4.4"/>`).join('');
  else if (kind === 'halfrim') {
    lens = [50 - ex, 50 + ex].map(x => `<path d="${P`M${x - 4.7} ${y - 2.4}Q${x - 4.7} ${y + 3.6} ${x} ${y + 3.6}Q${x + 4.7} ${y + 3.6} ${x + 4.7} ${y - 2.4}Z`}" stroke-width=".5"/>`).join('')
      + `<path d="${P`M${50 - ex - 4.9} ${y - 2.5}H${50 - ex + 4.9}M${50 + ex - 4.9} ${y - 2.5}H${50 + ex + 4.9}`}" fill="none" stroke-width="1.9" stroke-linecap="round"/>`;
  } else {
    if (kind === 'rimless') w = 0.45;
    lens = [50 - ex, 50 + ex].map(x => `<rect x="${fmt(x - 4.7)}" y="${fmt(y - 3.1)}" width="9.4" height="6.3" rx="1.5"/>`).join('');
  }
  const arms = ln(P`M${50 - 2.5} ${y - 0.6}Q50 ${y - 1.9} ${50 + 2.5} ${y - 0.6}M${50 - ex - 4.6} ${y - 1}L${50 - hw + 0.2} ${y - 1.8}M${50 + ex + 4.6} ${y - 1}L${50 + hw - 0.2} ${y - 1.8}`, c, Math.max(w, 0.7));
  return `<g fill="#fff" fill-opacity=".16" stroke="${c}" stroke-width="${w}">${lens}</g>${arms}`;
}

// Headwear. Returns [beforeFace (over the shoulders), afterFace, last, behindBody].
function drawHeadwear(p, g) {
  const { hw, jw, cw, chin, sw } = g;
  const kind = p.headwear;
  const C = p.headwearColor;
  if (!kind || kind === 'none' || !C) return ['', '', '', ''];
  const light = lum(C) > 0.55;
  const C2 = dk(C, light ? 0.16 : 0.3), C3 = lt(C, light ? 0.5 : 0.18);
  switch (kind) {
    case 'songkok': {
      const d = P`M${50 - hw - 1.1} ${T + 9.6}L${50 - hw - 0.3} ${T - 4.4}Q${50 - hw - 0.2} ${T - 6.6} ${50 - hw + 2.2} ${T - 6.9}Q50 ${T - 8.3} ${50 + hw - 2.2} ${T - 6.9}Q${50 + hw + 0.2} ${T - 6.6} ${50 + hw + 0.3} ${T - 4.4}L${50 + hw + 1.1} ${T + 9.6}Q50 ${T + 5.4} ${50 - hw - 1.1} ${T + 9.6}Z`;
      return ['', el(d, C)
        + el(P`M${50 + 6} ${T - 7.3}L${50 + hw - 2} ${T - 6.6}L${50 + hw + 0.2} ${T - 4.4}L${50 + hw + 1} ${T + 9.4}Q${50 + hw * 0.75} ${T + 7.6} ${50 + 6} ${T + 6.8}Z`, '#000', ' opacity=".3"')
        + ln(P`M${50 - hw + 2.4} ${T - 4.6}L${50 - hw + 1.9} ${T + 6}`, lt(C, 0.2), 1.7, RC), '', ''];
    }
    case 'kopiah': {
      const d = P`M${50 - hw - 0.4} ${T + 8.2}C${50 - hw - 0.8} ${T - 2} ${50 - hw * 0.6} ${T - 6.2} 50 ${T - 6.2}C${50 + hw * 0.6} ${T - 6.2} ${50 + hw + 0.8} ${T - 2} ${50 + hw + 0.4} ${T + 8.2}Q50 ${T + 4} ${50 - hw - 0.4} ${T + 8.2}Z`;
      return ['', el(d, C)
        + el(P`M${50 + hw * 0.45} ${T - 5.2}C${50 + hw * 0.8} ${T - 4} ${50 + hw + 0.8} ${T - 1} ${50 + hw + 0.4} ${T + 8.2}Q${50 + hw * 0.7} ${T + 6.6} ${50 + hw * 0.5} ${T + 6}Z`, '#000', ' opacity=".12"')
        + ln(P`M${50 - hw - 0.3} ${T + 4.6}Q50 ${T + 0.4} ${50 + hw + 0.3} ${T + 4.6}`, C2, 0.8), ''];
    }
    case 'serban': {
      const d = P`M${50 - hw - 2.2} ${T + 9.4}C${50 - hw - 7} ${T + 1} ${50 - hw - 2} ${T - 9} 50 ${T - 9.4}C${50 + hw + 2} ${T - 9} ${50 + hw + 7} ${T + 1} ${50 + hw + 2.2} ${T + 9.4}Q50 ${T + 4} ${50 - hw - 2.2} ${T + 9.4}Z`;
      const tail = el(P`M${50 - hw - 1} ${T + 8}C${50 - hw - 5.5} 44 ${50 - hw - 6} 62 ${50 - hw - 5} 80H${50 - hw + 2}V40Z`, dk(C, 0.1));
      return ['', el(d, C)
        + el(P`M${50 + hw * 0.5} ${T - 8}C${50 + hw + 3} ${T - 6} ${50 + hw + 6.5} ${T + 1} ${50 + hw + 2.2} ${T + 9.4}Q${50 + hw * 0.75} ${T + 7} ${50 + hw * 0.5} ${T + 6.2}Z`, '#000', ' opacity=".1"')
        + ln(P`M${50 - hw - 3.6} ${T + 4.6}Q${50 - 2} ${T - 4.5} ${50 + hw + 3.4} ${T - 1.5}M${50 - hw - 1.5} ${T - 3.4}Q${50 + 2} ${T + 3.5} ${50 + hw + 3.8} ${T + 4.4}M${50 - hw * 0.5} ${T - 8.2}Q${50 + 3} ${T - 5.5} ${50 + hw + 0.6} ${T - 6}`, C2, 0.8, RC), '', tail];
    }
    case 'turban': {
      const d = P`M${50 - hw - 2.6} 43.5C${50 - hw - 7.5} 28 ${50 - hw + 2} ${T - 9.5} 50 ${T - 11}C${50 + hw - 2} ${T - 9.5} ${50 + hw + 7.5} 28 ${50 + hw + 2.6} 43.5L${50 + hw - 1.2} 39.5C${50 + hw - 3} ${T + 11.5} ${50 + 4.5} ${T + 7} 50 ${T + 4.6}C${50 - 4.5} ${T + 7} ${50 - hw + 3} ${T + 11.5} ${50 - hw + 1.2} 39.5Z`;
      return ['', el(d, C)
        + ln(P`M${50 - hw - 4.4} 34Q${50 - 7} ${T + 2} 50 ${T - 1.2}Q${50 + 7} ${T + 2} ${50 + hw + 4.4} 34M${50 - hw - 2} 26.5Q${50 - 6} ${T - 4.2} 50 ${T - 6.2}Q${50 + 6} ${T - 4.2} ${50 + hw + 2} 26.5`, C2, 0.9, RC)
        + ln(P`M${50 - hw - 3.4} 38.5Q${50 - 6} ${T + 6} 50 ${T + 2.2}`, C3, 1, RC + ' opacity=".6"')
        + el(P`M${50 - 2.6} ${T + 6}L50 ${T + 4.6}L${50 + 2.6} ${T + 6}L50 ${T + 8.6}Z`, C2), ''];
    }
    case 'tudung':
    case 'tudungLabuh': {
      const lab = kind === 'tudungLabuh';
      const topD = P`M50 ${T - 4.6}C${50 + hw * 0.72} ${T - 4.6} ${50 + hw + 5.6} ${T + 4} ${50 + hw + 5} 44`;
      const topL = P`C${50 - hw - 5.6} ${T + 4} ${50 - hw * 0.72} ${T - 4.6} 50 ${T - 4.6}Z`;
      const outer = lab
        ? topD + P`C${50 + hw + 5} 57 ${50 + sw * 0.78} 64 ${50 + sw * 0.96} 80L${50 + sw + 1} 100H${50 - sw - 1}L${50 - sw * 0.96} 80C${50 - sw * 0.78} 64 ${50 - hw - 5} 57 ${50 - hw - 5} 44` + topL
        : topD + P`C${50 + hw + 5} 57 ${50 + hw + 8} 66 ${50 + sw * 0.7} 77C${50 + sw * 0.6} 90 61 95 50 95C39 95 ${50 - sw * 0.6} 90 ${50 - sw * 0.7} 77C${50 - hw - 8} 66 ${50 - hw - 5} 57 ${50 - hw - 5} 44` + topL;
      const open = P`M50 ${T + 7}C${50 - hw * 0.62} ${T + 7} ${50 - hw + 1.4} ${T + 13} ${50 - hw + 1.6} 44C${50 - hw + 1.6} 52 ${50 - jw - 0.4} 57.5 ${50 - jw + 1} 60.5C${50 - jw + 3} ${chin + 0.5} ${50 - cw - 1.5} ${chin + 2.4} 50 ${chin + 2.4}C${50 + cw + 1.5} ${chin + 2.4} ${50 + jw - 3} ${chin + 0.5} ${50 + jw - 1} 60.5C${50 + jw + 0.4} 57.5 ${50 + hw - 1.6} 52 ${50 + hw - 1.6} 44C${50 + hw - 1.4} ${T + 13} ${50 + hw * 0.62} ${T + 7} 50 ${T + 7}Z`;
      const inner = lab || p.innerCap
        ? ln(P`M${50 - hw + 1.6} 41C${50 - hw + 1.4} ${T + 13} ${50 - hw * 0.62} ${T + 7} 50 ${T + 7}C${50 + hw * 0.62} ${T + 7} ${50 + hw - 1.4} ${T + 13} ${50 + hw - 1.6} 41`, light ? dk(C, 0.42) : lt(C, 0.6), 2.6)
        : '';
      const folds = ln(P`M${50 + hw + 2.6} 50C${50 + hw + 3.4} 62 ${50 + 9} 70 ${50 + 2} ${chin + 6}M${50 - hw - 2.6} 52C${50 - hw - 2.6} 62 ${50 - 8} 71 ${50 - 1} ${chin + 8.5}`, C2, 0.9, RC)
        + ln(P`M${50 - hw - 1.4} 37Q${50 - hw - 1.6} ${T + 2.5} ${50 - 6} ${T - 1.4}`, C3, 1.6, RC + ' opacity=".7"')
        + el(P`M${50 + hw * 0.5} ${T - 3.2}C${50 + hw + 3.6} ${T + 1} ${50 + hw + 5.4} 30 ${50 + hw + 5} 44C${50 + hw + 5} 53 ${50 + hw + 7} 62 ${50 + sw * 0.7} 77L${50 + hw + 2} 70C${50 + hw} 58 ${50 + hw + 0.5} 40 ${50 + hw * 0.5} ${T - 3.2}Z`, '#000', ' opacity=".1"');
      return [el(outer, dk(C, light ? 0.3 : 0.4)), inner + el(outer + open, C, ' fill-rule="evenodd"') + folds, ''];
    }
    case 'selendang': {
      // loose shawl: a hood behind the head falling as two panels over the shoulders,
      // plus a band over the crown that leaves the front of the hair showing
      const { nw } = g;
      const sideR = P`C${50 + hw * 0.8} ${T - 5.6} ${50 + hw + 7} ${T + 3} ${50 + hw + 7} 42`;
      const drape = P`M50 ${T - 5.6}` + sideR + P`C${50 + hw + 7} 56 ${50 + hw + 11} 66 ${50 + sw * 0.74} 77L${50 + sw * 0.6} 100H${50 + 12}L${50 + nw + 2.6} 68H${50 - nw - 2.6}L${50 - 12} 100H${50 - sw * 0.6}L${50 - sw * 0.74} 77C${50 - hw - 11} 66 ${50 - hw - 7} 56 ${50 - hw - 7} 42C${50 - hw - 7} ${T + 3} ${50 - hw * 0.8} ${T - 5.6} 50 ${T - 5.6}Z`;
      const band = P`M${50 - hw - 7} 43C${50 - hw - 7} ${T + 3} ${50 - hw * 0.8} ${T - 5.6} 50 ${T - 5.6}` + sideR + P`V43H${50 + hw + 2.8}C${50 + hw + 2.8} ${T + 7} ${50 + hw * 0.62} ${T + 0.8} 50 ${T + 0.8}C${50 - hw * 0.62} ${T + 0.8} ${50 - hw - 2.8} ${T + 7} ${50 - hw - 2.8} 43Z`;
      return [el(drape, C) + ln(P`M${50 + hw + 5} 50C${50 + hw + 6} 64 ${50 + 17} 80 ${50 + 15} 100M${50 - hw - 5} 50C${50 - hw - 6} 64 ${50 - 17} 80 ${50 - 15} 100`, C2, 0.9, RC)
        + ln(P`M${50 + 12} 100L${50 + nw + 2.6} 68M${50 - 12} 100L${50 - nw - 2.6} 68`, C3, 1.2),
      '', el(band, C) + ln(P`M${50 - hw - 2.8} 43C${50 - hw - 2.8} ${T + 7} ${50 - hw * 0.62} ${T + 0.8} 50 ${T + 0.8}C${50 + hw * 0.62} ${T + 0.8} ${50 + hw + 2.8} ${T + 7} ${50 + hw + 2.8} 43`, C3, 1.1)
        + el(P`M${50 + hw * 0.5} ${T - 4.6}C${50 + hw + 4} ${T - 1} ${50 + hw + 7} 30 ${50 + hw + 7} 43H${50 + hw + 2.8}C${50 + hw + 2.8} 32 ${50 + hw} ${T + 3} ${50 + hw * 0.5} ${T - 4.6}Z`, '#000', ' opacity=".1"'), ''];
    }
    default:
      return ['', '', '', ''];
  }
}

function safeId(s) { return 'av' + hash32(s).toString(36); }

/**
 * Render a medallion portrait.
 * @param {{id:string,name?:string,sex?:'M'|'F',ethnicity?:string,age?:number|null,party?:string,year?:number}} person
 * @param {{size?:number,bg?:string,ring?:boolean}} [opts]
 * @returns {string} SVG markup
 */
export function avatarSVG(person, opts = {}) {
  const party = String((person && person.party) || '').toUpperCase();
  const bg = hex(rgb(opts.bg || (PARTY_STYLE[party] ? PARTY_STYLE[party].color : NAVY)));
  const size = opts.size == null ? 96 : opts.size;
  const p = avatarParams({ ...(person || {}), _bg: bg }, opts.override);
  const g = geom(p);
  const { hw, nw, chin } = g;

  const S = hex(rgb(p.skin));
  const S2 = mix(S, '#6b2e12', 0.2);
  const S3 = mix(S, '#4a1d0a', 0.46);
  const H = hex(rgb(p.hairColor));
  const fhc = p.facialHairColor ? hex(rgb(p.facialHairColor)) : (p.grey > 0.08 && p.grey < 1 ? mix(H, WHITE, 0.25) : H);
  const brow = lum(H) > 0.5 ? mix(H, '#3a3530', 0.55) : H;

  const uid = safeId([p.year, p.party, bg, person && person.id, p.age].join('|'));
  const [attU, attO] = drawAttire(p, g, S, S2);
  const [hairB, hairT, coverEars] = drawHair(p, g, H);
  const [hatB, hatA, hatL, hatBack = ''] = drawHeadwear(p, g);
  const covered = coverEars || /^(tudung|tudungLabuh|turban)$/.test(p.headwear);

  let s = '';
  // behind everything: long hair, serban tail
  s += hatBack + hairB;
  // body
  s += attU;
  // neck + the shadow the chin throws on it
  s += el(P`M${50 - nw} 55V70Q50 77 ${50 + nw} 70V55Z`, S)
    + el(P`M${50 - nw} 57V${chin}Q50 ${chin + 8} ${50 + nw} ${chin - 1.5}V57Z`, S2);
  s += attO;
  s += hatB;
  // ears
  if (!covered) {
    s += `<ellipse cx="${fmt(50 - hw)}" cy="46.6" rx="2.4" ry="3.7" fill="${S}"/><ellipse cx="${fmt(50 + hw)}" cy="46.6" rx="2.4" ry="3.7" fill="${S2}"/>`;
    if (p.earrings && p.sex === 'F') s += `<circle cx="${fmt(50 - hw - 0.6)}" cy="51" r="1.1" fill="${GOLD}"/><circle cx="${fmt(50 + hw + 0.6)}" cy="51" r="1.1" fill="${GOLD}"/>`;
  }
  // face
  s += el(facePath(g), S) + el(faceShade(g), S2);
  if (g.b > 0.8 && p.facialHair !== 'beard' && p.facialHair !== 'longbeard') s += ln(P`M${50 - g.cw - 2.5} ${chin - 1.4}Q50 ${chin - 3.6} ${50 + g.cw + 2.5} ${chin - 1.4}`, S2, 0.8, RC);
  s += drawFacialHair(p, g, fhc);
  s += drawFeatures(p, g, S, S2, S3, brow);
  s += hairT;
  s += drawGlasses(p, g);
  s += hatA + hatL;

  const ring = opts.ring === false ? ''
    : '<circle cx="50" cy="50" r="46.9" fill="none" stroke="#c9a45c" stroke-width="3.2"/><circle cx="50" cy="50" r="45.5" fill="none" stroke="#ecd08e" stroke-width=".7"/><circle cx="50" cy="50" r="48.7" fill="none" stroke="#5c4720" stroke-width=".7"/>';
  const dark = lum(bg) < 0.22;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">`
    + `<defs><radialGradient id="${uid}g" cx=".5" cy=".4" r=".62"><stop offset="0" stop-color="${lt(bg, dark ? 0.36 : 0.3)}"/><stop offset=".62" stop-color="${dark ? lt(bg, 0.1) : bg}"/><stop offset="1" stop-color="${dk(bg, 0.5)}"/></radialGradient>`
    + `<clipPath id="${uid}c"><circle cx="50" cy="50" r="46"/></clipPath></defs>`
    + `<circle cx="50" cy="50" r="46" fill="url(#${uid}g)"/>`
    + `<g clip-path="url(#${uid}c)"><g transform="translate(-6 -6.6) scale(1.12)">${s}</g></g>${ring}</svg>`;
}
