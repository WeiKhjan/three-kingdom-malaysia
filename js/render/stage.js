// The battle stage: a small scene played for every fight the player is in.
// Two crowds of party workers with flags, placards and loudspeakers meet in front of the
// defender's bilik gerakan, on a backdrop that matches the seat: city, suburb or kampung.
// Canvas 2D only, so it loads with the page and works offline.
const TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (t) => { t = clamp(t); return 1 - (1 - t) ** 3; };
const lerp = (a, b, t) => a + (b - a) * t;
function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const SKIN = ["#8d5a3b", "#a86b45", "#c48a5c", "#d9a577", "#e7bd93", "#6e4430"];
const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
// base timings in ms at normal speed
const TM = 1000, TC = 1500, TR = 1100;

export class Stage {
  constructor(canvas) { this.c = canvas; this.ctx = canvas.getContext("2d"); this.raf = 0; this.parts = []; }

  // o: { colorA, inkA, colorB, inkB, logoA, logoB (images), typesA, typesD (emoji), aidA, aidD ([{color, ink}]), win, flipped, ratio, cls, seed, speed }
  play(o) {
    this.stop();
    this.o = o; this.speed = o.speed || 1; this.jump = 0; this.t0 = performance.now(); this.last = 0;
    this.done = false; this.parts = []; this.flash = 0;
    const R = this.R = rng(o.seed || 7);
    this.size();
    const W = this.W, H = this.H;
    this.ground = H * 0.56;
    const sc = H / 150;
    this.figs = [];
    const add = (side, n, color, ink, x0a, x0b, xta, xtb, delay, aid) => {
      for (let i = 0; i < n; i++) {
        const depth = R(), f = i / Math.max(1, n - 1);
        this.figs.push({
          side, aid, color, ink, depth, skin: SKIN[(R() * SKIN.length) | 0],
          sc: sc * lerp(0.78, 1.08, depth) * (aid ? 0.94 : 1),
          x0: W * lerp(x0a, x0b, (f + R() * 0.3) % 1), xt: W * lerp(xta, xtb, (f + R() * 0.25) % 1),
          y: lerp(this.ground + H * 0.06, H * 0.97, depth),
          prop: R() < 0.45 ? "flag" : R() < 0.5 ? "placard" : R() < 0.5 ? "horn" : "none",
          head: R() < 0.32 ? "tudung" : R() < 0.45 ? "songkok" : R() < 0.5 ? "cap" : "hair",
          ph: R() * TAU, delay: delay + R() * 0.25, drop: null, gone: 0,
        });
      }
    };
    const nA = Math.round(clamp(5 + (o.typesA?.length || 1) * 2, 6, 14)), nD = Math.round(clamp(4 + (o.typesD?.length || 0) * 2, 5, 12));
    add("A", nA, o.colorA, o.inkA, -0.42, -0.06, 0.1, 0.42, 0, false);
    add("D", nD, o.colorB, o.inkB, 0.56, 0.8, 0.56, 0.8, 0, false);
    (o.aidA || []).slice(0, 3).forEach((a, i) => add("A", 3, a.color, a.ink, -0.6 - i * 0.12, -0.45, 0.03 + i * 0.03, 0.14, 0.25, true));
    (o.aidD || []).slice(0, 3).forEach((a, i) => add("D", 3, a.color, a.ink, 1.12 + i * 0.1, 1.3, 0.78, 0.9, 0.2, true));
    // the losing side thins out during the clash
    const lose = o.win ? "D" : "A";
    for (const f of this.figs) f.drop = R() < (f.side === lose ? 0.32 : 0.1) ? lerp(0.3, 0.92, R()) : null;
    this.figs.sort((a, b) => a.y - b.y);
    this.share = o.win ? Math.max(o.ratio ?? 0.5, 0.6) + R() * 0.08 : Math.min(o.ratio ?? 0.5, 0.4) - R() * 0.08;
    this.back = this.backdrop();
    this.decided = new Promise((r) => (this._dec = r));
    const tick = (now) => { this.raf = requestAnimationFrame(tick); this.frame(now); };
    this.raf = requestAnimationFrame(tick);
    return this.decided;
  }
  // jump to the moment the fight is decided
  finish() { const t = (performance.now() - this.t0) * this.speed + this.jump; if (t < TM + TC) this.jump += TM + TC - t; }
  stop() { if (this.raf) cancelAnimationFrame(this.raf); this.raf = 0; this._dec?.(); this._dec = null; }

