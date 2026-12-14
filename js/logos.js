// logos.js — party colours and hand-drawn party emblems for Tiga Negeri.
//
// Every emblem here is an original, simplified redraw in one flat badge style,
// inspired by the party's well-known election symbol and colours. None of them
// is traced from, or a copy of, an official logo file. Dependency-free, no DOM.
//
//   PARTY_STYLE[code] -> { color, ink, name, full }
//   partyLogoSVG(code, size = 32) -> '<svg ...>' (viewBox 0 0 64 64)
//   partyColor(code)  -> map-fill colour (deterministic muted fallback)
//   partyInk(code)    -> readable text colour over partyColor(code)
//
// Parties get a round badge, coalitions (codes prefixed "C:") get a shield.

const GOLD = '#c9a45c';
const SERIF = "Palatino,'Palatino Linotype','Book Antiqua',Georgia,serif";

// color = map fill (chosen to stay distinguishable on dark navy); ink = text over it.
// badge = emblem background when it differs from the map fill.
export const PARTY_STYLE = {
  // ── Alliance / Barisan Nasional family ───────────────────────────────
  UMNO:     { color: '#1c2f8c', ink: '#ffffff', name: 'UMNO', full: 'United Malays National Organisation' },
  MCA:      { color: '#5b8cf0', ink: '#ffffff', name: 'MCA', full: 'Malaysian Chinese Association' },
  MIC:      { color: '#1fa187', ink: '#ffffff', name: 'MIC', full: 'Malaysian Indian Congress' },
  GERAKAN:  { color: '#8bc34a', ink: '#14210a', name: 'Gerakan', full: 'Parti Gerakan Rakyat Malaysia' },
  PPP:      { color: '#5b7fd6', ink: '#ffffff', name: 'PPP', full: "People's Progressive Party" },
  MYPPP:    { color: '#6f8fe0', ink: '#ffffff', name: 'myPPP', full: "People's Progressive Party (myPPP)" },
  // ── Islamist / Malay opposition ──────────────────────────────────────
  PAS:      { color: '#128a45', ink: '#ffffff', name: 'PAS', full: 'Parti Islam Se-Malaysia' },
  S46:      { color: '#f2c400', ink: '#1d2b10', name: 'Semangat 46', full: 'Parti Melayu Semangat 46' },
  BERJASA:  { color: '#3d9970', ink: '#ffffff', name: 'BERJASA', full: 'Barisan Jemaah Islamiah Se-Malaysia' },
  HAMIM:    { color: '#5fae57', ink: '#10240f', name: 'HAMIM', full: 'Parti Hizbul Muslimin Malaysia' },
  AMANAH:   { color: '#f59e0b', ink: '#2a1a00', name: 'Amanah', full: 'Parti Amanah Negara' },
  BERSATU:  { color: '#8c1c2c', ink: '#ffffff', name: 'Bersatu', full: 'Parti Pribumi Bersatu Malaysia' },
  PEJUANG:  { color: '#5a3e85', ink: '#ffffff', name: 'Pejuang', full: 'Parti Pejuang Tanah Air' },
  PUTRA:    { color: '#a8324a', ink: '#ffffff', name: 'Putra', full: 'Parti Bumiputera Perkasa Malaysia' },
  NEG:      { color: '#b08d2f', ink: '#1f1803', name: 'Parti Negara', full: 'Parti Negara' },
  // ── Multiracial / reformist ──────────────────────────────────────────
  DAP:      { color: '#d7262e', ink: '#ffffff', name: 'DAP', full: 'Democratic Action Party', badge: '#ffffff' },
  PKR:      { color: '#35b0e6', ink: '#06202e', name: 'PKR', full: 'Parti Keadilan Rakyat' },
  PKN:      { color: '#4a9fdc', ink: '#06202e', name: 'Keadilan', full: 'Parti Keadilan Nasional' },
  MUDA:     { color: '#e6e6e6', ink: '#111111', name: 'MUDA', full: 'Malaysian United Democratic Alliance', badge: '#111111' },
  PAP:      { color: '#bcd3ee', ink: '#0d2147', name: 'PAP', full: "People's Action Party", badge: '#ffffff' },
  UDP:      { color: '#9a6fb0', ink: '#ffffff', name: 'UDP', full: 'United Democratic Party' },
  MP:       { color: '#6c7a89', ink: '#ffffff', name: 'Malayan Party', full: 'Malayan Party' },
  PEKEMAS:  { color: '#d18a2c', ink: '#241400', name: 'PEKEMAS', full: 'Parti Keadilan Masyarakat Malaysia' },
  SDP:      { color: '#c97b9b', ink: '#2b0f1c', name: 'SDP', full: 'Socialist Democratic Party' },
  NCP:      { color: '#7a8f3c', ink: '#ffffff', name: 'NCP', full: 'National Convention Party' },
  KITA:     { color: '#7c6f64', ink: '#ffffff', name: 'KITA', full: 'Parti Kesejahteraan Insan Tanah Air' },
  PBM:      { color: '#3aa6a6', ink: '#04201f', name: 'PBM', full: 'Parti Bangsa Malaysia' },
  IPF:      { color: '#b565a7', ink: '#ffffff', name: 'IPF', full: 'Indian Progressive Front' },
  WARISAN:  { color: '#5fc3d6', ink: '#06262c', name: 'Warisan', full: 'Parti Warisan' },
  // ── Left ─────────────────────────────────────────────────────────────
  LPM:      { color: '#b5342a', ink: '#ffffff', name: 'Labour', full: 'Labour Party of Malaya' },
  PR:       { color: '#d94a6a', ink: '#ffffff', name: 'Parti Rakyat', full: 'Partai Ra\'ayat' },
  PRM:      { color: '#d94a6a', ink: '#ffffff', name: 'PRM', full: 'Parti Rakyat Malaysia' },
  PSRM:     { color: '#cf4460', ink: '#ffffff', name: 'PSRM', full: 'Parti Sosialis Rakyat Malaysia' },
  PSM:      { color: '#a8321e', ink: '#ffffff', name: 'PSM', full: 'Parti Sosialis Malaysia' },
  // ── Independents ─────────────────────────────────────────────────────
  BEBAS:    { color: '#8a8f98', ink: '#101418', name: 'Bebas', full: 'Independent' },
  // ── Coalitions ───────────────────────────────────────────────────────
  'C:PERIKATAN': { color: '#2f5fc4', ink: '#ffffff', name: 'Perikatan', full: 'Alliance Party (Parti Perikatan)' },
  'C:BN':    { color: '#1d4fb0', ink: '#ffffff', name: 'BN', full: 'Barisan Nasional' },
  'C:SF':    { color: '#c2413b', ink: '#ffffff', name: 'Socialist Front', full: 'Malayan Peoples\' Socialist Front' },
  'C:APU':   { color: '#2e8b57', ink: '#ffffff', name: 'APU', full: 'Angkatan Perpaduan Ummah' },
  'C:GR':    { color: '#d9a441', ink: '#241a00', name: 'Gagasan Rakyat', full: 'Gagasan Rakyat' },
  'C:HAK':   { color: '#3b8a6e', ink: '#ffffff', name: 'HAK', full: 'Harakah Keadilan Rakyat' },
  'C:BA':    { color: '#3f9fd0', ink: '#04202e', name: 'BA', full: 'Barisan Alternatif' },
  'C:PR':    { color: '#4fb6c9', ink: '#04222a', name: 'Pakatan Rakyat', full: 'Pakatan Rakyat' },
  'C:PH':    { color: '#e03a3a', ink: '#ffffff', name: 'PH', full: 'Pakatan Harapan' },
  'C:GS':    { color: '#3fa35c', ink: '#ffffff', name: 'Gagasan Sejahtera', full: 'Gagasan Sejahtera' },
  'C:PN':    { color: '#0e5a8a', ink: '#ffffff', name: 'PN', full: 'Perikatan Nasional' },
  'C:GTA':   { color: '#6a4fa3', ink: '#ffffff', name: 'GTA', full: 'Gerakan Tanah Air' },
  'C:ALONE': { color: '#6b7280', ink: '#ffffff', name: '—', full: 'No coalition' },
};

