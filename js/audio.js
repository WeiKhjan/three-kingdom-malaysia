// Music and sound effects, all made in the browser with Web Audio: there are no audio files, so sound
// costs nothing to download and plays offline. Every tune is generated as it plays, in the manner of a
// gamelan: a five-note slendro-like scale, a core melody (balungan) on the saron, the bonang running
// ahead of it, kenong and kempul marking the phrase and the big gong closing each cycle. The campaign
// adds kompang frame drums; election night and fights get a low pulse.
//   sound.init()              listen for the first tap (browsers only allow sound after one)
//   sound.setMood("calm")     the music under the game: calm | campaign | tension | battle | null
//   sound.hold("battle")      a mood for a while (a fight, a count), until sound.release()
//   sound.play("click")       a sound effect, see FX below
//   sound.setTheme("DAP")     a party's own recorded theme replaces the gamelan in calm and campaign moods
//                             (fights and the count keep theirs); null for none
const KEY = "tiga-negara-sound";
const LEVELS = { music: [0, 0.35, 0.7], sfx: [0, 0.45, 0.9] };
const SL = (k) => 2 ** (k / 5); // five equal steps to the octave, near enough to Javanese and Malay slendro
const BASE = 146.83; // D3
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// recorded themes, by party: softened and loudness-matched for play under the game (assets/music/)
const THEMES = { DAP: "assets/music/dap.mp3" };
const THEME_GAIN = 2.3; // times the music level: brings the -23 LUFS file up level with the gamelan

// the moods: beats a minute, and which parts play
const MOODS = {
  calm: { bpm: 66, saron: 0.42, bonang: 0.16, flute: true, pad: 0.05 },
  campaign: { bpm: 96, saron: 0.4, bonang: 0.18, kompang: 1, pad: 0.05 },
  tension: { bpm: 80, saron: 0, bonang: 0.1, pulse: true, pad: 0.07 },
  battle: { bpm: 126, saron: 0.36, bonang: 0, kompang: 1.3, pad: 0.06, short: true },
};

class Sound {
  constructor() {
    this.cfg = { music: 1, sfx: 2, mute: false };
    try { Object.assign(this.cfg, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { /* storage blocked */ }
    this.ctx = null; this.base = null; this.held = []; this.cur = undefined; this.timer = 0; this.last = {};
  }
  get mood() { return this.held.length ? this.held[this.held.length - 1] : this.base; }
  get on() { return !this.cfg.mute; }
  init() {
    const go = () => this.unlock();
    for (const ev of ["pointerdown", "keydown", "touchend"]) addEventListener(ev, go, { capture: true, passive: true });
    document.addEventListener("visibilitychange", () => {
      if (!this.ctx) return;
      if (document.hidden) { this.ctx.suspend().catch(() => {}); this.el?.pause(); } else if (this.on) { this.ctx.resume().catch(() => {}); this.themeOn = false; this.themeLevel = -1; }
    });
  }
  // the first tap or key press: start the audio (browsers refuse before one)
  unlock() {
    if (!this.on) return;
    if (!this.ctx && !this.build()) return;
    if (this.ctx.state !== "running" && !document.hidden) this.ctx.resume().catch(() => {});
    if (!this.timer) { this.next = this.ctx.currentTime + 0.15; this.step = 0; this.timer = setInterval(() => this.pump(), 40); }
  }
  build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try { this.ctx = new AC({ latencyHint: "interactive" }); } catch { return false; }
    const c = this.ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.25;
    comp.connect(c.destination);
    this.master = this.gain(1, comp);
    this.mus = this.gain(LEVELS.music[this.cfg.music] ?? 0.35, this.master);
    this.fx = this.gain(LEVELS.sfx[this.cfg.sfx] ?? 0.9, this.master);
    // a hall: generated reverb, sent to from both buses
    const len = Math.floor(c.sampleRate * 2.6), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    const verb = c.createConvolver(); verb.buffer = ir;
    const wet = this.gain(0.32, this.master); verb.connect(wet);
    this.musWet = this.gain(0.55, verb); this.mus.connect(this.musWet);
    this.fxWet = this.gain(0.25, verb); this.fx.connect(this.fxWet);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noiseBuf = n;
    return true;
  }
  save() { try { localStorage.setItem(KEY, JSON.stringify(this.cfg)); } catch { /* storage blocked */ } }
  // ---- settings
  setMute(m) {
    this.cfg.mute = !!m; this.save();
    if (m) { this.ctx?.suspend().catch(() => {}); this.el?.pause(); this.themeOn = false; this.themeLevel = -1; return; }
    this.unlock();
  }
  setLevel(kind, i) {
    this.cfg[kind] = i; this.save();
    const bus = kind === "music" ? this.mus : this.fx;
    if (bus) bus.gain.setTargetAtTime(LEVELS[kind][i] ?? 0, this.ctx.currentTime, 0.08);
    if (kind === "music") this.themeLevel = -1; // pump() fades the theme to the new level
    if (kind === "sfx" && i) this.play("note");
  }
  setMood(m) { this.base = m; }
  setTheme(p) { this.theme = THEMES[p] || null; }
  hold(m) { this.held.push(m); }
  release() { this.held.pop(); }

  // ---- building blocks
  gain(v, to) { const g = this.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  env(g, t, a, peak, d) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  osc(type, f, t, dur, to) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    o.connect(to); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  noise(t, dur, to, rate = 1) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.playbackRate.value = rate;
    s.connect(to); s.start(t, Math.random() * 1.2); s.stop(t + dur + 0.05); return s;
  }
  filter(type, f, q, to) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }
  pan(p, to) { if (!this.ctx.createStereoPanner) return to; const s = this.ctx.createStereoPanner(); s.pan.value = p; s.connect(to); return s; }