  size() {
    const r = this.c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    this.W = Math.max(200, Math.round(r.width) || 320); this.H = Math.max(70, Math.round(r.height) || 140);
    this.c.width = this.W * dpr; this.c.height = this.H * dpr; this.dpr = dpr;
  }

  // sky, skyline and ground: drawn once per fight
  backdrop() {
    const { W, H, R, o } = this, g = this.ground, cv = document.createElement("canvas");
    cv.width = this.c.width; cv.height = this.c.height;
    const x = cv.getContext("2d"); x.scale(this.dpr, this.dpr);
    const sky = x.createLinearGradient(0, 0, 0, g);
    sky.addColorStop(0, "#0b1428"); sky.addColorStop(0.7, "#22264a"); sky.addColorStop(1, "#5a3c4e");
    x.fillStyle = sky; x.fillRect(0, 0, W, g + 2);
    for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,240,${0.25 + R() * 0.6})`; x.fillRect(R() * W, R() * g * 0.6, 1, 1); }
    // moon
    x.fillStyle = "rgba(255,244,214,.9)"; x.beginPath(); x.arc(W * 0.14, H * 0.16, H * 0.05, 0, TAU); x.fill();
    x.fillStyle = "#121a33"; x.beginPath(); x.arc(W * 0.14 + H * 0.02, H * 0.15, H * 0.045, 0, TAU); x.fill();
    const cls = o.cls || "semi";
    if (cls === "urban") {
      let px = -10;
      while (px < W) {
        const w = 18 + R() * 34, h = H * (0.18 + R() * 0.3);
        x.fillStyle = R() < 0.5 ? "#18203d" : "#1d2647"; x.fillRect(px, g - h, w, h + 2);
        for (let wy = g - h + 5; wy < g - 4; wy += 6) for (let wx = px + 3; wx < px + w - 3; wx += 5) if (R() < 0.35) { x.fillStyle = R() < 0.8 ? "rgba(255,214,120,.75)" : "rgba(170,220,255,.7)"; x.fillRect(wx, wy, 2, 3); }
        px += w + 2;
      }
      // a slim tower on the skyline
      x.fillStyle = "#1a2242"; x.fillRect(W * 0.66, g - H * 0.5, 3, H * 0.5); x.beginPath(); x.ellipse(W * 0.66 + 1.5, g - H * 0.42, 6, 4, 0, 0, TAU); x.fill();
      x.fillStyle = "rgba(255,80,80,.9)"; x.fillRect(W * 0.66, g - H * 0.52, 3, 3);
    } else if (cls === "semi") {
      x.fillStyle = "#1a2240"; x.fillRect(0, g - H * 0.12, W, H * 0.12 + 2);
      let px = 0;
      while (px < W) {   // shophouses with five-foot-way arches
        const w = 26 + R() * 10, h = H * (0.16 + R() * 0.06);
        x.fillStyle = ["#2a2f52", "#2f2a4a", "#26304f"][(R() * 3) | 0]; x.fillRect(px, g - h, w - 1, h + 2);
        x.fillStyle = "rgba(255,206,120,.55)"; x.fillRect(px + 4, g - h + 4, 5, 4); x.fillRect(px + w - 10, g - h + 4, 5, 4);
        x.fillStyle = "rgba(10,12,24,.8)"; for (let a = 0; a < 2; a++) { x.beginPath(); x.arc(px + 7 + a * (w / 2), g - 2, 5, Math.PI, 0); x.lineTo(px + 12 + a * (w / 2), g + 1); x.lineTo(px + 2 + a * (w / 2), g + 1); x.fill(); }
        px += w;
      }
      for (let i = 0; i < 3; i++) this.palm(x, W * (0.2 + i * 0.3 + R() * 0.08), g, H * 0.28, "#14301f");
    } else {
      x.fillStyle = "#16233a"; x.beginPath(); x.moveTo(0, g); for (let i = 0; i <= 8; i++) x.lineTo(W * i / 8, g - H * (0.1 + R() * 0.16)); x.lineTo(W, g); x.fill();
      for (let i = 0; i < 5; i++) this.palm(x, W * (0.05 + i * 0.22 + R() * 0.06), g, H * (0.3 + R() * 0.12), "#122a1c");
      // kampung house on stilts
      const hx = W * 0.32, hy = g - H * 0.04;
      x.fillStyle = "#2a2233"; x.fillRect(hx, hy - H * 0.1, 30, H * 0.08);
      x.beginPath(); x.moveTo(hx - 5, hy - H * 0.1); x.lineTo(hx + 15, hy - H * 0.2); x.lineTo(hx + 35, hy - H * 0.1); x.fill();
      x.fillStyle = "rgba(255,200,110,.7)"; x.fillRect(hx + 6, hy - H * 0.08, 5, 5); x.fillRect(hx + 19, hy - H * 0.08, 5, 5);
      x.fillStyle = "#2a2233"; for (let i = 0; i < 4; i++) x.fillRect(hx + 2 + i * 8, hy - H * 0.02, 2, H * 0.04);
    }
    // ground: padang grass, a road through town
    const gr = x.createLinearGradient(0, g, 0, H);
    if (cls === "urban") { gr.addColorStop(0, "#2b2f3c"); gr.addColorStop(1, "#1b1e27"); }
    else if (cls === "semi") { gr.addColorStop(0, "#2c3a2e"); gr.addColorStop(1, "#1d261f"); }
    else { gr.addColorStop(0, "#29452c"); gr.addColorStop(1, "#18291b"); }
    x.fillStyle = gr; x.fillRect(0, g, W, H - g);
    if (cls === "urban") { x.strokeStyle = "rgba(255,230,150,.25)"; x.lineWidth = 1.5; x.setLineDash([10, 9]); x.beginPath(); x.moveTo(0, g + (H - g) * 0.3); x.lineTo(W, g + (H - g) * 0.3); x.stroke(); x.setLineDash([]); }
    else for (let i = 0; i < 60; i++) { x.strokeStyle = `rgba(150,200,120,${0.12 + R() * 0.15})`; x.lineWidth = 1; const gx = R() * W, gy = g + R() * (H - g); x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + 1, gy - 3); x.stroke(); }
    // street light glow over the padang
    const glow = x.createRadialGradient(W * 0.5, g, 4, W * 0.5, g, W * 0.45);
    glow.addColorStop(0, "rgba(255,210,140,.22)"); glow.addColorStop(1, "rgba(255,210,140,0)");
    x.fillStyle = glow; x.fillRect(0, 0, W, H);
    // perang bendera: bunting in both colours strung across the top
    for (let row = 0; row < 2; row++) {
      const y0 = H * (0.2 + row * 0.07), n = Math.ceil(W / 12);
      x.strokeStyle = "rgba(220,220,220,.35)"; x.lineWidth = 0.7; x.beginPath();
      for (let i = 0; i <= n; i++) { const px = i * 12, py = y0 + Math.sin(i / n * Math.PI) * H * 0.05; i ? x.lineTo(px, py) : x.moveTo(px, py); }
      x.stroke();
      for (let i = 0; i < n; i++) {
        const px = i * 12 + 2, py = y0 + Math.sin((i + 0.5) / n * Math.PI) * H * 0.05;
        x.fillStyle = (i / n < 0.5) === (row === 0) ? o.colorA : o.colorB; x.globalAlpha = 0.85;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + 8, py); x.lineTo(px + 4, py + 7); x.fill();
      }
      x.globalAlpha = 1;
    }
    return cv;
  }
  palm(x, px, g, h, col) {
    x.strokeStyle = col; x.lineWidth = 3; x.beginPath(); x.moveTo(px, g); x.quadraticCurveTo(px + h * 0.15, g - h * 0.5, px + h * 0.08, g - h); x.stroke();
    x.lineWidth = 2;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; x.beginPath(); x.moveTo(px + h * 0.08, g - h); x.quadraticCurveTo(px + h * 0.08 + Math.cos(a) * h * 0.2, g - h - 6, px + h * 0.08 + Math.cos(a) * h * 0.32, g - h + Math.abs(Math.sin(a)) * h * 0.1 + 6); x.stroke(); }
  }

  frame(now) {
    const ctx = this.ctx, { W, H, o } = this;
    const t = (now - this.t0) * this.speed + this.jump, dt = Math.min(50, Math.max(0, t - this.last)); this.last = t;
    const m = clamp(t / TM), c = clamp((t - TM) / TC), r = clamp((t - TM - TC) / TR);
    if (!this.done && t >= TM + TC) { this.done = true; this.flash = 1; this.burst(); this._dec?.(); this._dec = null; }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.drawImage(this.back, 0, 0, W, H);
    this.hq(ctx, r);
    // the crowds
    for (const f of this.figs) this.fig(ctx, f, t, m, c, r);
    // clash: loudspeaker shouts and leaflets across the middle
    if (c > 0 && c < 1 && this.R() < dt * 0.02) this.spawn(this.R() < 0.5 ? "A" : "D");
    this.particles(ctx, dt);
    this.meter(ctx, m, c, r, t);
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,240,200,${this.flash * 0.35})`; ctx.fillRect(0, 0, W, H); this.flash = Math.max(0, this.flash - dt / 260); }
    // the unit types above each side
    const L = Math.round(H * 0.15), ok = (im) => im && im.complete && im.naturalWidth;
    if (ok(o.logoA)) ctx.drawImage(o.logoA, 8, 14, L, L);
    if (ok(o.logoB)) ctx.drawImage(o.logoB, W - 8 - L, 14, L, L);
    ctx.font = `${Math.round(H * 0.1)}px ${EMOJI}`; ctx.textBaseline = "middle";
    ctx.textAlign = "left"; ctx.fillText((o.typesA || []).join(""), 12 + L, 14 + L / 2);
    ctx.textAlign = "right"; ctx.fillText([...(o.typesD || []), "🏠"].join(""), W - 12 - L, 14 + L / 2);
  }

  // the defender's bilik gerakan: the flag changes hands when the seat falls
  hq(ctx, r) {
    const { W, H, o } = this, x = W * 0.9, y = this.ground + H * 0.1, s = H / 150;
    ctx.fillStyle = "#3a3448"; ctx.fillRect(x - 22 * s, y - 24 * s, 44 * s, 24 * s);
    ctx.fillStyle = "#4b4160"; ctx.beginPath(); ctx.moveTo(x - 27 * s, y - 24 * s); ctx.lineTo(x, y - 38 * s); ctx.lineTo(x + 27 * s, y - 24 * s); ctx.fill();
    ctx.fillStyle = "rgba(255,214,140,.8)"; ctx.fillRect(x - 6 * s, y - 14 * s, 12 * s, 14 * s);
    const flip = o.flipped && this.done, k = flip ? ease(r * 1.6) : 0;
    const col = flip ? o.colorA : o.colorB, ink = flip ? o.inkA : o.inkB;
    ctx.fillStyle = col; ctx.fillRect(x - 20 * s, y - 22 * s, 40 * s, 5 * s);   // banner across the front
    const px = x - 32 * s; ctx.strokeStyle = "#cfc6b0"; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, y - 56 * s); ctx.stroke();
    const fy = flip ? lerp(y - 12 * s, y - 54 * s, k) : y - 54 * s, wave = Math.sin(performance.now() / 180) * 2 * s;
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(px, fy); ctx.lineTo(px + 18 * s, fy + wave); ctx.lineTo(px + 18 * s, fy + 11 * s + wave); ctx.lineTo(px, fy + 11 * s); ctx.fill();
    ctx.fillStyle = ink; ctx.beginPath(); ctx.arc(px + 9 * s, fy + 5.5 * s + wave / 2, 2.6 * s, 0, TAU); ctx.fill();
  }

  fig(ctx, f, t, m, c, r) {
    const { W, o } = this, A = f.side === "A";
    const won = A === !!o.win;
    let x, dir = A ? 1 : -1, moving = false, alpha = 1;
    const mm = ease((m - f.delay) / (1 - f.delay * 0.5));
    if (A) { x = lerp(f.x0, f.xt, mm); moving = m < 1 && mm < 0.99; }
    else { x = f.aid ? lerp(f.x0, f.xt, mm) : f.xt; moving = f.aid && m < 1; }
    // the clash: crowds surge towards each other
    const surge = Math.sin(c * Math.PI) * W * 0.04 * (0.6 + 0.4 * Math.sin(t / 140 + f.ph));
    x += A ? surge : -surge;
    // those who give up during the clash, and the losers afterwards, walk away
    let away = 0;
    if (f.drop != null && c > f.drop) away = (c - f.drop) + (this.done ? r : 0);
    if (this.done && !won && (A || o.flipped)) away = Math.max(away, r * 1.3);
    if (this.done && !won && !A && !o.flipped) x += W * 0.05 * ease(r);   // defenders give ground but keep the hut
    if (this.done && won && A) x += W * 0.06 * ease(r);
    if (away > 0) { dir = -dir; x -= (A ? 1 : -1) * W * 0.5 * away; moving = true; alpha = clamp(1.2 - away * 1.1); }
    if (alpha <= 0) return;
    const hop = this.done && won ? Math.abs(Math.sin(t / 150 + f.ph)) * 5 * f.sc * (1 - r * 0.5) : 0;
    const walk = moving ? Math.sin(t / 70 + f.ph) : 0;
    const pump = c > 0 && c < 1 ? Math.sin(t / 95 + f.ph) : this.done && won ? Math.sin(t / 120 + f.ph) * 0.6 : Math.sin(t / 400 + f.ph) * 0.2;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(x, f.y - hop - (moving ? Math.abs(walk) * 1.2 * f.sc : 0)); ctx.scale(dir * f.sc, f.sc);
    // shadow
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(0, hop / f.sc + 1, 7, 2, 0, 0, TAU); ctx.fill();
    // legs
    ctx.strokeStyle = "#1b1b24"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-1.5, -9); ctx.lineTo(-1.5 - walk * 3, 0); ctx.moveTo(1.5, -9); ctx.lineTo(1.5 + walk * 3, 0); ctx.stroke();
    // party t-shirt
    ctx.fillStyle = f.color; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-4.5, -20, 9, 12, 2.5) : ctx.rect(-4.5, -20, 9, 12); ctx.fill();
    ctx.fillStyle = f.ink; ctx.beginPath(); ctx.arc(0.5, -15, 1.6, 0, TAU); ctx.fill();
    // head and headwear
    ctx.fillStyle = f.skin; ctx.beginPath(); ctx.arc(0, -23.5, 3.7, 0, TAU); ctx.fill();
    if (f.head === "tudung") { ctx.fillStyle = f.ink === "#fff" || f.ink === "#ffffff" ? f.color : f.ink; ctx.beginPath(); ctx.arc(0, -24, 4.4, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(4, -19); ctx.lineTo(-4, -19); ctx.fill(); ctx.fillStyle = f.skin; ctx.beginPath(); ctx.arc(1.3, -23, 2.3, 0, TAU); ctx.fill(); }
    else if (f.head === "songkok") { ctx.fillStyle = "#141418"; ctx.fillRect(-3.6, -29.5, 7.2, 3.4); }
    else if (f.head === "cap") { ctx.fillStyle = f.color; ctx.beginPath(); ctx.arc(0, -25, 3.8, Math.PI, 0); ctx.fill(); ctx.fillRect(0, -25.4, 6, 1.4); }
    else { ctx.fillStyle = "#18141a"; ctx.beginPath(); ctx.arc(0, -24.5, 3.8, Math.PI, 0); ctx.fill(); }
    // what they carry
    const lift = pump * 3;
    ctx.strokeStyle = f.skin; ctx.lineWidth = 2;
    if (f.prop === "flag") {
      ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(5, -22 - lift); ctx.stroke();
      ctx.strokeStyle = "#d8d0bc"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(5, -16 - lift); ctx.lineTo(5, -40 - lift); ctx.stroke();
      const wv = Math.sin(t / 110 + f.ph) * 1.8;
      ctx.fillStyle = f.color; ctx.beginPath(); ctx.moveTo(5, -40 - lift); ctx.quadraticCurveTo(10, -41 - lift + wv, 15, -40 - lift + wv); ctx.lineTo(15, -33 - lift + wv); ctx.quadraticCurveTo(10, -34 - lift + wv, 5, -33 - lift); ctx.fill();
      ctx.fillStyle = f.ink; ctx.beginPath(); ctx.arc(10, -36.6 - lift + wv / 2, 1.5, 0, TAU); ctx.fill();
    } else if (f.prop === "placard") {
      ctx.beginPath(); ctx.moveTo(-2, -18); ctx.lineTo(-1, -24 - lift); ctx.moveTo(2, -18); ctx.lineTo(1, -24 - lift); ctx.stroke();
      ctx.strokeStyle = "#cdbf9d"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -22 - lift); ctx.lineTo(0, -33 - lift); ctx.stroke();
      ctx.fillStyle = "#f3ead6"; ctx.fillRect(-6, -41 - lift, 12, 8); ctx.fillStyle = f.color; ctx.fillRect(-5, -39 - lift, 10, 2); ctx.fillRect(-5, -36 - lift, 7, 1.5);
    } else if (f.prop === "horn") {
      ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(6, -23 - lift * 0.5); ctx.stroke();
      ctx.fillStyle = "#e9e4d6"; ctx.beginPath(); ctx.moveTo(5, -24 - lift * 0.5); ctx.lineTo(12, -28 - lift * 0.5); ctx.lineTo(12, -20 - lift * 0.5); ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(2, -18); ctx.lineTo(4, -24 - Math.max(0, lift)); ctx.stroke();
    }
    ctx.restore();
  }

  spawn(side) {
    const { W, H, R, o } = this, A = side === "A";
    const x = W * (A ? 0.38 : 0.6) + (R() - 0.5) * W * 0.12, y = this.ground + H * (0.05 + R() * 0.2);
    const kind = R() < 0.4 ? "shout" : "leaf";
    this.parts.push(kind === "shout"
      ? { kind, x, y: y - H * 0.18, vx: 0, vy: -0.012 * H / 10, life: 900, age: 0, txt: ["📣", "✊", "🗳️", "❗"][(R() * 4) | 0] }
      : { kind, x, y: y - H * 0.15, vx: (A ? 1 : -1) * (0.05 + R() * 0.07) * W / 100, vy: -0.05 * H / 100, g: 0.00022 * H, life: 1100, age: 0, rot: R() * TAU, vr: (R() - 0.5) * 0.02, color: A ? o.colorA : o.colorB });
  }
  burst() {
    const { W, H, R, o } = this, col = o.win ? o.colorA : o.colorB, ink = o.win ? o.inkA : o.inkB;
    const cx = W * (o.win ? 0.45 : 0.65);
    for (let i = 0; i < 46; i++) this.parts.push({ kind: "conf", x: cx + (R() - 0.5) * W * 0.3, y: this.ground - H * 0.05, vx: (R() - 0.5) * 0.22 * W / 100, vy: -(0.12 + R() * 0.2) * H / 100, g: 0.0005 * H, life: 1400 + R() * 600, age: 0, rot: R() * TAU, vr: (R() - 0.5) * 0.03, color: R() < 0.7 ? col : ink });
  }
  particles(ctx, dt) {
    const { H } = this;
    this.parts = this.parts.filter((p) => (p.age += dt) < p.life);
    for (const p of this.parts) {
      p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt / 16; if (p.vr) p.rot += p.vr * dt;
      const a = clamp(1 - p.age / p.life) * clamp(p.age / 80);
      ctx.save(); ctx.globalAlpha = a; ctx.translate(p.x, p.y);
      if (p.kind === "shout") { ctx.font = `${Math.round(H * 0.11)}px ${EMOJI}`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.txt, 0, 0); }
      else { ctx.rotate(p.rot); ctx.fillStyle = p.kind === "leaf" ? "#f1e9d6" : p.color; ctx.fillRect(-2.5, -1.6, 5, 3.2); if (p.kind === "leaf") { ctx.fillStyle = p.color; ctx.fillRect(-2.5, -1.6, 5, 1); } }
      ctx.restore();
    }
  }
  // tug of war across the top: who is carrying the seat
  meter(ctx, m, c, r, t) {
    const { W, o } = this, x0 = 8, w = W - 16, y = 4, h = 6;
    let s = 0.5;
    if (c > 0) s = lerp(0.5, this.share, ease(c)) + Math.sin(t / 120) * 0.06 * (1 - c);
    ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(x0 - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = o.colorA; ctx.fillRect(x0, y, w * s, h);
    ctx.fillStyle = o.colorB; ctx.fillRect(x0 + w * s, y, w * (1 - s), h);
    ctx.fillStyle = "#fff"; ctx.fillRect(x0 + w * s - 1, y - 2, 2, h + 4);
  }
}