function norm(code) {
  const c = String(code == null ? '' : code).trim();
  if (PARTY_STYLE[c]) return c;
  const up = c.toUpperCase();
  return PARTY_STYLE[up] ? up : c;
}

function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

function hslHex(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const k = (n + h / 30) % 12;
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, '0');
  };
  return '#' + f(0) + f(8) + f(4);
}

function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

function shade(hex, k) { // k<0 darker, k>0 lighter
  const n = parseInt(hex.slice(1), 16);
  const t = k < 0 ? 0 : 255, a = Math.abs(k);
  const c = v => Math.round(v + (t - v) * a).toString(16).padStart(2, '0');
  return '#' + c(n >> 16) + c((n >> 8) & 255) + c(n & 255);
}

/** Map-fill colour for a party/coalition code; unknown codes get a stable muted hue. */
export function partyColor(code) {
  const c = norm(code);
  if (PARTY_STYLE[c]) return PARTY_STYLE[c].color;
  return hslHex(hashStr(c) % 360, 0.38, 0.52);
}

/** Readable text colour over partyColor(code). */
export function partyInk(code) {
  const c = norm(code);
  if (PARTY_STYLE[c]) return PARTY_STYLE[c].ink;
  return lum(partyColor(c)) > 0.6 ? '#141414' : '#ffffff';
}

