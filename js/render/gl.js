// WebGL decoration. Terrain draws under the seat map: an animated sea with shallow water and surf
// along the real coastline, and the seat colours lit by a relief model of the peninsula's ranges.
// Sparks draws over everything: sparks, confetti, dust and fireworks. Both are optional: without
// WebGL, or with Simple graphics, the 2D map in map.js draws the sea and land itself.
import { project } from "../data.js";

function compile(gl, vs, fs) {
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || "shader");
    gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link");
  const u = {}, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(prog, i); u[a.name] = gl.getUniformLocation(prog, a.name); }
  return { prog, u };
}
const PREC = "#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n";

// ---------------------------------------------------------------- relief model
// The main ranges as ridgelines [height, half-width in degrees, [lon, lat]...]: enough to put
// Cameron Highlands, Gunung Tahan and the Bintang range where a Malaysian expects them.
const RIDGES = [
  [1.0, 0.2, [[101.05, 6.2], [101.2, 5.7], [101.35, 5.1], [101.4, 4.7], [101.45, 4.45], [101.6, 4.05], [101.75, 3.6], [101.85, 3.3], [102.0, 3.0], [102.15, 2.7]]], // Titiwangsa
  [0.55, 0.1, [[100.65, 5.9], [100.8, 5.4], [100.9, 5.0], [100.95, 4.7]]],   // Bintang
  [0.35, 0.08, [[101.0, 4.85], [101.02, 4.45]]],                            // Keledang
  [0.9, 0.22, [[101.9, 5.2], [102.15, 4.85], [102.25, 4.62], [102.55, 4.35]]], // Tahan
  [0.5, 0.18, [[102.35, 5.6], [102.6, 5.2], [102.85, 4.75], [103.0, 4.4]]],  // Terengganu highlands
  [0.6, 0.1, [[101.95, 4.05], [102.05, 3.7]]],                              // Benom
  [0.4, 0.14, [[100.45, 6.5], [100.75, 6.35], [101.0, 6.1]]],               // Kedah–Thai border hills
  [0.45, 0.06, [[100.43, 5.79]]],                                           // Gunung Jerai
  [0.4, 0.05, [[99.82, 6.38], [99.9, 6.36]]],                               // Langkawi
  [0.3, 0.04, [[100.25, 5.43]]],                                            // Penang Hill
  [0.45, 0.07, [[102.6, 2.37]]],                                            // Gunung Ledang
  [0.22, 0.22, [[102.9, 2.5], [103.3, 2.2], [103.6, 1.95]]],                // Johor hills
  [0.3, 0.06, [[103.53, 2.05]]],                                            // Gunung Belumut
  [0.25, 0.2, [[102.8, 3.9], [103.1, 3.5], [103.2, 3.0]]],                  // Pahang hills
].map(([h, w, line]) => ({ h, w: w * 0.85, pts: line.map(([lon, lat]) => project(lon, lat)) }));

function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, oct) { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * (vnoise(x, y) - 0.5); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; a *= 0.5; } return s; }

// Chamfer distance (in cells) from every cell to the nearest cell where src is set.
function distance(src, W, H) {
  const D = new Float32Array(W * H), INF = 1e9, R2 = Math.SQRT2;
  for (let i = 0; i < W * H; i++) D[i] = src[i] ? 0 : INF;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; let d = D[i];
    if (x > 0) d = Math.min(d, D[i - 1] + 1);
    if (y > 0) { d = Math.min(d, D[i - W] + 1); if (x > 0) d = Math.min(d, D[i - W - 1] + R2); if (x < W - 1) d = Math.min(d, D[i - W + 1] + R2); }
    D[i] = d;
  }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
    const i = y * W + x; let d = D[i];
    if (x < W - 1) d = Math.min(d, D[i + 1] + 1);
    if (y < H - 1) { d = Math.min(d, D[i + W] + 1); if (x < W - 1) d = Math.min(d, D[i + W + 1] + R2); if (x > 0) d = Math.min(d, D[i + W - 1] + R2); }
    D[i] = d;
  }
  return D;
}
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

