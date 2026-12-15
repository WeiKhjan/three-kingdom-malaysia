// Event scenes: a small picture that plays when a monthly event strikes, in the same box as the battle
// stage. Monsoon floods rise around kampung houses on stilts while a relief boat comes through the rain;
// a commodity boom lifts the price chart over the oil palms and rains coins; a scandal spins the front
// page in under camera flashes; a highway opening cuts the ribbon and lets the traffic through; and the
// cost of living brings the cities out with placards. Canvas 2D only, like the stage.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (t) => { t = clamp(t); return 1 - (1 - t) ** 3; };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rrect = (x, a, b, w, h, r) => (x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h));
const SKIN = ["#8d5a3b", "#a86b45", "#c48a5c", "#d9a577", "#e7bd93", "#6e4430"];
const SHIRT = ["#c94c4c", "#3f6fb5", "#e0b13a", "#3d8f6a", "#8a4fa8", "#d9d4c7", "#2b2f3a", "#d77a2e"];
// how long a scene runs, in ms at normal speed
export const SCENE_MS = 3600;

export class EventScene {
  constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext("2d"); this.raf = 0; }

  // o: { kind: flood | boom | scandal | highway | protest, color, ink (a party's), logo (image), labels: { aid, news, headline, stamp, place, placard }, seed, speed }
  play(o) {
    this.stop();
    this.o = o; this.speed = o.speed || 1; this.jump = 0; this.t0 = performance.now();
    this.R = rng(o.seed || 11);
    this.size();
    try { this.init(); } catch (e) { console.warn("event scene", e); return Promise.resolve(); }
    this.ended = new Promise((r) => (this._end = r));
    const tick = (now) => { this.raf = requestAnimationFrame(tick); this.frame(now); };
    this.raf = requestAnimationFrame(tick);
    return this.ended;
  }
  finish() { const t = this.now(); if (t < SCENE_MS) this.jump += SCENE_MS - t; }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; this._end?.(); this._end = null; }
  now() { return (performance.now() - this.t0) * this.speed + this.jump; }
  size() {
    const r = this.c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(200, Math.round(r.width) || 320); this.H = Math.max(70, Math.round(r.height) || 140);
    this.c.width = this.W * dpr; this.c.height = this.H * dpr; this.dpr = dpr; this.s = this.H / 150;
  }
  frame(now) {
    const t = this.now(), p = clamp(t / SCENE_MS), x = this.ctx;
    x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    x.clearRect(0, 0, this.W, this.H);
    try { (this[this.o.kind] || this.flood).call(this, x, t, p); } catch (e) { console.warn("event scene", e); this.stop(); return; }
    if (t >= SCENE_MS && this._end) { this._end(); this._end = null; }
  }
  // what each scene needs, laid out once
  init() {
    const { W, H, R, s } = this;
    this.drops = Array.from({ length: Math.round(W / 4) }, () => ({ x: R() * (W + 60), y: R() * H, v: lerp(0.5, 0.8, R()) * H / 300 }));
    this.clouds = Array.from({ length: 9 }, () => ({ x: R() * W, y: lerp(0.02, 0.22, R()) * H, r: lerp(28, 60, R()) * s, v: lerp(0.4, 1, R()) }));
    this.bolts = [0.22, 0.68].map((at) => { const pts = []; let bx = lerp(0.25, 0.8, R()) * W, by = 0; while (by < H * 0.5) { pts.push([bx, by]); bx += (R() - 0.5) * 18 * s; by += lerp(6, 14, R()) * s; } return { at: at * SCENE_MS, pts }; });
    this.houses = [[0.16, 0.95, "#8a5a35", "#5b4a44"], [0.44, 1.1, "#7a4e2e", "#7d8790"], [0.8, 0.9, "#94663f", "#6a3b2e"]].map(([f, k, w, r]) => ({ x: f * W, k, w, r }));
    const np = Math.max(5, Math.round(W / 60));
    this.palms = Array.from({ length: np }, (_, i) => ({ x: (i + 0.3 + R() * 0.4) / np * W * 0.6, k: lerp(0.7, 1.05, R()), ph: R() * TAU }));
    this.chart = Array.from({ length: 13 }, (_, i) => clamp(0.12 + (i / 12) * 0.78 + (R() - 0.5) * 0.14, 0.05, 0.95));
    this.coins = Array.from({ length: 16 }, () => ({ x: lerp(0.05, 0.95, R()) * W, at: lerp(0.35, 0.85, R()) * SCENE_MS, ph: R() * TAU, r: lerp(5, 8, R()) * s }));
    this.flashes = Array.from({ length: 12 }, () => ({ at: lerp(0.05, 0.95, R()) * SCENE_MS, x: lerp(0.08, 0.92, R()) * W, y: lerp(0.72, 0.9, R()) * H }));
    this.conf = Array.from({ length: 50 }, () => ({ vx: (R() - 0.5) * 220 * s, vy: -lerp(60, 200, R()) * s, c: [this.o.color, "#ffd76a", "#ffffff"][(R() * 3) | 0], r: R() * TAU, w: lerp(2, 4, R()) * s }));
    this.cars = Array.from({ length: 7 }, (_, i) => ({ at: (0.52 + i * 0.065) * SCENE_MS, lane: i % 2 ? 1 : -1, c: SHIRT[(R() * SHIRT.length) | 0] }));
    this.towers = []; for (let bx = -10; bx < W + 20;) { const w = lerp(22, 46, R()) * s; this.towers.push({ x: bx, w, h: lerp(0.18, 0.55, R()) * H, lit: R() }); bx += w + lerp(2, 8, R()) * s; }
    this.tags = Array.from({ length: 8 }, () => ({ x: lerp(0.06, 0.94, R()) * W, at: lerp(0, 0.75, R()) * SCENE_MS, r: (R() - 0.5) * 0.6 }));
    this.crowd = Array.from({ length: Math.round(W / 16) }, () => ({ x: R() * (W + 60) - 30, d: R(), skin: SKIN[(R() * SKIN.length) | 0], shirt: SHIRT[(R() * SHIRT.length) | 0], head: R() < 0.35 ? "tudung" : R() < 0.4 ? "songkok" : "hair", sign: R() < 0.5, ph: R() * 0.8 })).sort((a, b) => a.d - b.d);
  }

  // ---- shared pieces
  sky(x, top, bottom, h = this.H) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom); x.fillStyle = g; x.fillRect(0, 0, this.W, h); }
  hills(x, y, amp, color, seed) {
    x.fillStyle = color; x.beginPath(); x.moveTo(0, this.H);
    for (let px = 0; px <= this.W + 10; px += 10) x.lineTo(px, y - amp * (0.5 + 0.5 * Math.sin(px * 0.012 + seed) * Math.cos(px * 0.005 + seed * 2)));
    x.lineTo(this.W, this.H); x.fill();
  }
  // a person, standing at base; raise lifts an arm (with a placard when sign is given)
  person(x, cx, base, k, f, raise = 0, sign = null) {
    const s = this.s * k;
    x.strokeStyle = "#1c1f26"; x.lineWidth = 2.4 * s; x.lineCap = "round";
    x.beginPath(); x.moveTo(cx - 2 * s, base - 13 * s); x.lineTo(cx - 2.5 * s, base); x.moveTo(cx + 2 * s, base - 13 * s); x.lineTo(cx + 2.5 * s, base); x.stroke();
    x.fillStyle = f.shirt; x.beginPath(); rrect(x, cx - 5 * s, base - 28 * s, 10 * s, 16 * s, 3 * s); x.fill();
    if (raise || sign) {
      const hx = cx + 4 * s, hy = base - 40 * s - raise * s;
      x.strokeStyle = f.skin; x.lineWidth = 2.2 * s; x.beginPath(); x.moveTo(cx + 4 * s, base - 26 * s); x.lineTo(hx, hy); x.stroke();
      if (sign) {
        x.strokeStyle = "#6b5a44"; x.lineWidth = 1.2 * s; x.beginPath(); x.moveTo(hx, hy + 2 * s); x.lineTo(hx, hy - 8 * s); x.stroke();
        x.fillStyle = "#f4efe2"; x.fillRect(hx - 10 * s, hy - 19 * s, 20 * s, 12 * s);
        x.fillStyle = "#c62f2f"; x.font = `700 ${Math.max(5, 4.2 * s)}px system-ui,sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
        x.fillText(sign, hx, hy - 13 * s, 18 * s);
      }
    }
    x.fillStyle = f.skin; x.beginPath(); x.arc(cx, base - 32.5 * s, 4.6 * s, 0, TAU); x.fill();
    if (f.head === "tudung") { x.fillStyle = f.shirt === "#d9d4c7" ? "#4a6fa5" : "#efe6d6"; x.beginPath(); x.arc(cx, base - 33 * s, 5.6 * s, Math.PI * 0.95, Math.PI * 2.05); x.lineTo(cx + 6 * s, base - 26 * s); x.lineTo(cx - 6 * s, base - 26 * s); x.fill(); }
    else if (f.head === "songkok") { x.fillStyle = "#111"; x.fillRect(cx - 4.6 * s, base - 40.5 * s, 9.2 * s, 4.4 * s); }
    else { x.fillStyle = "#1a1410"; x.beginPath(); x.arc(cx, base - 34 * s, 4.8 * s, Math.PI, TAU); x.fill(); }
  }
  label(x, text, cx, cy, size, color, weight = 700, max = 1e4) {
    x.fillStyle = color; x.font = `${weight} ${size}px Georgia,"Times New Roman",serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, cx, cy, max);
  }

  // ---- monsoon floods
  flood(x, t, p) {
    const { W, H, s } = this, ground = H * 0.84, water = lerp(ground + 6 * s, H * 0.6, ease(p / 0.75));
    this.sky(x, "#151c27", "#3d4b5b");
    for (const c of this.clouds) {
      const cx = ((c.x + t * 0.006 * c.v * s) % (W + 160)) - 80;
      x.fillStyle = "rgba(22,28,38,.92)"; x.beginPath(); x.ellipse(cx, c.y, c.r * 1.6, c.r * 0.55, 0, 0, TAU); x.fill();
    }
    for (const b of this.bolts) {
      const dt = t - b.at;
      if (dt < 0 || dt > 260) continue;
      x.fillStyle = `rgba(210,225,255,${0.45 * (1 - dt / 260)})`; x.fillRect(0, 0, W, H);
      x.strokeStyle = `rgba(255,255,255,${1 - dt / 260})`; x.lineWidth = 2 * s; x.beginPath(); b.pts.forEach(([px, py], i) => (i ? x.lineTo(px, py) : x.moveTo(px, py))); x.stroke();
    }
    this.hills(x, H * 0.56, H * 0.12, "#17261f", 1.3);
    // coconut palms bending in the wind
    for (const pl of this.palms.slice(0, 4)) {
      const bx = pl.x * 1.6, top = ground - 70 * s * pl.k, sway = Math.sin(t * 0.0025 + pl.ph) * 5 * s;
      x.strokeStyle = "#3b2f25"; x.lineWidth = 3 * s; x.beginPath(); x.moveTo(bx, ground); x.quadraticCurveTo(bx + 6 * s, (ground + top) / 2, bx + sway, top); x.stroke();
      x.strokeStyle = "#1f3b26"; x.lineWidth = 2.4 * s;
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; x.beginPath(); x.moveTo(bx + sway, top); x.quadraticCurveTo(bx + sway + Math.cos(a) * 14 * s, top - 8 * s, bx + sway + Math.cos(a) * 22 * s + sway, top + 8 * s + Math.abs(Math.sin(a)) * 4 * s); x.stroke(); }
    }
    for (const h of this.houses) this.house(x, h.x, ground, h.k * s, h.w, h.r);
    // the water: muddy, rising, with a moving surface
    x.fillStyle = "rgba(108,86,58,.9)"; x.beginPath(); x.moveTo(0, H);
    for (let px = 0; px <= W + 8; px += 8) x.lineTo(px, water + Math.sin(px * 0.05 + t * 0.004) * 1.8 * s);
    x.lineTo(W, H); x.fill();
    x.strokeStyle = "rgba(214,190,150,.35)"; x.lineWidth = 1;
    for (let i = 0; i < 14; i++) { const px = ((i * 97 + t * 0.02) % (W + 40)) - 20, py = water + (4 + (i % 4) * 7) * s; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 14 * s, py); x.stroke(); }
    // the relief boat
    if (p > 0.38) {
      const bx = lerp(-50 * s, W * 0.6, ease((p - 0.38) / 0.5)), by = water + Math.sin(t * 0.005) * 1.5 * s;
      x.fillStyle = "#e7dcc0"; x.fillRect(bx - 4 * s, by - 13 * s, 11 * s, 7 * s);
      x.fillStyle = "#c33"; x.fillRect(bx + 0.5 * s, by - 12 * s, 2 * s, 5 * s); x.fillRect(bx - 1 * s, by - 10.5 * s, 5 * s, 2 * s);
      for (const [dx, sk] of [[-18, "#a86b45"], [16, "#7a4a30"]]) {
        x.fillStyle = "#ff8a1e"; x.fillRect(bx + (dx - 4) * s, by - 16 * s, 8 * s, 10 * s);
        x.fillStyle = sk; x.beginPath(); x.arc(bx + dx * s, by - 19 * s, 3.6 * s, 0, TAU); x.fill();
      }
      x.fillStyle = "#b5552e"; x.beginPath(); x.moveTo(bx - 32 * s, by - 7 * s); x.lineTo(bx + 32 * s, by - 7 * s); x.quadraticCurveTo(bx + 24 * s, by + 5 * s, bx, by + 5 * s); x.quadraticCurveTo(bx - 24 * s, by + 5 * s, bx - 32 * s, by - 7 * s); x.fill();
      if (this.o.labels?.aid) this.label(x, this.o.labels.aid, bx + 1.5 * s, by - 26 * s, 7 * s, "#ffe9a8");
    }
    // rain, and its rings on the water
    x.strokeStyle = "rgba(190,210,235,.5)"; x.lineWidth = 1;
    x.beginPath();
    for (const d of this.drops) { const py = ((d.y + t * d.v) % (H + 20)) - 10, px = d.x - py * 0.25; x.moveTo(px, py); x.lineTo(px - 2.5 * s, py + 9 * s); }
    x.stroke();
    x.strokeStyle = "rgba(220,230,240,.4)";
    for (let i = 0; i < 8; i++) { const ph = ((t * 0.0016 + i * 0.37) % 1), px = ((i * 131) % W) + 10, py = water + (3 + (i % 3) * 8) * s; x.beginPath(); x.ellipse(px, py, ph * 7 * s, ph * 2 * s, 0, 0, TAU); x.stroke(); }
  }
  // a kampung house on stilts
  house(x, cx, ground, s, wall, roof) {
    const w = 58 * s, h = 28 * s, stilt = 18 * s, top = ground - stilt - h;
    x.fillStyle = "#3a2a1e"; for (const f of [-0.45, -0.15, 0.15, 0.45]) x.fillRect(cx + f * w - 1.5 * s, top + h, 3 * s, stilt);
    x.fillStyle = wall; x.fillRect(cx - w / 2, top, w, h);
    x.strokeStyle = "rgba(0,0,0,.25)"; x.lineWidth = 1; for (let k = 1; k < 5; k++) { x.beginPath(); x.moveTo(cx - w / 2, top + (h * k) / 5); x.lineTo(cx + w / 2, top + (h * k) / 5); x.stroke(); }
    x.fillStyle = "rgba(255,206,120,.85)"; x.fillRect(cx - w * 0.3, top + h * 0.3, w * 0.16, h * 0.34); x.fillRect(cx + w * 0.12, top + h * 0.3, w * 0.16, h * 0.34);
    x.fillStyle = roof; x.beginPath(); x.moveTo(cx - w / 2 - 7 * s, top + 2 * s); x.lineTo(cx - w * 0.22, top - 20 * s); x.lineTo(cx + w * 0.22, top - 20 * s); x.lineTo(cx + w / 2 + 7 * s, top + 2 * s); x.fill();
    x.strokeStyle = "#3a2a1e"; x.lineWidth = 1.6 * s; x.beginPath(); x.moveTo(cx + w / 2, top + h); x.lineTo(cx + w / 2 + 12 * s, ground); x.stroke();
  }

  // ---- a commodity boom
  boom(x, t, p) {
    const { W, H, s } = this, ground = H * 0.9;
    this.sky(x, "#1f2a44", "#e09246");
    const sy = lerp(H * 0.78, H * 0.3, ease(p)), sx = W * 0.32;
    const glow = x.createRadialGradient(sx, sy, 0, sx, sy, H * 0.5); glow.addColorStop(0, "rgba(255,220,140,.55)"); glow.addColorStop(1, "rgba(255,220,140,0)");
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    x.fillStyle = "#ffd98a"; x.beginPath(); x.arc(sx, sy, H * 0.1, 0, TAU); x.fill();
    this.hills(x, H * 0.7, H * 0.06, "#2d3b23", 2.1);
    x.fillStyle = "#23331d"; x.fillRect(0, H * 0.74, W, H);
    // rows of oil palms
    for (const pl of this.palms) {
      const bx = pl.x, base = H * 0.86 + pl.k * 4 * s, top = base - 46 * s * pl.k, sway = Math.sin(t * 0.0015 + pl.ph) * 2 * s;
      x.fillStyle = "#4b3a26"; x.fillRect(bx - 3 * s * pl.k, top, 6 * s * pl.k, base - top);
      x.strokeStyle = "#1e4a24"; x.lineWidth = 2.6 * s * pl.k;
      for (let i = 0; i < 9; i++) { const a = Math.PI * (0.05 + (i / 8) * 0.9), len = 26 * s * pl.k; x.beginPath(); x.moveTo(bx, top); x.quadraticCurveTo(bx - Math.cos(a) * len * 0.6 + sway, top - Math.sin(a) * len * 0.7, bx - Math.cos(a) * len + sway, top - Math.sin(a) * len * 0.25 + 10 * s * pl.k); x.stroke(); }
      x.fillStyle = "#c2441f"; x.beginPath(); x.arc(bx - 3 * s * pl.k, top + 5 * s * pl.k, 3.2 * s * pl.k, 0, TAU); x.arc(bx + 3 * s * pl.k, top + 6 * s * pl.k, 3 * s * pl.k, 0, TAU); x.fill();
    }
    // the price chart
    const cx0 = W * 0.6, cy0 = H * 0.08, cw = W * 0.36, ch = H * 0.56, q = clamp((p - 0.08) / 0.6);
    x.fillStyle = "rgba(8,14,26,.78)"; x.fillRect(cx0, cy0, cw, ch);
    x.strokeStyle = "rgba(236,208,142,.6)"; x.lineWidth = 1; x.strokeRect(cx0 + 0.5, cy0 + 0.5, cw - 1, ch - 1);
    x.strokeStyle = "rgba(255,255,255,.08)"; for (let k = 1; k < 4; k++) { x.beginPath(); x.moveTo(cx0, cy0 + (ch * k) / 4); x.lineTo(cx0 + cw, cy0 + (ch * k) / 4); x.stroke(); }
    const pt = (i) => [cx0 + 8 * s + (i / 12) * (cw - 16 * s), cy0 + ch - 8 * s - this.chart[i] * (ch - 24 * s)];
    const n = q * 12, last = Math.floor(n);
    x.strokeStyle = "#5fe08a"; x.lineWidth = 2.2 * s; x.lineJoin = "round"; x.beginPath();
    for (let i = 0; i <= last; i++) { const [px, py] = pt(i); i ? x.lineTo(px, py) : x.moveTo(px, py); }
    let ex, ey;
    if (last < 12) { const [ax, ay] = pt(last), [bx, by] = pt(last + 1), f = n - last; ex = lerp(ax, bx, f); ey = lerp(ay, by, f); x.lineTo(ex, ey); } else [ex, ey] = pt(12);
    x.stroke();
    x.fillStyle = "#b9ffcf"; x.beginPath(); x.arc(ex, ey, 3 * s, 0, TAU); x.fill();
    this.label(x, `▲ +${Math.round(q * 18)}%`, cx0 + cw - 30 * s, cy0 + 12 * s, 11 * s, "#5fe08a");
    this.label(x, "RM", cx0 + 16 * s, cy0 + 12 * s, 9 * s, "rgba(236,208,142,.8)");
    // a windfall of coins
    const g = 900 * s;
    for (const c of this.coins) {
      const dt = (t - c.at) / 1000;
      if (dt < 0) continue;
      const y0 = -12 * s, fall = Math.sqrt((2 * (ground - y0)) / g);
      let y;
      if (dt < fall) y = y0 + 0.5 * g * dt * dt;
      else { const v = g * fall * 0.32, d = dt - fall, up = v * d - 0.5 * g * d * d; y = ground - Math.max(0, up); }
      const sx2 = Math.abs(Math.cos(t * 0.012 + c.ph));
      x.fillStyle = "#b8862b"; x.beginPath(); x.ellipse(c.x, y + 1.2 * s, Math.max(0.6, c.r * sx2), c.r, 0, 0, TAU); x.fill();
      x.fillStyle = "#ffd45e"; x.beginPath(); x.ellipse(c.x, y, Math.max(0.6, c.r * sx2), c.r, 0, 0, TAU); x.fill();
      if (sx2 > 0.6) this.label(x, "RM", c.x, y + 0.5 * s, c.r * 0.8, "#9a6c18");
    }
  }

  // ---- a scandal
  scandal(x, t, p) {
    const { W, H, s, o } = this;
    const bg = x.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6); bg.addColorStop(0, "#3a1a24"); bg.addColorStop(1, "#0b0911");
    x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // the front page spins in
    const q = ease(clamp(p / 0.34)), pw = Math.min(W * 0.6, H * 1.55), ph = H * 0.78;
    x.save(); x.translate(W / 2, H * 0.47); x.rotate(lerp(TAU * 3, -0.05, q)); x.scale(lerp(0.05, 1, q), lerp(0.05, 1, q));
    x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(-pw / 2 + 4 * s, -ph / 2 + 5 * s, pw, ph);
    x.fillStyle = "#f1ead8"; x.fillRect(-pw / 2, -ph / 2, pw, ph);
    this.label(x, o.labels?.news || "NEWS", 0, -ph / 2 + 11 * s, 12 * s, "#111", 900, pw * 0.8);
    x.fillStyle = "#111"; x.fillRect(-pw / 2 + 6 * s, -ph / 2 + 19 * s, pw - 12 * s, 1.4 * s);
    x.fillStyle = o.color || "#888"; x.fillRect(-pw / 2 + 6 * s, -ph / 2 + 24 * s, pw - 12 * s, 5 * s);
    const lg = 34 * s;
    if (o.logo?.complete) x.drawImage(o.logo, -pw / 2 + 8 * s, -ph / 2 + 34 * s, lg, lg);
    x.textAlign = "left"; x.fillStyle = "#111"; x.font = `900 ${17 * s}px Georgia,serif`; x.textBaseline = "middle";
    x.fillText(o.labels?.headline || "SCANDAL", -pw / 2 + 14 * s + lg, -ph / 2 + 45 * s, pw - lg - 26 * s);
    x.fillStyle = "#8b8578";
    for (let k = 0; k < 6; k++) { const yy = -ph / 2 + 74 * s + k * 7 * s; if (yy > ph / 2 - 6 * s) break; x.fillRect(-pw / 2 + 8 * s, yy, (k % 3 === 2 ? 0.5 : 0.92) * (pw / 2 - 12 * s), 2.6 * s); x.fillRect(4 * s, yy, (k % 2 ? 0.7 : 0.95) * (pw / 2 - 12 * s), 2.6 * s); }
    x.restore();
    // the stamp comes down
    if (p > 0.52) {
      const k = ease(clamp((p - 0.52) / 0.1));
      x.save(); x.translate(W / 2 + pw * 0.22, H * 0.62); x.rotate(-0.22); x.scale(lerp(2.4, 1, k), lerp(2.4, 1, k)); x.globalAlpha = k;
      x.strokeStyle = "#d12a2a"; x.lineWidth = 3 * s; x.strokeRect(-44 * s, -13 * s, 88 * s, 26 * s);
      this.label(x, o.labels?.stamp || "LEAKED", 0, 1 * s, 15 * s, "#d12a2a", 900, 80 * s);
      x.restore();
    }
    // the press pack at the bottom, and their flashes
    for (let i = 0; i < 7; i++) {
      const px = ((i + 0.5) / 7) * W, py = H + 6 * s;
      x.fillStyle = "#07060a"; x.beginPath(); x.arc(px, py - 22 * s, 9 * s, 0, TAU); x.fill(); x.fillRect(px - 14 * s, py - 14 * s, 28 * s, 20 * s);
      x.fillRect(px - 6 * s + (i % 2 ? 8 : -8) * s, py - 34 * s, 12 * s, 8 * s);
    }
    for (const f of this.flashes) {
      const dt = t % (SCENE_MS * 0.9) - f.at * 0.9;
      if (dt < 0 || dt > 140) continue;
      const a = 1 - dt / 140, g = x.createRadialGradient(f.x, f.y, 0, f.x, f.y, 60 * s);
      g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g; x.fillRect(f.x - 60 * s, f.y - 60 * s, 120 * s, 120 * s);
      x.fillStyle = `rgba(255,255,255,${0.12 * a})`; x.fillRect(0, 0, W, H);
    }
  }

  // ---- a highway opens
  highway(x, t, p) {
    const { W, H, s, o } = this, hz = H * 0.4, cut = 0.34;
    this.sky(x, "#4e86c4", "#cfe2ee", hz + 4);
    x.fillStyle = "#fff6d8"; x.beginPath(); x.arc(W * 0.82, H * 0.14, H * 0.07, 0, TAU); x.fill();
    this.hills(x, hz, H * 0.08, "#4f7a4a", 0.7); x.fillStyle = "#4a7a3f"; x.fillRect(0, hz, W, H);
    // the road, in perspective
    x.fillStyle = "#3b3e45"; x.beginPath(); x.moveTo(W * 0.5 - 5 * s, hz); x.lineTo(W * 0.5 + 5 * s, hz); x.lineTo(W * 0.94, H); x.lineTo(W * 0.06, H); x.fill();
    x.strokeStyle = "#e9e9e9"; x.lineWidth = 1.5 * s; x.beginPath(); x.moveTo(W * 0.5 - 4 * s, hz); x.lineTo(W * 0.09, H); x.moveTo(W * 0.5 + 4 * s, hz); x.lineTo(W * 0.91, H); x.stroke();
    const run = p > cut ? t * 0.0011 : 0;
    x.fillStyle = "#ffd24a";
    for (let k = 0; k < 8; k++) { const u = ((k / 8 + run) % 1), u2 = Math.min(1, u + 0.05), y1 = hz + (H - hz) * u * u, y2 = hz + (H - hz) * u2 * u2, w = (0.6 + u * 3) * s; x.fillRect(W / 2 - w / 2, y1, w, Math.max(1, y2 - y1)); }
    // the sign by the road
    const gx = W * 0.1, gy = H * 0.12, gw = W * 0.2, gh = H * 0.2;
    x.fillStyle = "#555"; x.fillRect(gx + gw * 0.2, gy + gh, 2 * s, hz - gy); x.fillRect(gx + gw * 0.8, gy + gh, 2 * s, hz - gy);
    x.fillStyle = "#1d6b3a"; x.fillRect(gx, gy, gw, gh); x.strokeStyle = "#fff"; x.lineWidth = 1.2 * s; x.strokeRect(gx + 2 * s, gy + 2 * s, gw - 4 * s, gh - 4 * s);
    this.label(x, `↑ ${o.labels?.place || ""}`, gx + gw / 2, gy + gh / 2, 9 * s, "#fff", 700, gw - 8 * s);
    // traffic, once the road is open
    for (const c of this.cars) {
      const u = clamp((t - c.at) / 1500);
      if (u <= 0 || u >= 1) continue;
      const y = hz + (H - hz) * u * u, k = 0.15 + u * 1.2, cx = W / 2 + c.lane * (W * 0.18) * u * u;
      x.fillStyle = c.c; x.beginPath(); rrect(x, cx - 14 * s * k, y - 10 * s * k, 28 * s * k, 12 * s * k, 3 * s * k); x.fill();
      x.fillStyle = "#cfe6f5"; x.fillRect(cx - 9 * s * k, y - 15 * s * k, 18 * s * k, 6 * s * k);
      x.fillStyle = "#fff6b0"; x.fillRect(cx - 12 * s * k, y - 5 * s * k, 4 * s * k, 2.5 * s * k); x.fillRect(cx + 8 * s * k, y - 5 * s * k, 4 * s * k, 2.5 * s * k);
    }
    // the ribbon, its stands, and the people cutting it
    const ry = H * 0.7, rl = W * 0.2, rr = W * 0.8, mid = W / 2;
    x.fillStyle = "#c9b27a"; x.fillRect(rl - 2 * s, ry - 4 * s, 4 * s, H - ry); x.fillRect(rr - 2 * s, ry - 4 * s, 4 * s, H - ry);
    x.strokeStyle = o.color || "#c33"; x.lineWidth = 4 * s; x.lineCap = "round";
    if (p < cut) {
      x.beginPath(); x.moveTo(rl, ry); x.quadraticCurveTo(mid, ry + 6 * s, rr, ry); x.stroke();
      x.fillStyle = o.color || "#c33"; x.beginPath(); x.ellipse(mid - 7 * s, ry + 3 * s, 7 * s, 4 * s, -0.4, 0, TAU); x.ellipse(mid + 7 * s, ry + 3 * s, 7 * s, 4 * s, 0.4, 0, TAU); x.fill();
    } else {
      const a = ease((p - cut) / 0.3) * 1.35, len = (mid - rl) * 0.96;
      for (const [ax, dir] of [[rl, 1], [rr, -1]]) { x.beginPath(); x.moveTo(ax, ry); x.quadraticCurveTo(ax + dir * Math.cos(a) * len * 0.5, ry + Math.sin(a) * len * 0.5 + 6 * s, ax + dir * Math.cos(a) * len, ry + Math.sin(a) * len); x.stroke(); }
    }
    const vip = [{ dx: -26, shirt: "#e8e1cf", head: "songkok" }, { dx: 0, shirt: "#1f2d4a", head: "songkok" }, { dx: 26, shirt: "#e8e1cf", head: "tudung" }];
    for (const v of vip) this.person(x, mid + v.dx * s, H * 0.98, 1.05, { ...v, skin: "#b07a52" }, p > cut ? 6 + Math.sin(t * 0.01 + v.dx) * 3 : v.dx === 0 ? 2 : 0);
    // the scissors close, then the confetti flies
    if (p < cut + 0.04) {
      const k = clamp((p - 0.12) / (cut - 0.12)), ang = lerp(0.5, 0.02, k), sx = mid + 4 * s, sy = ry - 1 * s;
      x.strokeStyle = "#e0c25a"; x.lineWidth = 2.2 * s;
      for (const d of [-1, 1]) { x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + 16 * s * Math.cos(ang * d - 0.2), sy + 16 * s * Math.sin(ang * d - 0.2) - 2 * s); x.stroke(); x.beginPath(); x.arc(sx - 5 * s * Math.cos(ang * d), sy + 4 * s * d, 3 * s, 0, TAU); x.stroke(); }
    } else {
      const dt = (t - (cut + 0.04) * SCENE_MS) / 1000;
      for (const c of this.conf) {
        const px = mid + c.vx * dt, py = ry + c.vy * dt + 0.5 * 240 * s * dt * dt;
        if (py > H) continue;
        x.save(); x.translate(px, py); x.rotate(c.r + dt * 8); x.fillStyle = c.c; x.fillRect(-c.w / 2, -c.w / 4, c.w, c.w / 2); x.restore();
      }
    }
  }

  // ---- cost of living protests
  protest(x, t, p) {
    const { W, H, s, o } = this, street = H * 0.96;
    this.sky(x, "#0b1122", "#2b2342");
    for (const b of this.towers) {
      const top = H * 0.78 - b.h;
      x.fillStyle = "#151b30"; x.fillRect(b.x, top, b.w, H);
      for (let wy = top + 5 * this.s; wy < H * 0.76; wy += 7 * this.s) for (let wx = b.x + 4 * this.s; wx < b.x + b.w - 5 * this.s; wx += 7 * this.s) {
        if (((wx * 7 + wy * 13 + b.lit * 100) | 0) % 5 < 2) { x.fillStyle = "rgba(255,214,140,.7)"; x.fillRect(wx, wy, 3 * this.s, 3.5 * this.s); }
      }
    }
    x.fillStyle = "#1d1d26"; x.fillRect(0, H * 0.76, W, H);
    // price tags float up out of the crowd
    for (const g of this.tags) {
      const u = ((t - g.at) / 2600) % 1.6;
      if (u < 0 || u > 1) continue;
      const y = lerp(H * 0.7, -20 * s, u), xx = g.x + Math.sin(u * 6 + g.r * 9) * 6 * s;
      x.save(); x.translate(xx, y); x.rotate(g.r); x.globalAlpha = Math.min(1, (1 - u) * 2.5);
      x.fillStyle = "#ffe38a"; x.beginPath(); x.moveTo(-14 * s, -7 * s); x.lineTo(10 * s, -7 * s); x.lineTo(16 * s, 0); x.lineTo(10 * s, 7 * s); x.lineTo(-14 * s, 7 * s); x.fill();
      x.fillStyle = "#1d1d26"; x.beginPath(); x.arc(10 * s, 0, 1.6 * s, 0, TAU); x.fill();
      this.label(x, "RM ↑", -2 * s, 0.5 * s, 7.5 * s, "#c62f2f", 900);
      x.restore();
    }
    // the crowd marches and chants, placards up on the beat
    const beat = Math.abs(Math.sin(t * 0.0075));
    for (const f of this.crowd) {
      const cx = ((f.x + t * 0.012 * s * (0.8 + f.d * 0.4)) % (W + 60)) - 30, base = lerp(H * 0.84, street, f.d), k = lerp(0.85, 1.25, f.d);
      const lift = f.sign ? 2 + beat * 6 : Math.abs(Math.sin(t * 0.0075 + f.ph)) * 8;
      this.person(x, cx, base, k, f, f.sign || p > 0.15 ? lift : 0, f.sign ? (o.labels?.placard || "RM ↓") : null);
    }
  }
}