// ── emblem drawing helpers (64×64 canvas, emblem kept inside r≈26) ─────────

const star = (n, R, r, rot = -90) => {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = (rot + i * 180 / n) * Math.PI / 180, q = i % 2 ? r : R;
    d += (i ? 'L' : 'M') + (32 + q * Math.cos(a)).toFixed(1) + ' ' + (32 + q * Math.sin(a)).toFixed(1);
  }
  return d + 'Z';
};

const initials = (txt, fill, y = 0) => {
  const fs = txt.length <= 1 ? 34 : txt.length === 2 ? 26 : txt.length === 3 ? 19 : 14.5;
  return `<text x="32" y="${(32 + fs * 0.35 + y).toFixed(1)}" text-anchor="middle" font-family="${SERIF}" font-weight="700" font-size="${fs}" fill="${fill}"${txt.length > 2 ? ' letter-spacing=".5"' : ''}>${txt}</text>`;
};

function tri(R, rot) {
  let d = '';
  for (let i = 0; i < 3; i++) {
    const a = (rot + i * 120) * Math.PI / 180;
    d += (i ? 'L' : 'M') + (32 + R * Math.cos(a)).toFixed(1) + ' ' + (32 + R * Math.sin(a)).toFixed(1);
  }
  return d + 'z';
}