// Builds two textures' worth of data for a map: coast (distance inland and out to sea) at full
// resolution, relief (hill shade and height) at half resolution.
export function buildTerrain(geo) {
  const pad = 0.8, [x0, y0, x1, y1] = geo.bounds;
  const B = [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  const W = 1024, H = Math.round((W * (B[3] - B[1])) / (B[2] - B[0])), cell = (B[2] - B[0]) / W;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.setTransform(1 / cell, 0, 0, 1 / cell, -B[0] / cell, -B[1] / cell);
  g.fillStyle = "#fff"; g.fill(geo.landPath);
  const px = g.getImageData(0, 0, W, H).data, land = new Uint8Array(W * H), sea = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) { land[i] = px[i * 4 + 3] > 127 ? 1 : 0; sea[i] = 1 - land[i]; }
  const dOut = distance(land, W, H), dIn = distance(sea, W, H);
  const coast = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    coast[i * 4] = Math.min(255, Math.round((dIn[i] * cell / 0.6) * 255));
    coast[i * 4 + 1] = Math.min(255, Math.round((dOut[i] * cell / 1.0) * 255));
    coast[i * 4 + 3] = 255;
  }
  // relief at half resolution
  const w = W / 2, h = Math.floor(H / 2), c2 = cell * 2, hgt = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fi = (y * 2) * W + x * 2, din = dIn[fi] * cell;
    if (din <= 0) continue;
    const wx = B[0] + (x + 0.5) * c2, wy = B[1] + (y + 0.5) * c2;
    let r = 0;
    for (const R of RIDGES) {
      let d = Infinity;
      if (R.pts.length === 1) d = Math.hypot(wx - R.pts[0][0], wy - R.pts[0][1]);
      else for (let k = 1; k < R.pts.length; k++) d = Math.min(d, segDist(wx, wy, R.pts[k - 1][0], R.pts[k - 1][1], R.pts[k][0], R.pts[k][1]));
      if (d < R.w * 3) r = Math.max(r, R.h * Math.exp(-(d / R.w) * (d / R.w)));
    }
    const rough = fbm(wx * 7, wy * 7, 4), crag = 1 - Math.abs(fbm(wx * 13 + 5, wy * 13, 3) * 2);
    const inland = Math.min(1, din / 0.25);
    hgt[y * w + x] = Math.max(0, r * (0.72 + rough * 1.1) * (0.8 + 0.3 * crag) + 0.09 * inland * (0.5 + rough * 2)) * Math.min(1, din / 0.05);
  }
  const relief = new Uint8Array(w * h * 4), Z = 9, L = [-0.62, -0.55, 0.56], flat = L[2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    const hx = (hgt[y * w + Math.min(w - 1, x + 1)] - hgt[y * w + Math.max(0, x - 1)]) / (2 * c2);
    const hy = (hgt[Math.min(h - 1, y + 1) * w + x] - hgt[Math.max(0, y - 1) * w + x]) / (2 * c2);
    const nx = -hx * Z * 0.01, ny = -hy * Z * 0.01, nl = Math.hypot(nx, ny, 1);
    const lit = (nx * L[0] + ny * L[1] + L[2]) / nl - flat;
    relief[i * 4] = Math.max(0, Math.min(255, Math.round(128 + lit * 190)));
    relief[i * 4 + 1] = Math.min(255, Math.round(hgt[i] * 200));
    relief[i * 4 + 3] = 255;
  }
  return { bounds: B, coast: { w: W, h: H, data: coast }, relief: { w, h, data: relief } };
}

