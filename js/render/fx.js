// Map effects: marching jentera, clashes, seats changing colour, ripples. Each factory returns an
// effect object for MapView.addFx(); positions are worked out every frame so the camera may move.
import { easeInOut, easeOut } from "./map.js";

const TAU = Math.PI * 2;
const pt = (view, code) => { const s = view.geo.shapes[code]; return view.toScreen(s.pt[0], s.pt[1]); };
// a gentle arc between two seats
function arc(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(46, len * 0.2);
  const c = [(a[0] + b[0]) / 2 - (dy / len) * bend, (a[1] + b[1]) / 2 + (dx / len) * bend];
  return (t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]; };
}

// A column of units walking from one seat to the next, under the party's pennant.
export function marchFx(view, from, to, { color = "#c9a45c", ink = "#fff", icons = [], attack = true, dur, delay = 0 } = {}) {
  const n = Math.max(1, Math.min(4, icons.length || 1));
  const a0 = pt(view, from), b0 = pt(view, to);
  const dist = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
  return {
    delay, dur: dur ?? Math.max(650, Math.min(1250, 520 + dist * 3.2)),
    screen(ctx, p) {
      const a = pt(view, from), b = pt(view, to), at = arc(a, b);
      const e = easeInOut(p), fade = Math.min(1, p / 0.1) * (attack ? 1 : Math.min(1, (1 - p) / 0.12));
      const head = Math.min(1, e * (1 + 0.1 * (n - 1)));
      // the road behind them
      ctx.globalAlpha = fade * 0.95;
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const trail = (w, style, dash) => {
        ctx.beginPath();
        for (let i = 0; i <= 24; i++) { const q = at((head * i) / 24); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
        ctx.setLineDash(dash); ctx.lineDashOffset = -p * 60; ctx.lineWidth = w; ctx.strokeStyle = style; ctx.stroke();
      };
      trail(6, "rgba(6,10,16,.75)", []);
      trail(2.6, attack ? "#ff9a80" : "#8fd3ff", [7, 6]);
      ctx.setLineDash([]);
      // dust kicked up at the head of the column
      if (view.sparks && p > 0.05 && p < 0.95 && Math.random() < 0.45) { const q = at(head); view.sparks.dust(q[0], q[1] + 8); }
      // the column, last unit first so the leader is drawn on top
      for (let i = n - 1; i >= 0; i--) {
        const t = Math.max(0, Math.min(1, head - 0.1 * i));
        const q = at(t);
        const bob = Math.abs(Math.sin(p * 22 + i * 1.3)) * 3;
        const x = q[0], y = q[1] - bob;
        ctx.globalAlpha = fade;
        ctx.beginPath(); ctx.ellipse(q[0], q[1] + 10, 8, 3, 0, 0, TAU); ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill();
        if (i === 0) { // pennant
          ctx.strokeStyle = "#1a1208"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 7, y + 6); ctx.lineTo(x + 7, y - 24); ctx.stroke();
          const wave = Math.sin(p * 30) * 2;
          ctx.beginPath(); ctx.moveTo(x + 7, y - 24); ctx.lineTo(x + 22, y - 20 + wave); ctx.lineTo(x + 7, y - 15); ctx.closePath();
          ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = "#ecd08e"; ctx.lineWidth = 1; ctx.stroke();
        }
        ctx.beginPath(); ctx.arc(x, y, 11.5, 0, TAU); ctx.fillStyle = "rgba(8,12,18,.9)"; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, 10, 0, TAU); ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = "#ecd08e"; ctx.lineWidth = 1.2; ctx.stroke();
        const ic = icons[i];
        if (ic) { ctx.font = "12px system-ui, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = ink; ctx.fillText(ic, x, y + 1); }
      }
    },
  };
}

