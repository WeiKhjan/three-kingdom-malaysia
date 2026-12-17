// Canvas map: seats coloured by a lens, pan/zoom camera, hover and selection, labels and unit pips.
import { ensurePaths } from "../data.js";

function hexToRgb(h) {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || "");
  if (!m) return [120, 130, 140];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a, b, t) { const x = hexToRgb(a), y = hexToRgb(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`; }
export function rgba(h, a) { return `rgba(${hexToRgb(h).join(",")},${a})`; }

export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
export const easeOut = (t) => 1 - Math.pow(1 - t, 3);

export class MapView {
  constructor(canvas, { onSelect, onHover } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.onSelect = onSelect || (() => {});
    this.onHover = onHover || (() => {});
    this.geo = null;
    this.fill = () => "#55606b";       // (code) -> css colour
    this.label = () => null;           // (code) -> { name, color, ink, units, star }
    this.targets = null;               // Map(code -> 'move' | 'attack') while choosing a destination
    this.selected = null;
    this.hover = null;
    this.cam = { x: 0, y: 0, k: 100 };
    this.pad = { left: 0, right: 0, top: 44, bottom: 0 };
    this.hit = document.createElement("canvas").getContext("2d");
    this.dirty = true;
    this.t0 = performance.now();
    this.fx = [];                      // running effects (marches, clashes, ripples)
    this.held = new Map();             // code -> { fill, label } frozen while an animation plays
    this.speed = 1;                    // animation speed; 0 switches animation off
    this.skipAll = false;              // set when the player skips: later effects finish at once
    this.tween = null;                 // camera flight
    this.fade = null;                  // cross-fade from a snapshot of the previous frame
    this.bind();
    this.gl = null;                    // optional WebGL terrain under the map (render/gl.js)
    const loop = (now) => {
      // battleground flags flutter: a gentle redraw at ~15 fps while any are up
      const flutter = this.pulse && !this.held.size && this.speed && now - (this.lastPulse || 0) > 66;
      if (flutter) this.lastPulse = now;
      if (this.dirty || this.targets || this.fx.length || this.tween || this.fade || flutter) this.draw();
      this.gl?.frame(now, this);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize();
  }
  // With terrain attached, seat fills are drawn to an offscreen land layer that the terrain lights and
  // sets in an animated sea; this canvas then keeps only the crisp parts (borders, labels, effects).
  attachGL(scene) {
    this.gl = scene; this.land = document.createElement("canvas"); this.lctx = this.land.getContext("2d");
    scene.onLost = () => this.detachGL();
    if (this.geo) scene.setGeo(this.geo);
    this.resize(); this.dirty = true;
  }
  detachGL() { if (this.gl) this.gl.canvas.hidden = true; this.gl = null; this.land = this.lctx = null; this.dirty = true; }
  setGeo(geo) { this.geo = geo; ensurePaths(geo); this.gl?.setGeo(geo); this.selected = this.hover = null; this.held.clear(); this.fx = []; this.tween = this.fade = null; this.fit(); }
  invalidate() { this.dirty = true; }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
    this.dpr = dpr; this.w = w; this.h = h;
    if (this.gl) { this.ldpr = Math.min(dpr, 1); this.land.width = Math.round(w * this.ldpr); this.land.height = Math.round(h * this.ldpr); this.gl.resize(w, h); }
    if (this.geo && !this.userMoved) this.fit(); else this.dirty = true;
  }
  fit() {
    if (!this.geo || !this.w) return;
    const [x0, y0, x1, y1] = this.geo.bounds;
    const aw = this.w - this.pad.left - this.pad.right - 40, ah = this.h - this.pad.top - this.pad.bottom - 40;
    this.cam.k = Math.min(aw / (x1 - x0), ah / (y1 - y0));
    this.cam.x = (x0 + x1) / 2 - (this.pad.left + aw / 2 + 20 - this.w / 2) / this.cam.k;
    this.cam.y = (y0 + y1) / 2 - (this.pad.top + ah / 2 + 20 - this.h / 2) / this.cam.k;
    this.minK = this.cam.k * 0.7;
    this.dirty = true;
  }
  toWorld(px, py) { return [(px - this.w / 2) / this.cam.k + this.cam.x, (py - this.h / 2) / this.cam.k + this.cam.y]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.cam.k + this.w / 2, (y - this.cam.y) * this.cam.k + this.h / 2]; }
  seatAt(px, py) {
    if (!this.geo) return null;
    const [x, y] = this.toWorld(px, py);
    for (const s of Object.values(this.geo.shapes)) {
      const b = s.bbox;
      if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
      if (this.hit.isPointInPath(s.path, x, y)) return s.code;
    }
    return null;
  }
  focus(code, zoom = false, animate = true) {
    const s = this.geo?.shapes[code];
    if (!s) return;
    const b = s.bbox;
    const k = zoom ? Math.max(this.cam.k, Math.min(this.minK * 9, 0.25 * Math.min(this.w, this.h) / Math.max(b[2] - b[0], b[3] - b[1], 0.02))) : this.cam.k;
    const to = { k, x: (b[0] + b[2]) / 2 + (this.pad.right - this.pad.left) / 2 / k, y: (b[1] + b[3]) / 2 + (this.pad.bottom - this.pad.top) / 2 / k };
    this.userMoved = true;
    if (animate) this.flyTo(to, 420); else { Object.assign(this.cam, to); this.tween = null; this.dirty = true; }
  }
  // zoom by a factor about a point on screen (the middle of the free view by default), with a short glide
  zoomBy(f, px = (this.pad.left + this.w - this.pad.right) / 2, py = (this.pad.top + this.h - this.pad.bottom) / 2, ms = 220) {
    const [wx, wy] = this.toWorld(px, py);
    const k = Math.max(this.minK || 10, Math.min((this.minK || 10) * 40, this.cam.k * f));
    this.userMoved = true;
    return this.flyTo({ k, x: wx - (px - this.w / 2) / k, y: wy - (py - this.h / 2) / k }, ms);
  }
  // the whole Peninsula, in the part of the screen the HUD leaves free
  home(ms = 420) {
    if (!this.geo || !this.w) return Promise.resolve();
    const [x0, y0, x1, y1] = this.geo.bounds;
    const aw = this.w - this.pad.left - this.pad.right - 40, ah = this.h - this.pad.top - this.pad.bottom - 40;
    const k = Math.max(this.minK || 0, Math.min(aw / (x1 - x0), ah / (y1 - y0)));
    return this.flyTo({ k, x: (x0 + x1) / 2 - (this.pad.left + aw / 2 + 20 - this.w / 2) / k, y: (y0 + y1) / 2 - (this.pad.top + ah / 2 + 20 - this.h / 2) / k }, ms);
  }
  // A tapped seat on a small screen: bring it clear of the panels, and close in when it is too small for a finger.
  reveal(code, minPx = 46) {
    const s = this.geo?.shapes[code];
    if (!s) return;
    const b = s.bbox, size = Math.max(b[2] - b[0], b[3] - b[1], 0.005) * this.cam.k;
    const [cx, cy] = this.toScreen((b[0] + b[2]) / 2, (b[1] + b[3]) / 2), m = 34;
    const inside = cx > this.pad.left + m && cx < this.w - this.pad.right - m && cy > this.pad.top + m && cy < this.h - this.pad.bottom - m;
    if (inside && size >= minPx) return;
    const k = size < minPx ? Math.min((this.minK || 10) * 40, this.cam.k * Math.min(4, (minPx * 1.5) / size)) : this.cam.k;
    this.userMoved = true;
    this.flyTo({ k, x: (b[0] + b[2]) / 2 + (this.pad.right - this.pad.left) / 2 / k, y: (b[1] + b[3]) / 2 + (this.pad.bottom - this.pad.top) / 2 / k }, 320);
  }
  // ---- animation helpers
  flyTo(to, ms = 500) {
    if (!this.speed || this.skipAll) { Object.assign(this.cam, to); this.tween = null; this.dirty = true; return Promise.resolve(); }
    this.tween?.done();
    return new Promise((done) => { this.tween = { a: { ...this.cam }, b: to, t0: performance.now(), dur: ms / this.speed, done }; });
  }
  onScreen(code, margin = 30) {
    const s = this.geo?.shapes[code];
    if (!s) return false;
    const [x, y] = this.toScreen(s.pt[0], s.pt[1]);
    return x > this.pad.left + margin && x < this.w - this.pad.right - margin && y > this.pad.top + margin && y < this.h - this.pad.bottom - margin;
  }
  // Bring a group of seats into view, moving the camera only if one of them is off screen.
  frame(codes, ms = 380) {
    const ss = codes.map((c) => this.geo?.shapes[c]).filter(Boolean);
    if (!ss.length || codes.every((c) => this.onScreen(c, 46))) return Promise.resolve();
    const b = [Math.min(...ss.map((s) => s.bbox[0])), Math.min(...ss.map((s) => s.bbox[1])), Math.max(...ss.map((s) => s.bbox[2])), Math.max(...ss.map((s) => s.bbox[3]))];
    const aw = this.w - this.pad.left - this.pad.right - 80, ah = this.h - this.pad.top - this.pad.bottom - 80;
    const k = Math.max(this.minK, Math.min(this.cam.k, aw / (b[2] - b[0]), ah / (b[3] - b[1])));
    this.userMoved = true;
    return this.flyTo({ k, x: (b[0] + b[2]) / 2 + (this.pad.right - this.pad.left) / 2 / k, y: (b[1] + b[3]) / 2 + (this.pad.bottom - this.pad.top) / 2 / k }, ms);
  }
  // Close in on a fight: always moves, fitting the seats into about half the free view, and zooms in
  // only as far as a state-level close-up so small urban seats keep their neighbours around them.
  spotlight(codes, ms = 520) {
    const ss = codes.map((c) => this.geo?.shapes[c]).filter(Boolean);
    if (!ss.length) return Promise.resolve();
    const b = [Math.min(...ss.map((s) => s.bbox[0])), Math.min(...ss.map((s) => s.bbox[1])), Math.max(...ss.map((s) => s.bbox[2])), Math.max(...ss.map((s) => s.bbox[3]))];
    const aw = Math.max(80, this.w - this.pad.left - this.pad.right), ah = Math.max(80, this.h - this.pad.top - this.pad.bottom);
    const k = Math.max(this.minK * 1.6, Math.min(this.minK * 7, 0.5 * aw / Math.max(b[2] - b[0], 0.01), 0.5 * ah / Math.max(b[3] - b[1], 0.01)));
    this.userMoved = true;
    return this.flyTo({ k, x: (b[0] + b[2]) / 2 + (this.pad.right - this.pad.left) / 2 / k, y: (b[1] + b[3]) / 2 + (this.pad.bottom - this.pad.top) / 2 / k }, ms);
  }
  hold(codes) { for (const c of codes) if (!this.held.has(c) && this.geo?.shapes[c]) this.held.set(c, { fill: this.fill(c), label: this.label(c) }); }
  holdAll() { if (this.geo) this.hold(Object.keys(this.geo.shapes)); }
  release(codes) { if (codes) for (const c of codes) this.held.delete(c); else this.held.clear(); this.dirty = true; }
  crossfade(ms = 320) {
    if (!this.speed || !this.w || !this.canvas.width) return;
    const img = document.createElement("canvas");
    img.width = this.canvas.width; img.height = this.canvas.height;
    img.getContext("2d").drawImage(this.canvas, 0, 0);
    let land = null;
    if (this.gl && this.land.width) { land = document.createElement("canvas"); land.width = this.land.width; land.height = this.land.height; land.getContext("2d").drawImage(this.land, 0, 0); }
    this.fade = { img, land, t0: performance.now(), dur: ms / this.speed, cam: { ...this.cam } };
  }
  // An effect is { dur, delay?, world?(ctx, k, p, view), screen?(ctx, p, view), end?() }. Resolves when it has played.
  addFx(fx) {
    if (!this.speed || this.skipAll || !this.geo) { fx.end?.(); this.dirty = true; return Promise.resolve(); }
    return new Promise((done) => { fx.t0 = performance.now() + (fx.delay || 0) / this.speed; fx.dur = fx.dur / this.speed; fx.done = done; this.fx.push(fx); });
  }
  skipFx() {
    this.skipAll = true;
    const list = this.fx; this.fx = [];
    for (const f of list) { f.end?.(); f.done(); }
    if (this.tween) { const t = this.tween; this.tween = null; Object.assign(this.cam, t.b); t.done(); }
    this.fade = null; this.dirty = true;
  }
  zoomAt(px, py, f) {
    const [wx, wy] = this.toWorld(px, py);
    const k = Math.max(this.minK || 10, Math.min((this.minK || 10) * 40, this.cam.k * f));
    this.cam.k = k;
    this.cam.x = wx - (px - this.w / 2) / k;
    this.cam.y = wy - (py - this.h / 2) / k;
    this.userMoved = true;
    this.dirty = true;
  }
  bind() {
    const c = this.canvas;
    const pts = new Map();
    let drag = null, moved = 0, pinch = 0, pinchMid = null, lastTap = null;
    const pos = (e) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    c.addEventListener("pointerdown", (e) => {
      c.setPointerCapture(e.pointerId);
      if (this.tween) { const t = this.tween; this.tween = null; t.done(); }
      pts.set(e.pointerId, pos(e));
      drag = pos(e); moved = 0;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); pinchMid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; moved = 99; }
    });
    c.addEventListener("pointermove", (e) => {
      const p = pos(e);
      if (pts.has(e.pointerId)) {
        const prev = pts.get(e.pointerId);
        pts.set(e.pointerId, p);
        if (pts.size === 2) {
          // two fingers: pinch to zoom, and the map follows the point between them
          const [a, b] = [...pts.values()];
          const d = Math.hypot(a[0] - b[0], a[1] - b[1]), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          if (pinch) this.zoomAt(mid[0], mid[1], d / pinch);
          if (pinchMid) { this.cam.x -= (mid[0] - pinchMid[0]) / this.cam.k; this.cam.y -= (mid[1] - pinchMid[1]) / this.cam.k; this.dirty = true; }
          pinch = d; pinchMid = mid; moved = 99;
        } else if (pts.size === 1) {
          const slop = e.pointerType === "mouse" ? 4 : 14;
          moved += Math.abs(p[0] - prev[0]) + Math.abs(p[1] - prev[1]);
          // under a finger the map stays put until the touch is clearly a drag, so a tap never nudges it
          if (moved > slop) {
            this.cam.x -= (p[0] - prev[0]) / this.cam.k; this.cam.y -= (p[1] - prev[1]) / this.cam.k;
            c.classList.add("dragging"); this.userMoved = true; this.dirty = true;
          }
        }
        return;
      }
      const code = this.seatAt(p[0], p[1]);
      if (code !== this.hover) { this.hover = code; this.dirty = true; }
      this.onHover(code, e.clientX, e.clientY);
    });
    const up = (e) => {
      const had = pts.has(e.pointerId);
      pts.delete(e.pointerId);
      c.classList.remove("dragging");
      if (pts.size < 2) { pinch = 0; pinchMid = null; }
      // a finger is never as still as a mouse: allow it some travel before a tap becomes a drag
      const slop = e.pointerType === "mouse" ? 4 : 14;
      if (had && moved <= slop && e.type === "pointerup" && !pts.size) {
        const p = pos(e), now = performance.now();
        // a second tap in the same place zooms in
        if (e.pointerType !== "mouse" && lastTap && now - lastTap.t < 320 && Math.hypot(p[0] - lastTap.p[0], p[1] - lastTap.p[1]) < 36) { lastTap = null; this.zoomBy(2, p[0], p[1]); return; }
        lastTap = { t: now, p };
        this.onSelect(this.seatAt(p[0], p[1]));
      }
    };
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("pointerleave", () => { if (this.hover) { this.hover = null; this.dirty = true; } this.onHover(null); });
    c.addEventListener("wheel", (e) => { e.preventDefault(); const p = pos(e); this.zoomAt(p[0], p[1], Math.exp(-e.deltaY * 0.0016)); }, { passive: false });
  }

  // a battleground seat: a pulsing ring round the pip and a small red pennant on a pole
  flag(ctx, sx, sy, r, now) {
    const t = this.speed ? now / 1000 : 0, a = 0.35 + 0.35 * Math.sin(t * 3.2 + sx * 0.05);
    ctx.save();
    ctx.beginPath(); ctx.arc(sx, sy, r + 4 + 1.5 * Math.sin(t * 3.2 + sx * 0.05), 0, 7);
    ctx.strokeStyle = `rgba(255,96,72,${(a + 0.15).toFixed(2)})`; ctx.lineWidth = 2.5; ctx.stroke();
    const px = sx + r * 0.7, top = sy - r - 18, w = 13, wave = Math.sin(t * 5 + sy * 0.1) * 2;
    ctx.beginPath(); ctx.moveTo(px, sy - r * 0.6); ctx.lineTo(px, top); ctx.strokeStyle = "#f3e3bf"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px, top); ctx.quadraticCurveTo(px + w / 2, top + 1 + wave, px + w, top + 3 + wave * 0.6);
    ctx.lineTo(px, top + 9); ctx.closePath();
    ctx.fillStyle = "#e8402e"; ctx.fill(); ctx.strokeStyle = "rgba(8,12,18,.7)"; ctx.lineWidth = 0.8; ctx.stroke();
    ctx.restore();
  }
  draw() {
    const { ctx, geo } = this;
    this.dirty = false;
    if (!geo || !this.w) return;
    const now = performance.now();
    if (this.tween) {
      const T = this.tween, p = Math.min(1, (now - T.t0) / T.dur), e = easeInOut(p);
      this.cam.x = T.a.x + (T.b.x - T.a.x) * e; this.cam.y = T.a.y + (T.b.y - T.a.y) * e;
      this.cam.k = T.a.k * Math.pow(T.b.k / T.a.k, e);
      if (p >= 1) { this.tween = null; T.done(); }
    }
    const dpr = this.dpr, k = this.cam.k, gl = !!this.gl;
    const L = gl ? this.lctx : ctx, ld = gl ? this.ldpr : dpr;
    const world = (c, d) => c.setTransform(d * k, 0, 0, d * k, d * (this.w / 2 - this.cam.x * k), d * (this.h / 2 - this.cam.y * k));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (gl) {
      ctx.clearRect(0, 0, this.w, this.h);
      L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, this.land.width, this.land.height);
    } else {
      // sea
      const g = ctx.createRadialGradient(this.w * 0.5, this.h * 0.45, 50, this.w * 0.5, this.h * 0.5, Math.max(this.w, this.h) * 0.75);
      g.addColorStop(0, "#1d5d93"); g.addColorStop(0.55, "#154876"); g.addColorStop(1, "#0b2743");
      ctx.fillStyle = g; ctx.fillRect(0, 0, this.w, this.h);
      // shallow-water glow and land shadow
      world(ctx, dpr);
      ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(120,190,225,.18)"; ctx.lineWidth = 16 / k; ctx.stroke(geo.coastPath);
      ctx.strokeStyle = "rgba(150,210,235,.22)"; ctx.lineWidth = 7 / k; ctx.stroke(geo.coastPath);
      ctx.save(); ctx.translate(2.5 / k, 3.5 / k); ctx.fillStyle = "rgba(4,14,26,.55)"; ctx.fill(geo.landPath); ctx.restore();
    }
    // seats
    world(L, ld);
    for (const s of Object.values(geo.shapes)) { L.fillStyle = this.held.get(s.code)?.fill ?? this.fill(s.code); L.fill(s.path); }
    // effects that paint the land itself (a seat changing colour, a flash)
    const live = this.fx.filter((f) => now >= f.t0);
    for (const f of live) if (f.world) { L.save(); f.world(L, k, Math.min(1, (now - f.t0) / f.dur), this); L.restore(); }
    if (gl && this.fade?.land) { L.setTransform(1, 0, 0, 1, 0, 0); L.globalAlpha = 1 - easeOut(Math.min(1, (now - this.fade.t0) / this.fade.dur)); L.drawImage(this.fade.land, 0, 0); L.globalAlpha = 1; }
    world(ctx, dpr);
    ctx.lineJoin = "round";
    if (!gl) {
      // paper-like shading over the land (the terrain lights the land instead)
      ctx.save(); ctx.clip(geo.landPath);
      const [bx0, by0, bx1, by1] = geo.bounds;
      const sh = ctx.createLinearGradient(bx0, by0, bx1, by1);
      sh.addColorStop(0, "rgba(255,240,200,.10)"); sh.addColorStop(1, "rgba(0,10,30,.16)");
      ctx.fillStyle = sh; ctx.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
      ctx.restore();
    }
    ctx.strokeStyle = "rgba(10,16,24,.55)"; ctx.lineWidth = 0.8 / k; ctx.stroke(geo.innerPath);
    ctx.strokeStyle = "rgba(16,12,6,.9)"; ctx.lineWidth = 3.2 / k; ctx.stroke(geo.statePath);
    ctx.strokeStyle = "rgba(236,208,142,.85)"; ctx.lineWidth = 1.4 / k; ctx.stroke(geo.statePath);
    ctx.strokeStyle = "rgba(245,232,190,.75)"; ctx.lineWidth = 1.2 / k; ctx.stroke(geo.coastPath);
    // sea links
    ctx.setLineDash([4 / k, 4 / k]); ctx.strokeStyle = "rgba(236,208,142,.55)"; ctx.lineWidth = 1.2 / k;
    for (const [a, b] of geo.seaLinks) { const p = geo.shapes[a]?.pt, q = geo.shapes[b]?.pt; if (!p || !q) continue; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    ctx.setLineDash([]);
    // targets, hover, selection
    if (this.targets) {
      const pulse = 0.55 + 0.35 * Math.sin((performance.now() - this.t0) / 260);
      this.targets.forEach((kind, code) => {
        const s = geo.shapes[code]; if (!s) return;
        ctx.fillStyle = kind === "attack" ? `rgba(225,70,50,${0.22 * pulse + 0.1})` : `rgba(90,190,255,${0.2 * pulse + 0.08})`;
        ctx.fill(s.path);
        ctx.strokeStyle = kind === "attack" ? `rgba(255,120,90,${pulse})` : `rgba(140,215,255,${pulse})`;
        ctx.lineWidth = 2.4 / k; ctx.stroke(s.path);
      });
    }
    if (this.hover && geo.shapes[this.hover]) { ctx.fillStyle = "rgba(255,255,255,.14)"; ctx.fill(geo.shapes[this.hover].path); }
    if (this.selected && geo.shapes[this.selected]) {
      const s = geo.shapes[this.selected];
      ctx.strokeStyle = "rgba(0,0,0,.8)"; ctx.lineWidth = 5 / k; ctx.stroke(s.path);
      ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = 2.6 / k; ctx.stroke(s.path);
    }
    // labels in screen space
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const placed = [];
    const order = Object.values(geo.shapes).map((s) => ({ s, size: (s.bbox[2] - s.bbox[0]) * (s.bbox[3] - s.bbox[1]) })).sort((a, b) => b.size - a.size);
    for (const { s } of order) {
      const [sx, sy] = this.toScreen(s.pt[0], s.pt[1]);
      if (sx < -60 || sy < 0 || sx > this.w + 60 || sy > this.h + 20) continue;
      const wpx = (s.bbox[2] - s.bbox[0]) * k, hpx = (s.bbox[3] - s.bbox[1]) * k;
      const L = this.held.get(s.code)?.label ?? this.label(s.code);
      if (!L) continue;
      const big = Math.min(wpx, hpx);
      const sel = s.code === this.selected || s.code === this.hover;
      if (big < (L.flag ? 9 : 16) && !sel) continue;
      // party pip + unit count
      const r = big > 70 ? 8 : big > 34 ? 6.5 : 5;
      ctx.beginPath(); ctx.arc(sx, sy, r + 1.5, 0, 7); ctx.fillStyle = "rgba(10,14,20,.85)"; ctx.fill();
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fillStyle = L.color; ctx.fill();
      ctx.strokeStyle = L.star ? "#ffe9a8" : "rgba(236,208,142,.7)"; ctx.lineWidth = L.star ? 2 : 1; ctx.stroke();
      if (L.flag) this.flag(ctx, sx, sy, r, now);
      if (L.units) { ctx.fillStyle = L.ink; ctx.font = `700 ${r > 6 ? 9 : 8}px system-ui, sans-serif`; ctx.fillText(String(L.units), sx, sy + 0.5); }
      if (big > 42 || sel) {
        const fs = sel ? 12 : big > 110 ? 12 : 10.5;
        ctx.font = `600 ${fs}px "Palatino Linotype", Palatino, Georgia, serif`;
        const text = L.name.toUpperCase();
        const tw = ctx.measureText(text).width;
        if (tw > wpx * 1.25 && !sel) continue;
        const box = [sx - tw / 2 - 2, sy + r + 2, sx + tw / 2 + 2, sy + r + fs + 5];
        if (!sel && placed.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) continue;
        placed.push(box);
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(8,12,18,.85)"; ctx.strokeText(text, sx, sy + r + fs / 2 + 4);
        ctx.fillStyle = sel ? "#fff3cf" : "#efe4c6"; ctx.fillText(text, sx, sy + r + fs / 2 + 4);
      }
    }
    // effects drawn over the map (marching columns, clashes, ripples)
    for (const f of live) if (f.screen) { ctx.save(); f.screen(ctx, Math.min(1, (now - f.t0) / f.dur), this); ctx.restore(); }
    if (this.fx.length) {
      const over = this.fx.filter((f) => now - f.t0 >= f.dur);
      if (over.length) { this.fx = this.fx.filter((f) => !over.includes(f)); for (const f of over) { f.end?.(); f.done(); } this.dirty = true; }
    }
    if (this.fade) {
      const F = this.fade, p = (now - F.t0) / F.dur;
      if (p >= 1 || F.cam.x !== this.cam.x || F.cam.y !== this.cam.y || F.cam.k !== this.cam.k || F.img.width !== this.canvas.width) this.fade = null;
      else { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1 - easeOut(p); ctx.drawImage(F.img, 0, 0); ctx.globalAlpha = 1; }
    }
    if (gl) this.landFresh = true;
  }
}