// ---------------------------------------------------------------- terrain layer
const QUAD_VS = "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }";
const TERRAIN_FS = PREC + `
uniform sampler2D uLand, uCoast, uRelief;
uniform vec2 uRes, uView;
uniform vec3 uCam;
uniform vec4 uB;
uniform float uTime, uHasTerr;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), u.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), u.x), u.y); }
// octaves smaller than a few pixels fade out, so nothing shimmers when zoomed out (px: pixels per cell)
float fbm(vec2 p, float px){ float a = .5, s = 0.;
  for (int i = 0; i < 4; i++){ s += a * smoothstep(1.5, 5., px) * (noise(p) - .5); p = p * 2.03 + 17.1; a *= .5; px /= 2.03; }
  return s; }
// sharp-crested noise for hills: two octaves of 1 - |2n - 1|
float ridged(vec2 p){ float a = 1. - abs(2. * noise(p) - 1.), b = noise(p * 2.3 + 9.3), c = noise(p * .45 + 3.1); return a * a * .45 + b * .2 + c * .35; }
void main(){
  vec2 frag = gl_FragCoord.xy;
  vec2 css = vec2(frag.x, uRes.y - frag.y) * (uView.x / uRes.x);
  vec2 w = (css - .5 * uView) / uCam.z + uCam.xy;
  float k = uCam.z, t = uTime;
  vec2 tuv = (w - uB.xy) / (uB.zw - uB.xy);
  float inside = step(0., tuv.x) * step(tuv.x, 1.) * step(0., tuv.y) * step(tuv.y, 1.) * uHasTerr;
  vec4 C = mix(vec4(0., 1., 0., 1.), texture2D(uCoast, tuv), inside);
  vec4 R = mix(vec4(.5, 0., 0., 1.), texture2D(uRelief, tuv), inside);
  float dOut = C.g;                       // degrees out to sea / 1
  // sea: shallow turquoise over the shelf, deep blue offshore, rolling waves and glints
  vec3 sea = mix(vec3(.17, .52, .63), vec3(.09, .33, .51), smoothstep(0., .14, dOut));
  sea = mix(sea, vec3(.045, .16, .29), smoothstep(.12, .7, dOut));
  vec2 q = w * 22.; float px = k / 22.;
  float wv = fbm(q + vec2(t * .32, t * .1), px) + .6 * fbm(q * 1.7 - vec2(t * .2, -t * .27), px * 1.7);
  sea *= 1. + wv * .38;
  float glint = smoothstep(.15, .26, wv) * smoothstep(.35, .8, noise(q * .25 + t * .07));
  sea += vec3(.6, .7, .75) * glint * .28 * smoothstep(10., 30., px);
  // surf rolling in to the shore, and a bright rim at the waterline
  float band = .5 + .5 * sin(dOut * 380. - t * 2.2 + noise(w * 40.) * 5.);
  float surf = (1. - smoothstep(0., .03, dOut)) * band * smoothstep(140., 700., k) * .55;
  float rim = 1. - smoothstep(0., 2.5 / k + .002, dOut);
  sea = mix(sea, vec3(.82, .93, .95), clamp(surf + rim * .55, 0., 1.) * inside);
  // land: the seat colours from the 2D map, lit by the relief model. Close up, the hills get finer
  // ridges, shaded from their slope; the plains stay flat so the seat colours read cleanly.
  vec4 L = texture2D(uLand, frag / uRes);
  float hills = smoothstep(.03, .3, R.g), fine = 0.;
  if (hills > 0. && k > 300.) {
    vec2 hp = w * 34.; float e = .3;
    float h0 = ridged(hp), hx = ridged(hp + vec2(e, 0.)), hy = ridged(hp + vec2(0., e));
    vec3 n = normalize(vec3((h0 - hx) * 1.5, (h0 - hy) * 1.5, 1.));
    fine = (dot(n, normalize(vec3(-.62, -.55, .56))) - .56) * hills * smoothstep(300., 1100., k);
  }
  float coarse = (R.r - .5) * mix(1.3, .75, smoothstep(400., 1500., k));
  vec3 land = L.rgb * (1. + coarse + fine * .4) + vec3(1., .96, .86) * R.g * .06;
  vec3 col = mix(sea, land, L.a);
  // slow cloud shadows; wisps of cloud over open sea when zoomed out
  float cl = fbm(w * .7 + vec2(t * .012, t * .005), k * .7);
  col *= 1. - .05 * smoothstep(.05, .3, cl);
  col = mix(col, vec3(.9, .94, 1.), smoothstep(.1, .4, cl) * (1. - smoothstep(200., 700., k)) * (1. - L.a) * smoothstep(.05, .25, dOut) * .22);
  vec2 v = css / uView - .5;
  col *= 1. - .42 * dot(v, v);
  gl_FragColor = vec4(col, 1.);
}`;