// Bull's head shared by the Parti Rakyat lineage (PR → PSRM → PRM).
const bull = c => `<g fill="${c}"><path d="M32 49c-5.5 0-9-5.2-9-12v-6.5h18V37c0 6.8-3.5 12-9 12z"/><path d="M24.5 31c-7-.5-11.5-5-11.5-12.500c3 4.5 7 6.5 12.5 6.500zM39.5 31c7-.5 11.5-5 11.5-12.500c-3 4.5-7 6.5-12.5 6.500z"/><path d="M23 31.500l-6.5 1.500l5.5 3.500zM41 31.500l6.5 1.500l-5.5 3.500z"/></g><circle cx="28" cy="36" r="1.6" fill="#fff"/><circle cx="36" cy="36" r="1.6" fill="#fff"/><path d="M29 44.500h6" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;

// Eye-shaped mark shared by Keadilan (PKN) and PKR.
const eye = (blue, red) => `<path d="M9 12.700A30 30 0 0 0 9 51.300zM55 12.700A30 30 0 0 1 55 51.300z" fill="${red}"/><path d="M11 32Q32 12 53 32Q32 52 11 32z" fill="#fff"/><path d="M19 32Q32 20.5 45 32Q32 43.5 19 32z" fill="${blue}"/><circle cx="32" cy="32" r="4.6" fill="#fff"/>`;

// Abstract "A" chevron used for Amanah and Pakatan Harapan.
const chevron = (c, w = 6) => `<path d="M19.5 45L32 17L44.5 45" fill="none" stroke="${c}" stroke-width="${w}"/>`;

const halfWhite = (o = 1) => `<path d="M2 32A30 30 0 0 0 62 32z" fill="#fff"${o < 1 ? ` opacity="${o}"` : ''}/>`;

const EMBLEM = {
  // keris on a yellow disc, red over white
  UMNO: () => halfWhite() + `<circle cx="32" cy="32" r="15" fill="#f6c91f"/><path d="M32.3 19c2 2.6-1.7 4.3.2 7c1.9 2.7-1.5 4.3.3 6.800c.8 1.1 1 2.2.9 3.300l3.8 1.400v2h-11v-1.700l3.5-1.700c-.4-1.5-1.5-2.5-.5-4.600c1.1-2.3-2-3.9-.6-6.500c1.2-2.2 2.4-3.8 3.4-6zM30.3 39.500h3.600l1.4 4.700c-1.9 1.3-4.6 1.3-6.5 0z" fill="#0f7a3a"/>`,
  // many-pointed yellow star on blue
  MCA: () => `<path d="${star(14, 22, 13)}" fill="#ffd21f"/><circle cx="32" cy="32" r="6.5" fill="#1f4fbf"/>`,
  MIC: () => halfWhite(0.16) + initials('MIC', '#fff') + `<path d="M19 42h26" stroke="#e2343f" stroke-width="2.2" stroke-linecap="round"/>`,
  // full moon on green
  PAS: () => `<circle cx="32" cy="32" r="16" fill="#fff"/>`,
  // red rocket inside a blue ring, on white
  DAP: () => `<circle cx="32" cy="32" r="23.5" fill="none" stroke="#1c3f9e" stroke-width="4"/><g fill="#e4252b"><path d="M32 12c4 4.5 5 9.5 5 15v13H27V27c0-5.5 1-10.5 5-15z"/><path d="M26 31l-6.5 8v7l6.5-4.500zM38 31l6.5 8v7L38 41.500z"/><path d="M28.5 42h7l-1.5 6.500h-4z"/></g><circle cx="32" cy="26" r="2.4" fill="#fff"/>`,
  PKR: () => eye('#35b0e6', '#e5343a'),
  PKN: () => eye('#4a9fdc', '#e5343a'),
  AMANAH: () => chevron('#fff') + `<circle cx="32" cy="40" r="3.4" fill="#fff"/>`,
  // five-petalled hibiscus-style flower
  BERSATU: () => `<g transform="translate(32 32)" fill="#fff">${[0, 72, 144, 216, 288].map(a => `<ellipse cy="-11" rx="7" ry="10.5" transform="rotate(${a})"/>`).join('')}</g><circle cx="32" cy="32" r="4.5" fill="#d3202f"/><circle cx="32" cy="32" r="1.7" fill="#f6c91f"/>`,
  GERAKAN: () => halfWhite() + `<path d="M32 8.500l20 23.500H12z" fill="#fff"/><path d="M32 14.500l14 17.500H18z" fill="#e2343f"/><path d="M22 41h20M26 47h12" stroke="#2e7d32" stroke-width="3" stroke-linecap="round"/>`,
  // six-pointed star
  PPP: () => `<path d="${tri(22, -90)}${tri(22, 90)}" fill="#fff"/>`,
  MYPPP: () => `<path d="${tri(22, -90)}${tri(22, 90)}" fill="#fff"/><circle cx="32" cy="32" r="5" fill="#6f8fe0"/>`,
  // cogwheel and hoe
  LPM: () => `<g transform="translate(32 32)" fill="#fff">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<rect x="-3" y="-23" width="6" height="7" transform="rotate(${a})"/>`).join('')}</g><circle cx="32" cy="32" r="15" fill="none" stroke="#fff" stroke-width="5"/><path d="M26 39L37 28" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M33.5 23.500l7 7l-2 3.500l-8-8z" fill="#fff"/>`,
  PR: () => `<circle cx="32" cy="32" r="24" fill="#fff"/>` + bull('#1c1c1c'),
  PRM: () => `<circle cx="32" cy="32" r="24" fill="#fff"/>` + bull('#b3202e'),
  PSRM: () => `<circle cx="32" cy="32" r="24" fill="#fff"/>` + bull('#7a1220'),
  // lightning flash through a ring
  PAP: () => `<circle cx="32" cy="32" r="15.5" fill="none" stroke="#1c3f9e" stroke-width="5"/><path d="M37.5 8L21 34h9l-4.5 22L43 28.500h-9z" fill="#e4252b" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>`,
  S46: () => `<circle cx="32" cy="32" r="23" fill="none" stroke="#1b7a3a" stroke-width="2.5"/>` + initials('46', '#1b7a3a'),
  // raised fist
  PSM: () => `<path d="M22.5 23a3.5 3.5 0 0 1 3.5-3.500h12a3.5 3.5 0 0 1 3.5 3.500v9.500a5 5 0 0 1-4.5 5V50h-10V37.500a5 5 0 0 1-4.5-5z" fill="#fff"/><path d="M27.5 19.500v9M32 19.500v9M36.5 19.500v9M22.5 30.500h13" stroke="#e03131" stroke-width="1.5" fill="none" stroke-linecap="round"/>`,
  MUDA: () => `<circle cx="32" cy="32" r="24.5" fill="none" stroke="#fff" stroke-width="1.5"/><path d="M19 43V21l13 13l13-13v22" fill="none" stroke="#fff" stroke-width="5.5"/>`,
  // neutral key for independents
  BEBAS: () => `<circle cx="24" cy="24" r="7" fill="none" stroke="#fff" stroke-width="4.5"/><path d="M29 29l17 17M40 40l5-5M45 45l3.5-3.5" stroke="#fff" stroke-width="4.5" stroke-linecap="round" fill="none"/>`,
  // sailing boat (Alliance)
  'C:PERIKATAN': () => `<g fill="#fff"><path d="M14 43h36l-6 8.500H21z"/><path d="M33.5 12.500L46 40H33.500zM30.5 18.500L18.5 40h12z"/></g>`,
  // dacing — weighing scales
  'C:BN': () => `<g stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"><path d="M32 15v32M24 49.500h16M16 21h32"/><path d="M16 21l-6 13M16 21l6 13M48 21l-6 13M48 21l6 13" stroke-width="1.5"/></g><path d="M8.5 34a7.5 5.5 0 0 0 15 0zM40.5 34a7.5 5.5 0 0 0 15 0z" fill="#fff"/><circle cx="32" cy="14" r="2.8" fill="#fff"/>`,
  'C:PH': () => chevron('#fff', 7),
  'C:ALONE': () => `<path d="M24 32h16" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".8"/>`,
};