  // ---- instruments. t: when; f: pitch; v: loudness; to: the bus
  // saron: a bronze bar struck with a mallet, its twin tuned a hair apart so the two beat (ombak)
  saron(t, f, v, to = this.mus, dec = 1.6) {
    const g = this.gain(0, to); this.env(g, t, 0.004, v, dec);
    for (const [r, a] of [[1, 1], [1.004, 0.55], [2.76, 0.22], [5.4, 0.06]]) {
      const pg = this.gain(a, g); this.osc("sine", f * r, t, dec + 0.1, pg);
      if (r > 2) { pg.gain.setValueAtTime(a, t); pg.gain.exponentialRampToValueAtTime(0.001, t + dec * 0.35); }
    }
    const k = this.gain(0, this.filter("bandpass", 3200, 1.2, to)); this.env(k, t, 0.001, v * 0.5, 0.03); this.noise(t, 0.05, k);
  }
  // bonang, kenong, kempul: kettle gongs, a softer "ting" with a long hum
  kettle(t, f, v, to = this.mus, dec = 0.9) {
    const g = this.gain(0, to); this.env(g, t, 0.006, v, dec);
    for (const [r, a] of [[1, 1], [1.003, 0.6], [3.01, 0.12], [4.13, 0.05]]) this.osc("sine", f * r, t, dec + 0.1, this.gain(a, g));
  }
  // the gong ageng: a low hum with a slow beat, and a soft thud under it
  gong(t, v = 0.5, to = this.mus, f = 73.4) {
    const g = this.gain(0, to); this.env(g, t, 0.03, v, 5.5);
    for (const [r, a] of [[1, 1], [1.011, 0.8], [2.03, 0.25], [2.97, 0.12]]) {
      const pg = this.gain(a, g), o = this.osc("sine", f * r, t, 5.6, pg);
      o.frequency.exponentialRampToValueAtTime(f * r * 0.985, t + 3);
      if (r > 2) { pg.gain.setValueAtTime(a, t); pg.gain.exponentialRampToValueAtTime(0.001, t + 2); }
    }
    const th = this.gain(0, this.filter("lowpass", 180, 0.7, to)); this.env(th, t, 0.005, v * 0.9, 0.4); this.noise(t, 0.5, th);
  }
  // kompang: the frame drum of every Malay procession. "dum" in the middle, "tak" on the rim
  dum(t, v, to = this.mus, p = 0) {
    const out = this.pan(p, to), g = this.gain(0, out); this.env(g, t, 0.002, v, 0.28);
    const o = this.osc("sine", 190, t, 0.32, g); o.frequency.exponentialRampToValueAtTime(78, t + 0.12);
    const n = this.gain(0, this.filter("lowpass", 900, 0.8, out)); this.env(n, t, 0.001, v * 0.6, 0.06); this.noise(t, 0.08, n);
  }
  tak(t, v, to = this.mus, p = 0) {
    const out = this.pan(p, to);
    const n = this.gain(0, this.filter("bandpass", rnd(1700, 2100), 1.4, out)); this.env(n, t, 0.001, v, 0.07); this.noise(t, 0.09, n);
    const g = this.gain(0, out); this.env(g, t, 0.001, v * 0.35, 0.04); this.osc("triangle", 430, t, 0.06, g);
  }
  // suling: a bamboo flute, breathy, with a late vibrato
  flute(t, f, dur, v, to = this.mus) {
    const g = this.gain(0, to);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.09); g.gain.setValueAtTime(v, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const o = this.osc("triangle", f * 0.97, t, dur, g), o2 = this.osc("sine", f * 2, t, dur, this.gain(0.12, g));
    o.frequency.exponentialRampToValueAtTime(f, t + 0.08); o2.frequency.setValueAtTime(f * 2, t + 0.08);
    const lfo = this.ctx.createOscillator(), dep = this.gain(0, null); lfo.frequency.value = 5.2; lfo.connect(dep); dep.connect(o.frequency);
    dep.gain.setValueAtTime(0, t); dep.gain.linearRampToValueAtTime(f * 0.008, t + Math.min(0.6, dur * 0.6)); lfo.start(t); lfo.stop(t + dur + 0.05);
    const b = this.gain(0, this.filter("bandpass", f * 3, 2, to)); this.env(b, t, 0.05, v * 0.35, dur); this.noise(t, dur, b);
  }
  // a held drone under the cycle
  pad(t, freqs, dur, v, bright = 700) {
    const lp = this.filter("lowpass", bright, 0.5, this.mus), g = this.gain(0, lp);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(2.5, dur * 0.3)); g.gain.setValueAtTime(v, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
    for (const f of freqs) for (const det of [-6, 6]) { const o = this.osc("sawtooth", f, t, dur + 0.7, this.gain(0.5, g)); o.detune.value = det; }
    this.padNode = g;
  }
  // a rally horn, the kind blown at ceramah and on counting night
  horn(t, f, dur, v, p = 0) {
    const out = this.pan(p, this.fx), lp = this.filter("lowpass", 1500, 2, out), g = this.gain(0, lp);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.setValueAtTime(v * 0.85, t + dur - 0.08); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const o = this.osc("sawtooth", f * 0.94, t, dur, g); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    this.osc("square", f * 1.005, t, dur, this.gain(0.3, g));
  }
  // a crowd: band-limited noise that swells and falls
  crowd(t, dur, v, f = 900, p = 0) {
    const out = this.pan(p, this.fx), bp = this.filter("bandpass", f, 0.6, out), g = this.gain(0, bp);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    this.noise(t, dur, g, 0.8);
    // voices in it: short shouts at random pitches
    for (let i = 0; i < Math.round(dur * 5); i++) {
      const s = t + rnd(0.05, dur * 0.8), sg = this.gain(0, this.filter("bandpass", rnd(500, 1100), 6, out));
      this.env(sg, s, 0.04, v * 0.5, rnd(0.15, 0.35)); this.noise(s, 0.4, sg, rnd(0.6, 1.1));
    }
  }
  whistle(t, v) { const g = this.gain(0, this.fx); this.env(g, t, 0.02, v, 0.4); const o = this.osc("sine", 2100, t, 0.45, g); o.frequency.linearRampToValueAtTime(2700, t + 0.12); o.frequency.linearRampToValueAtTime(2300, t + 0.4); }