// The two sides meet: rings, sparks in both colours, crossed swords, and a flash over the seat.
export function clashFx(view, code, { colorA = "#fff", colorB = "#fff", win = true, dur = 560 } = {}) {
  const seed = code.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  let lit = false;
  return {
    dur,
    world(ctx, k, p) {
      const s = view.geo.shapes[code];
      ctx.fillStyle = `rgba(255,244,214,${0.55 * (1 - p) * (1 - p)})`; ctx.fill(s.path);
      ctx.strokeStyle = `rgba(255,233,168,${1 - p})`; ctx.lineWidth = 3 / k; ctx.stroke(s.path);
    },
    screen(ctx, p) {
      const [x, y] = pt(view, code), e = easeOut(p);
      if (!lit && view.sparks) { lit = true; view.sparks.glow(x, y, { color: "#fff3cf", size: 110, life: 0.4 }); view.sparks.burst(x, y, { color: colorA, count: 22 }); view.sparks.burst(x, y, { color: colorB, count: 22, speed: 140 }); }
      for (const [d, c] of [[0, "#fff3cf"], [0.18, win ? colorA : colorB]]) {
        const q = Math.max(0, (p - d) / (1 - d)); if (q <= 0) continue;
        ctx.beginPath(); ctx.arc(x, y, 8 + 34 * easeOut(q), 0, TAU); ctx.strokeStyle = c; ctx.globalAlpha = 1 - q; ctx.lineWidth = 3 * (1 - q) + 1; ctx.stroke();
      }
      ctx.lineCap = "round";
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * TAU + (seed % 7) * 0.3, r0 = 10 + 26 * e, r1 = r0 + 9 * (1 - p);
        ctx.beginPath(); ctx.moveTo(x + Math.cos(ang) * r0, y + Math.sin(ang) * r0); ctx.lineTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1);
        ctx.strokeStyle = i % 2 ? colorA : colorB; ctx.globalAlpha = 1 - p; ctx.lineWidth = 2.4; ctx.stroke();
      }
      const sc = 0.7 + 0.7 * easeOut(Math.min(1, p * 2.2));
      ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
      ctx.font = `${Math.round(20 * sc)}px system-ui, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("⚔️", x, y - 2);
    },
  };
}

// A seat changes hands: the new colour spreads out from its centre, then the frozen look is released.
export function flipFx(view, code, { dur = 620, delay = 0 } = {}) {
  let lit = false;
  return {
    dur, delay,
    world(ctx, k, p) {
      if (!lit && view.sparks) {
        lit = true; const [x, y] = pt(view, code), c = view.fill(code);
        view.sparks.glow(x, y, { color: c, size: 150, life: 0.7 }); view.sparks.confetti(x, y, [c, c, "#ffe9a8"], { count: 26, spread: 220 });
      }
      const s = view.geo.shapes[code], b = s.bbox;
      const r = Math.hypot(b[2] - b[0], b[3] - b[1]) * easeOut(p);
      ctx.save(); ctx.clip(s.path);
      ctx.beginPath(); ctx.arc(s.pt[0], s.pt[1], r, 0, TAU); ctx.fillStyle = view.fill(code); ctx.fill();
      ctx.beginPath(); ctx.arc(s.pt[0], s.pt[1], r, 0, TAU); ctx.strokeStyle = `rgba(255,243,207,${0.9 * (1 - p)})`; ctx.lineWidth = 4 / k; ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = `rgba(255,233,168,${1 - p})`; ctx.lineWidth = 3.5 / k; ctx.stroke(s.path);
    },
    end() { view.release([code]); },
  };
}

// A ripple at a seat with an optional caption that floats up (recruiting, development, a ceramah).
export function pulseFx(view, code, { color = "#ecd08e", text = "", dur = 900, delay = 0 } = {}) {
  let lit = false;
  return {
    dur, delay,
    screen(ctx, p) {
      const [x, y] = pt(view, code);
      if (!lit && view.sparks) { lit = true; view.sparks.rise(x, y, { color }); }
      for (const d of [0, 0.22]) {
        const q = (p - d) / (0.7 - d); if (q <= 0 || q >= 1) continue;
        ctx.beginPath(); ctx.arc(x, y, 7 + 24 * easeOut(q), 0, TAU); ctx.strokeStyle = color; ctx.globalAlpha = 1 - q; ctx.lineWidth = 2.5; ctx.stroke();
      }
      if (text) {
        ctx.globalAlpha = p < 0.65 ? Math.min(1, p / 0.12) : (1 - p) / 0.35;
        ctx.font = "700 14px 'Palatino Linotype', Palatino, Georgia, 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const ty = y - 18 - 26 * easeOut(p);
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(6,10,16,.9)"; ctx.strokeText(text, x, ty);
        ctx.fillStyle = color; ctx.fillText(text, x, ty);
      }
    },
  };
}

// A small map of the peninsula on its own canvas, for election night. colourOf(code) -> css colour;
// flash is Map(code -> start time) for seats just declared.
export function drawMiniMap(canvas, geo, colourOf, flash, now = performance.now()) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
  const [x0, y0, x1, y1] = geo.bounds;
  const k = Math.min((w - 10) / (x1 - x0), (h - 10) / (y1 - y0));
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (w / 2 - ((x0 + x1) / 2) * k), dpr * (h / 2 - ((y0 + y1) / 2) * k));
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(120,190,225,.25)"; ctx.lineWidth = 6 / k; ctx.stroke(geo.coastPath);
  let busy = false;
  for (const s of Object.values(geo.shapes)) {
    ctx.fillStyle = colourOf(s.code); ctx.fill(s.path);
    const t = flash?.get(s.code);
    if (t !== undefined) {
      const p = (now - t) / 420;
      if (p < 1) { busy = true; ctx.fillStyle = `rgba(255,246,220,${0.85 * (1 - p)})`; ctx.fill(s.path); } else flash.delete(s.code);
    }
  }
  ctx.strokeStyle = "rgba(10,16,24,.55)"; ctx.lineWidth = 0.6 / k; ctx.stroke(geo.innerPath);
  ctx.strokeStyle = "rgba(236,208,142,.8)"; ctx.lineWidth = 1 / k; ctx.stroke(geo.statePath);
  ctx.strokeStyle = "rgba(245,232,190,.7)"; ctx.lineWidth = 1 / k; ctx.stroke(geo.coastPath);
  return busy;
}

// which seat of the small map lies under a pointer
export function miniMapHit(canvas, geo, clientX, clientY) {
  const r = canvas.getBoundingClientRect(), w = r.width, h = r.height;
  if (!w || !h) return null;
  const [x0, y0, x1, y1] = geo.bounds;
  const k = Math.min((w - 10) / (x1 - x0), (h - 10) / (y1 - y0));
  const x = (clientX - r.left - w / 2) / k + (x0 + x1) / 2, y = (clientY - r.top - h / 2) / k + (y0 + y1) / 2;
  const ctx = canvas.getContext("2d"); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  let hit = null;
  for (const s of Object.values(geo.shapes)) if (ctx.isPointInPath(s.path, x, y)) { hit = s.code; break; }
  ctx.restore();
  return hit;
}