// Short labels for parties drawn as serif initials on a badge.
const LABEL = {
  NEG: 'NEG', MP: 'MP', UDP: 'UDP', PEKEMAS: 'PKM', HAMIM: 'HMM', BERJASA: 'BJS', PEJUANG: 'PJG',
  PUTRA: 'PUT', SDP: 'SDP', NCP: 'NCP', KITA: 'KITA', PBM: 'PBM', IPF: 'IPF', WARISAN: 'WRS',
  'C:SF': 'SF', 'C:APU': 'APU', 'C:GR': 'GR', 'C:HAK': 'HAK', 'C:BA': 'BA', 'C:PR': 'PR',
  'C:GS': 'GS', 'C:PN': 'PN', 'C:GTA': 'GTA',
};

const SHIELD = 'M7 5H57V33C57 48 46 56.5 32 61C18 56.5 7 48 7 33z';

/**
 * Party / coalition emblem as an SVG markup string.
 * @param {string} code  party short code ("UMNO") or coalition code ("C:BN")
 * @param {number} size  pixel width/height
 */
export function partyLogoSVG(code, size = 32) {
  const c = norm(code);
  const st = PARTY_STYLE[c];
  const fill = st ? (st.badge || st.color) : partyColor(c);
  const ink = st && !st.badge ? st.ink : (lum(fill) > 0.6 ? '#141414' : '#ffffff');
  const coalition = /^C:/i.test(c);
  let inner;
  if (EMBLEM[c]) inner = EMBLEM[c](st);
  else {
    const raw = c.replace(/^C:/i, '').replace(/[^A-Za-z0-9+]/g, '');
    const txt = LABEL[c] || (raw.length <= 4 ? raw : raw.slice(0, 3)).toUpperCase() || '?';
    const esc = txt.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    inner = `<circle cx="32" cy="${coalition ? 30 : 32}" r="${coalition ? 20 : 24}" fill="none" stroke="${ink}" stroke-width="1.2" opacity=".45"/>` + initials(esc, ink, coalition ? -2 : 0);
  }
  const edge = shade(fill, -0.45);
  const base = coalition
    ? `<path d="${SHIELD}" fill="${fill}"/>`
    : `<circle cx="32" cy="32" r="30" fill="${fill}"/>`;
  const rim = coalition
    ? `<path d="${SHIELD}" fill="none" stroke="${edge}" stroke-width="3.6"/><path d="${SHIELD}" fill="none" stroke="${GOLD}" stroke-width="1.8"/>`
    : `<circle cx="32" cy="32" r="30" fill="none" stroke="${edge}" stroke-width="3.6"/><circle cx="32" cy="32" r="30.4" fill="none" stroke="${GOLD}" stroke-width="1.8"/>`;
  const label = (st ? st.full : c).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${label}">${base}${inner}${rim}</svg>`;
}