  // ---- the music: a step is an eighth note; a cycle (gongan) is 16 beats
  pump() {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05; // after a pause
    const level = LEVELS.music[this.cfg.music] ?? 0;
    const theme = this.theme && level > 0 && !this.held.length && (this.base === "calm" || this.base === "campaign") ? this.theme : null;
    this.themeTo(theme, level);
    while (this.next < c.currentTime + 0.2) {
      const m = theme ? null : this.mood;
      if (m !== this.cur) this.enter(m);
      const M = MOODS[m], t = this.next;
      if (M && (LEVELS.music[this.cfg.music] ?? 0) > 0) this.beat(M, this.step, t);
      this.next += 60 / (M ? M.bpm : 80) / 2; this.step++;
    }
  }
  // ---- a recorded theme: fetched once into a blob (seekable everywhere, works offline from the cache),
  // played through its own gain so it fades in and out under the game
  themeTo(src, level) {
    const c = this.ctx, want = src ? level * THEME_GAIN : 0;
    if (src && src !== this.themeSrc) {
      this.themeSrc = src; this.themeOn = false;
      if (this.el) { this.el.pause(); this.el = null; }
      fetch(src).then((r) => r.ok ? r.blob() : null).then((b) => {
        if (!b || this.themeSrc !== src) return;
        const el = new Audio(URL.createObjectURL(b)); el.loop = true; el.preload = "auto";
        this.themeGain ??= this.gain(0, this.master);
        c.createMediaElementSource(el).connect(this.themeGain);
        this.el = el;
      }).catch(() => {});
    }
    const on = !!(src && this.el);
    if (on === this.themeOn && Math.abs(this.themeLevel - want) < 1e-3) return;
    this.themeOn = on; this.themeLevel = want;
    if (!this.themeGain) return;
    const g = this.themeGain.gain, t = c.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
    if (on) {
      clearTimeout(this.themeStop);
      this.el.play().catch(() => { this.themeOn = false; });
      g.linearRampToValueAtTime(want, t + 2.5);
    } else {
      g.linearRampToValueAtTime(0.0001, t + 1.2);
      const el = this.el; clearTimeout(this.themeStop);
      if (el) this.themeStop = setTimeout(() => { if (!this.themeOn) el.pause(); }, 1400);
    }
  }
  enter(m) {
    this.cur = m; this.step = 0; this.cycle = 0; this.form = null;
    if (this.padNode) { const g = this.padNode, t = this.ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + 0.8); this.padNode = null; }
  }
  // a core melody of 16 beats: a walk over the scale that comes to rest on the gong tone
  balungan() {
    const b = []; let k = pick([2, 3, 4]);
    for (let i = 0; i < 16; i++) {
      if (i === 15) k = pick([0, 5]); else if (i === 7) k = pick([2, 3]); else if (i % 2 === 1) k = Math.max(0, Math.min(7, k + pick([-2, -1, -1, 1, 1, 2])));
      b.push(k);
    }
    return b;
  }
  beat(M, i, t) {
    const sp = 60 / M.bpm, s = i % 32, beat = s >> 1, on = s % 2 === 0;
    if (s === 0) {
      // a new cycle: the form is A A B A, so a tune comes back before it changes
      if (!this.form || this.cycle % 4 === 0) this.form = { A: this.balungan(), B: this.balungan() };
      this.bal = this.cycle % 4 === 2 ? this.form.B : this.form.A;
      if (M.short) this.bal = this.bal.slice(0, 4).concat(this.bal.slice(0, 4), this.bal.slice(8, 12), this.bal.slice(0, 4));
      const root = M.pulse ? BASE / 4 : BASE / 2;
      this.pad(t, M.pulse ? [root, root * SL(1)] : [root, root * SL(3)], sp * 16, M.pad, M.pulse ? 380 : 650);
      this.cycle++;
    }
    const b = this.bal, f = (k, o = 2) => BASE * o * SL(k), h = () => rnd(-0.006, 0.006);
    if (on) {
      if (M.saron) this.saron(t + h(), f(b[beat]), M.saron * rnd(0.85, 1.05));
      if (beat === 15) { this.gong(t, M.pulse ? 0.55 : 0.45); }
      else if (beat % 4 === 3) this.kettle(t, f(b[beat], 1), 0.22, this.mus, 2.2); // kenong
      else if (beat % 4 === 1 && beat > 1 && !M.short) this.kettle(t, f(b[beat], 0.5), 0.2, this.mus, 1.6); // kempul
    }
    // the bonang runs ahead: on the off-beat it already plays the next note, an octave up
    if (M.bonang && this.cycle > 1) {
      const k = on ? b[beat] : b[(beat + 1) % 16];
      this.kettle(t + h(), f(k, 4), M.bonang * (on ? 1 : 0.75) * rnd(0.8, 1), this.mus, 0.7);
    }
    if (M.bonang && M.pulse && on && beat % 4 === 2 && Math.random() < 0.5) this.kettle(t, f(pick([0, 1, 3, 5]), 4), 0.12, this.mus, 1.4);
    // the suling enters in the second and fourth cycles, a few long notes over the melody
    if (M.flute && on && this.cycle % 2 === 0 && beat % 2 === 0 && beat < 14 && Math.random() < 0.3) {
      const len = pick([2, 3, 4]), k = b[Math.min(15, beat + len)];
      this.flute(t, f(k, 4), sp * len * 0.95, 0.07);
    }
    if (M.kompang) {
      // two kompang groups interlock: the first plays dum . tak . dum dum tak ., the second ticks the off-beats
      const v = M.kompang, A = "d.t.ddt.", x = A[s % 8];
      if (this.cycle > 1 || beat >= 8) {
        if (x === "d") this.dum(t + h(), 0.3 * v, this.mus, -0.25); else if (x === "t") this.tak(t + h(), 0.22 * v, this.mus, -0.25);
        if (!on) this.tak(t + h(), 0.1 * v, this.mus, 0.3);
      }
    }
    if (M.pulse) {
      // a heartbeat, and a clock ticking under it
      if (s % 4 === 0) this.dum(t, 0.22); else if (s % 4 === 1) this.dum(t, 0.13);
      this.tak(t, 0.035, this.mus, 0.2);
    }
  }

  // ---- sound effects
  play(name, o = {}) {
    if (!this.on || !this.ctx || this.ctx.state !== "running" || !(LEVELS.sfx[this.cfg.sfx] > 0)) return;
    const gap = FX_GAP[name] ?? 0.03, now = this.ctx.currentTime;
    if (now - (this.last[name] ?? -9) < gap) return;
    this.last[name] = now;
    FX[name]?.call(this, now + 0.01, o);
  }
  // a fight on the battle stage: horns and crowds while the columns march, drums at the clash
  fight({ speed = 1 } = {}) {
    if (!this.on || !this.ctx || this.ctx.state !== "running" || !(LEVELS.sfx[this.cfg.sfx] > 0)) return;
    const t = this.ctx.currentTime + 0.02, TM = 1 / speed, TC = 1.5 / speed;
    this.horn(t, 233, 0.45, 0.16, -0.5); this.horn(t + 0.3, 277, 0.4, 0.13, 0.5); this.horn(t + 0.62, 233, 0.6, 0.15, -0.4);
    this.crowd(t, TM + TC + 0.4, 0.22, 800, -0.3); this.crowd(t + 0.2, TM + TC + 0.2, 0.18, 1000, 0.3);
    const n = Math.max(4, Math.round(TC * 6));
    for (let k = 0; k < n; k++) { const s = t + TM + (k * TC) / n; this.dum(s, 0.3 + 0.3 * (k / n), this.fx, k % 2 ? 0.35 : -0.35); if (k % 2) this.tak(s + TC / n / 2, 0.15, this.fx); }
  }
}
// the least time between two of the same effect
const FX_GAP = { click: 0.05, tick: 0.035, pop: 0.06, page: 0.15, ev_flood: 1, ev_boom: 1, ev_scandal: 1, ev_highway: 1, ev_protest: 1 };
const FX = {
  click(t) { this.tak(t, 0.08, this.fx); },
  page(t) { const g = this.gain(0, this.filter("bandpass", 1400, 0.8, this.fx)); this.env(g, t, 0.05, 0.1, 0.16); this.noise(t, 0.25, g, 1.4); },
  note(t) { this.kettle(t, BASE * 4 * SL(3), 0.16, this.fx, 0.6); this.kettle(t + 0.09, BASE * 4 * SL(5), 0.14, this.fx, 0.9); },
  bad(t) { this.kettle(t, BASE * SL(1), 0.3, this.fx, 0.5); this.kettle(t + 0.13, BASE * 0.5 * SL(4), 0.3, this.fx, 0.7); },
  month(t) { this.gong(t, 0.55, this.fx); this.kettle(t + 0.02, BASE * SL(3), 0.16, this.fx, 2); },
  march(t) { for (let k = 0; k < 7; k++) { const s = t + k * (0.16 - k * 0.008); this.dum(s, 0.16 + k * 0.03, this.fx, k % 2 ? 0.3 : -0.3); if (k > 2) this.tak(s + 0.07, 0.1, this.fx); } },
  // seats change hands: a run up the scale
  flip(t) { [0, 1, 2, 3, 5].forEach((k, i) => this.saron(t + i * 0.06, BASE * 2 * SL(k + 2), 0.18, this.fx, 0.9)); },
  cheer(t) {
    this.crowd(t, 2.4, 0.42, 950); this.whistle(t + 0.25, 0.08); this.whistle(t + 0.7, 0.06);
    [0, 2, 5].forEach((k, i) => this.saron(t + 0.05 + i * 0.1, BASE * 2 * SL(k + 3), 0.22, this.fx, 1.4));
  },
  groan(t) {
    const g = this.gain(0, this.filter("lowpass", 520, 0.7, this.fx)); this.env(g, t, 0.15, 0.25, 1.2); this.noise(t, 1.4, g, 0.6);
    [4, 2, 0].forEach((k, i) => this.kettle(t + i * 0.22, BASE * SL(k), 0.22, this.fx, 1));
  },
  // a seat declared on counting night; higher when it changes hands
  tick(t, { gain = false } = {}) {
    const k = gain ? pick([5, 6, 7]) : pick([0, 1, 2, 3]);
    this.kettle(t, BASE * 4 * SL(k), gain ? 0.13 : 0.07, this.fx, gain ? 0.6 : 0.25);
  },
  fanfare(t) {
    this.gong(t, 0.6, this.fx);
    [[233, 0], [294, 0.18], [349, 0.36], [466, 0.54]].forEach(([f, d]) => this.horn(t + d, f, 0.5, 0.1, d * 1.2 - 0.3));
    [0, 1, 2, 3, 5, 7].forEach((k, i) => this.saron(t + 0.6 + i * 0.09, BASE * 2 * SL(k), 0.22, this.fx, 1.6));
    FX.cheer.call(this, t + 0.5);
  },
  sad(t) { this.gong(t, 0.45, this.fx); [5, 3, 2, 0].forEach((k, i) => this.saron(t + 0.3 + i * 0.32, BASE * 2 * SL(k), 0.2, this.fx, 1.8)); },
  // fireworks: a thump and a crackle
  pop(t) {
    const g = this.gain(0, this.filter("lowpass", 1000, 0.7, this.fx)); this.env(g, t, 0.002, 0.3, 0.3); this.noise(t, 0.35, g, 0.7);
    for (let k = 0; k < 10; k++) { const s = t + rnd(0.15, 0.7), c = this.gain(0, this.filter("highpass", 4000, 0.7, this.fx)); this.env(c, s, 0.001, rnd(0.04, 0.1), 0.02); this.noise(s, 0.03, c); }
  },
  // monthly events, timed to their scenes (3.6 s at normal speed)
  ev_flood(t, { speed = 1 } = {}) {
    const D = 3.6 / speed, g = this.gain(0, this.filter("highpass", 900, 0.5, this.fx));
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.4); g.gain.setValueAtTime(0.16, t + D - 0.4); g.gain.linearRampToValueAtTime(0.0001, t + D + 0.6);
    this.noise(t, D + 0.7, g, 1.3); this.noise(t, D + 0.7, this.gain(0.6, g), 0.9);
    for (const at of [0.22, 0.68]) {
      const s = t + at * D, crack = this.gain(0, this.filter("highpass", 1500, 0.7, this.fx)); this.env(crack, s, 0.002, 0.3, 0.12); this.noise(s, 0.15, crack);
      const rum = this.gain(0, this.filter("lowpass", 160, 0.8, this.fx)); rum.gain.setValueAtTime(0.0001, s); rum.gain.linearRampToValueAtTime(0.75, s + 0.08); rum.gain.exponentialRampToValueAtTime(0.0001, s + 2.2); this.noise(s, 2.3, rum, 0.5);
    }
  },
  ev_boom(t, { speed = 1 } = {}) {
    const D = 3.6 / speed;
    [0, 1, 2, 3, 5, 6, 7].forEach((k, i) => this.saron(t + 0.25 + i * 0.22 / speed, BASE * 2 * SL(k), 0.15, this.fx, 1.2));
    for (let i = 0; i < 14; i++) {
      const s = t + D * rnd(0.38, 0.95), f = rnd(2400, 3600), g = this.gain(0, this.fx);
      this.env(g, s, 0.001, 0.07, 0.18); this.osc("triangle", f, s, 0.2, g); this.osc("sine", f * 1.52, s, 0.15, this.gain(0.5, g));
    }
  },
  ev_scandal(t, { speed = 1 } = {}) {
    const D = 3.6 / speed;
    this.kettle(t, BASE * 0.5 * SL(1), 0.35, this.fx, 2.2); this.kettle(t + 0.05, BASE * 0.5 * SL(2) * 1.03, 0.25, this.fx, 2.2);
    const whoosh = this.gain(0, this.filter("bandpass", 900, 0.9, this.fx)); this.env(whoosh, t, 0.4 * D / 3.6, 0.2, 0.3); this.noise(t, 1, whoosh, 1.2);
    for (let i = 0; i < 9; i++) { const s = t + D * rnd(0.05, 0.95); for (const d of [0, 0.045]) { const c = this.gain(0, this.filter("bandpass", 3800, 1.2, this.fx)); this.env(c, s + d, 0.001, 0.12, 0.03); this.noise(s + d, 0.05, c); } }
    const st = t + 0.53 * D; this.dum(st, 0.5, this.fx); const thud = this.gain(0, this.filter("lowpass", 1200, 0.7, this.fx)); this.env(thud, st, 0.001, 0.35, 0.1); this.noise(st, 0.12, thud);
  },
  ev_highway(t, { speed = 1 } = {}) {
    const D = 3.6 / speed, cut = t + 0.34 * D;
    for (const d of [0, 0.07]) { const c = this.gain(0, this.filter("highpass", 5000, 0.8, this.fx)); this.env(c, cut + d, 0.001, 0.22, 0.05); this.noise(cut + d, 0.06, c, 1.6); }
    this.crowd(cut + 0.05, 2.4, 0.3, 1000); this.whistle(cut + 0.3, 0.07);
    [0, 2, 3, 5].forEach((k, i) => this.saron(cut + 0.1 + i * 0.1, BASE * 2 * SL(k + 2), 0.18, this.fx, 1.2));
    for (let i = 0; i < 4; i++) {
      const s = t + (0.55 + i * 0.1) * D, g = this.gain(0, this.filter("bandpass", 500, 1, this.pan(i % 2 ? 0.5 : -0.5, this.fx)));
      g.gain.setValueAtTime(0.0001, s); g.gain.linearRampToValueAtTime(0.22, s + 0.6); g.gain.exponentialRampToValueAtTime(0.0001, s + 1); this.noise(s, 1.05, g, 0.7);
    }
  },
  ev_protest(t, { speed = 1 } = {}) {
    const D = 3.6 / speed, beat = 0.42 / speed;
    this.crowd(t, D + 0.6, 0.2, 750);
    for (let k = 0; t + k * beat < t + D; k++) {
      const s = t + k * beat;
      if (k % 2 === 0) this.dum(s, 0.35, this.fx); else this.tak(s, 0.2, this.fx);
      if (k % 4 === 1 || k % 4 === 2) { const v = this.gain(0, this.filter("bandpass", 650, 2.2, this.fx)); this.env(v, s, 0.03, 0.4, 0.22); this.noise(s, 0.3, v, 0.8); }
    }
  },
  stamp(t) { this.dum(t, 0.35, this.fx); const g = this.gain(0, this.filter("lowpass", 1400, 0.7, this.fx)); this.env(g, t, 0.001, 0.25, 0.08); this.noise(t, 0.1, g); },
};

export const sound = new Sound();
export const SOUND_LEVELS = LEVELS;
