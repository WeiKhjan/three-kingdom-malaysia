// Loading of scenario and map files, and TopoJSON decoding into drawable seat shapes.
import { asset } from "./assets.js";

const cache = new Map();
export async function loadJSON(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(asset(path)).then((r) => { if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return r.json(); }));
  }
  return cache.get(path);
}
export const loadIndex = () => loadJSON("data/index.json");
// scenarios are mutated by the engine (seat.code), so hand out a fresh copy each time
export const loadScenario = async (id) => structuredClone(await loadJSON(`data/scenarios/${id}.json`));
export const loadMap = (delim) => loadJSON(`data/maps/${delim}.json`);

// World coordinates: an equirectangular projection centred on the peninsula, in "degrees" (y grows south).
const LON0 = 99.5, LAT0 = 6.9, KX = Math.cos((4 * Math.PI) / 180);
export const project = (lon, lat) => [(lon - LON0) * KX, LAT0 - lat];

export function decodeMap(map) {
  const topo = map.topo;
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => { x += dx; y += dy; return project(x * sx + tx, y * sy + ty); });
  });
  const ringPoints = (ring) => {
    const pts = [];
    for (const i of ring) {
      const a = i >= 0 ? arcs[i] : arcs[~i].slice().reverse();
      for (let k = pts.length ? 1 : 0; k < a.length; k++) pts.push(a[k]);
    }
    return pts;
  };
  const users = new Map(); // arc index -> seat codes that share it
  const shapes = {};
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const g of topo.objects.seats.geometries) {
    const code = g.properties.code;
    const polys = g.type === "Polygon" ? [g.arcs] : g.arcs;
    const rings = [];
    for (const poly of polys) for (const ring of poly) {
      rings.push(ringPoints(ring));
      for (const i of ring) { const k = i >= 0 ? i : ~i; if (!users.has(k)) users.set(k, []); users.get(k).push(code); }
    }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const r of rings) for (const [x, y] of r) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    minX = Math.min(minX, x0); minY = Math.min(minY, y0); maxX = Math.max(maxX, x1); maxY = Math.max(maxY, y1);
    shapes[code] = { code, rings, bbox: [x0, y0, x1, y1], path: null };
  }
  const info = {};
  for (const s of map.seats) { info[s.code] = s; if (shapes[s.code]) shapes[s.code].pt = project(s.pt[0], s.pt[1]); }
  const coast = [], inner = [], stateLines = [];
  users.forEach((codes, k) => {
    const uniq = [...new Set(codes)];
    if (uniq.length === 1) coast.push(arcs[k]);
    else if (info[uniq[0]].state !== info[uniq[1]].state) stateLines.push(arcs[k]);
    else inner.push(arcs[k]);
  });
  return { shapes, info, coast, inner, stateLines, bounds: [minX, minY, maxX, maxY], seaLinks: map.seaLinks || [] };
}

export function ensurePaths(geo) {
  if (typeof Path2D === "undefined") return;
  const line = (list) => { const p = new Path2D(); for (const a of list) { p.moveTo(a[0][0], a[0][1]); for (let i = 1; i < a.length; i++) p.lineTo(a[i][0], a[i][1]); } return p; };
  for (const s of Object.values(geo.shapes)) {
    if (s.path) continue;
    const p = new Path2D();
    for (const r of s.rings) { p.moveTo(r[0][0], r[0][1]); for (let i = 1; i < r.length; i++) p.lineTo(r[i][0], r[i][1]); p.closePath(); }
    s.path = p;
  }
  geo.coastPath ||= line(geo.coast);
  geo.innerPath ||= line(geo.inner);
  geo.statePath ||= line(geo.stateLines);
  if (!geo.landPath) { const p = new Path2D(); for (const s of Object.values(geo.shapes)) p.addPath(s.path); geo.landPath = p; }
}