export class Terrain {
  constructor(canvas) {
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl");
    this.canvas = canvas; this.gl = gl;
    this.p = compile(gl, QUAD_VS, TERRAIN_FS);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.p.prog, "p");
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0])); return t; };
    this.tLand = tex(); this.tCoast = tex(); this.tRelief = tex();
    this.hasTerr = 0; this.bounds = [0, 0, 1, 1]; this.last = 0; this.lost = false;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; this.onLost?.(); });
  }
  setGeo(geo) {
    this.hasTerr = 0; this.geo = geo;
    const build = () => {
      if (this.geo !== geo || this.lost) return;
      const T = buildTerrain(geo), gl = this.gl;
      for (const [t, d] of [[this.tCoast, T.coast], [this.tRelief, T.relief]]) {
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, d.w, d.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d.data);
      }
      this.bounds = T.bounds; this.hasTerr = 1; this.stale = true;
    };
    (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(build, { timeout: 600 });
  }
  resize(w, h) {
    // the sea is soft and the borders are drawn crisp by the 2D map above, so one pixel per CSS pixel is plenty
    const s = Math.min(window.devicePixelRatio || 1, 1);
    this.canvas.width = Math.max(1, Math.round(w * s)); this.canvas.height = Math.max(1, Math.round(h * s));
    this.stale = true;
  }
  // Called every animation frame by the map. Redraws when the land changed, else ~30 times a second while animating.
  frame(now, view) {
    if (this.lost) return;
    const fresh = view.landFresh;
    // the sea moves at ~30 fps on the map, and at ~4 fps while a full screen (title, choosing an election or a
    // party) covers it, which spares phones most of the work while the page is first read and tapped
    if (!fresh && !this.stale && !(view.speed > 0 && now - this.last > (view.covered ? 250 : 33))) return;
    const gl = this.gl;
    if (fresh) {
      gl.bindTexture(gl.TEXTURE_2D, this.tLand);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, view.land);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      view.landFresh = false;
    }
    this.last = now; this.stale = false;
    const { u, prog } = this.p, c = this.canvas;
    gl.viewport(0, 0, c.width, c.height);
    gl.useProgram(prog);
    [[this.tLand, "uLand"], [this.tCoast, "uCoast"], [this.tRelief, "uRelief"]].forEach(([t, n], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[n], i); });
    gl.uniform2f(u.uRes, c.width, c.height);
    gl.uniform2f(u.uView, view.w, view.h);
    gl.uniform3f(u.uCam, view.cam.x, view.cam.y, view.cam.k);
    gl.uniform4f(u.uB, ...this.bounds);
    gl.uniform1f(u.uTime, (now / 1000) % 3600);
    gl.uniform1f(u.uHasTerr, this.hasTerr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// ---------------------------------------------------------------- particles
const SPARK_VS = `
attribute vec2 aPos; attribute float aSize; attribute vec4 aCol; attribute vec3 aShape;
uniform vec2 uView; uniform float uDpr;
varying vec4 vCol; varying vec3 vShape;
void main(){ gl_Position = vec4(aPos.x / uView.x * 2. - 1., 1. - aPos.y / uView.y * 2., 0., 1.);
  gl_PointSize = aSize * uDpr * (aShape.x < .5 ? 2.6 : 1.); vCol = aCol; vShape = aShape; }`;
const SPARK_FS = PREC + `
varying vec4 vCol; varying vec3 vShape;   // shape: kind (0 light, 1 confetti, 2 smoke), angle, squash
void main(){
  vec2 p = gl_PointCoord * 2. - 1.;
  if (vShape.x < .5) {            // light: additive (alpha 0 in premultiplied blending)
    float r = dot(p, p); float halo = exp(-r * 6.) * .55, core = exp(-r * 70.);
    float a = (halo + core * 1.4) * vCol.a;
    gl_FragColor = vec4(vCol.rgb * a * 1.5 + vec3(core * core * vCol.a * .9), 0.);
  } else if (vShape.x < 1.5) {    // confetti: a turning paper rectangle
    float c = cos(vShape.y), s = sin(vShape.y); vec2 r = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    float inside = step(abs(r.x), .9) * step(abs(r.y), .45 * vShape.z + .05);
    float a = inside * vCol.a; gl_FragColor = vec4(vCol.rgb * a, a);
  } else {                        // smoke and dust: soft and dark-ish
    float a = smoothstep(1., 0., length(p)) * vCol.a; gl_FragColor = vec4(vCol.rgb * a, a);
  }
}`;
const STRIDE = 10;
// "#rrggbb" or "rgb(r,g,b)" to 0..1 channels (gold when unreadable)
const hexRGB = (h) => {
  const c = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(h || "");
  if (c) return [c[1] / 255, c[2] / 255, c[3] / 255];
  const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0xecd08e;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const rnd = (a, b) => a + Math.random() * (b - a);

export class Sparks {
  constructor(canvas) {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error("no webgl");
    this.canvas = canvas; this.gl = gl; this.list = []; this.running = false; this.max = 2600;
    this.p = compile(gl, SPARK_VS, SPARK_FS);
    this.buf = gl.createBuffer();
    this.data = new Float32Array(this.max * STRIDE);
    const P = this.p.prog, F = 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (const [n, size, off] of [["aPos", 2, 0], ["aSize", 1, 2], ["aCol", 4, 3], ["aShape", 3, 7]]) {
      const l = gl.getAttribLocation(P, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE * F, off * F);
    }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.lost = false;
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; this.list = []; });
    this.resize(); window.addEventListener("resize", () => this.resize());
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = window.innerWidth, h = window.innerHeight;
    this.dpr = dpr; this.w = w; this.h = h;
    this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
  }
  add(p) {
    if (this.lost || this.speed === 0) return;
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ age: 0, drag: 0, grav: 0, kind: 0, rot: 0, spin: 0, flick: 0, grow: 0, a: 1, ...p });
    if (!this.running) { this.running = true; this.t = performance.now(); requestAnimationFrame((n) => this.tick(n)); }
  }
  // ---- effect recipes (screen coordinates in CSS pixels)
  burst(x, y, { color = "#ffe9a8", count = 26, speed = 170, life = 0.7, size = 5, grav = 160 } = {}) {
    const [r, g, b] = hexRGB(color);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * rnd(0.35, 1);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.25, life: life * rnd(0.6, 1.2), size: size * rnd(0.6, 1.3), r, g, b, drag: 2.2, grav });
    }
  }
  glow(x, y, { color = "#ffe9a8", size = 120, life = 0.6 } = {}) {
    const [r, g, b] = hexRGB(color);
    this.add({ x, y, vx: 0, vy: 0, life, size: size * 0.4, grow: size * 1.2, r, g, b, a: 0.55 });
  }
  confetti(x, y, colors, { count = 40, spread = 260 } = {}) {
    for (let i = 0; i < count; i++) {
      const [r, g, b] = hexRGB(colors[i % colors.length]), a = -Math.PI / 2 + rnd(-1.1, 1.1), v = spread * rnd(0.4, 1);
      this.add({ kind: 1, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(1.4, 2.2), size: rnd(7, 11), r, g, b, drag: 1.6, grav: 260, rot: rnd(0, 6.3), spin: rnd(-9, 9) });
    }
  }
  dust(x, y, { color = "#c8b48a" } = {}) {
    const [r, g, b] = hexRGB(color);
    this.add({ kind: 2, x: x + rnd(-5, 5), y: y + rnd(-2, 3), vx: rnd(-14, 14), vy: rnd(-16, -4), life: rnd(0.5, 0.9), size: rnd(7, 12), grow: 14, r, g, b, a: 0.32, drag: 1.5 });
  }
  rise(x, y, { color = "#ecd08e", count = 14 } = {}) {
    const [r, g, b] = hexRGB(color);
    for (let i = 0; i < count; i++) this.add({ x: x + rnd(-16, 16), y: y + rnd(-6, 8), vx: rnd(-10, 10), vy: rnd(-90, -40), life: rnd(0.6, 1.1), size: rnd(3, 6), r, g, b, drag: 0.8, flick: 1 });
  }
  // A rocket climbs from the bottom of the screen and bursts at (x, y).
  firework(x, y, colors, { delay = 0, scale = 1 } = {}) {
    const go = () => {
      const [r, g, b] = hexRGB("#fff3cf"), x0 = x + rnd(-40, 40), y0 = this.h + 10, T = rnd(0.75, 1.0);
      // with gravity G and no drag it reaches (x, y) exactly when its life runs out
      const G = 120;
      this.add({ x: x0, y: y0, vx: (x - x0) / T, vy: (y - y0) / T - 0.5 * G * T, grav: G, life: T, size: 5, r, g, b, trail: 1,
        onEnd: () => this.explode(x, y, colors, scale) });
    };
    if (delay) setTimeout(go, delay); else go();
  }
  explode(x, y, colors, scale = 1) {
    const n = Math.round(70 * scale), sp = rnd(150, 210) * scale, ring = Math.random() < 0.35;
    for (let i = 0; i < n; i++) {
      const [r, g, b] = hexRGB(colors[i % colors.length]), a = (i / n) * Math.PI * 2 + rnd(-0.05, 0.05), v = ring ? sp : sp * Math.sqrt(Math.random());
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(1.1, 1.7), size: rnd(4, 6.5), r, g, b, drag: 1.25, grav: 70, flick: Math.random() < 0.4 ? 1 : 0, trail: 0.35 });
    }
    this.glow(x, y, { color: colors[0], size: 200 * scale, life: 0.45 });
  }
  tick(now) {
    if (this.lost) { this.running = false; return; }
    const dt = Math.min(0.05, (now - this.t) / 1000); this.t = now;
    const L = this.list, D = this.data, out = [];
    let n = 0;
    for (const p of L) {
      p.age += dt;
      if (p.age >= p.life) { p.onEnd?.(); continue; }
      const f = Math.exp(-p.drag * dt);
      p.vx *= f; p.vy = p.vy * f + p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
      if (p.trail && Math.random() < p.trail) out.push({ x: p.x, y: p.y, vx: 0, vy: 10, life: 0.35, size: p.size * 0.6, r: p.r, g: p.g, b: p.b, a: 0.5, drag: 0, grav: 30 });
      const q = p.age / p.life, fade = p.kind === 1 ? Math.min(1, (1 - q) / 0.25) : (1 - q) * (1 - q);
      const tw = p.flick ? 0.55 + 0.45 * Math.sin(p.age * 38 + p.x) : 1;
      if (n < this.max) {
        const o = n++ * STRIDE;
        D[o] = p.x; D[o + 1] = p.y; D[o + 2] = p.size + p.grow * q;
        D[o + 3] = p.r; D[o + 4] = p.g; D[o + 5] = p.b; D[o + 6] = p.a * fade * tw;
        D[o + 7] = p.kind; D[o + 8] = p.rot; D[o + 9] = Math.abs(Math.cos(p.rot * 0.7));
      }
    }
    this.list = L.filter((p) => p.age < p.life);
    for (const p of out) this.add({ ...p, age: 0, kind: 0, rot: 0, spin: 0, flick: 0, grow: 0 });
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n) {
      gl.useProgram(this.p.prog);
      gl.uniform2f(this.p.u.uView, this.w, this.h); gl.uniform1f(this.p.u.uDpr, this.dpr);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, D.subarray(0, n * STRIDE));
      gl.drawArrays(gl.POINTS, 0, n);
    }
    if (this.list.length) requestAnimationFrame((t) => this.tick(t));
    else { this.running = false; gl.clear(gl.COLOR_BUFFER_BIT); }
  }
  clear() { this.list = []; }
}
