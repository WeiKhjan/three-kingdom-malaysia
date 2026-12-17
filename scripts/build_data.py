#!/usr/bin/env python3
"""Build the game's data files from public election, boundary and demographic datasets.

Inputs (paths via environment variables, see docs/DATA.md):
  MECO_RESULTS  clone of github.com/Thevesh/paper-meco-results   (CC0)
  MECO_MAPS     clone of github.com/Thevesh/paper-meco-maps      (CC0)
  TINDAK        folder holding clones of TindakMalaysia repos    (CC BY / CC BY-NC-SA)
                  GE15-Dataset-ARCHIVED-, HISTORICAL-ELECTION-RESULTS,
                  Historical-Electoral-Demographic-Data
  DOSM          folder with hh_income_parlimen.csv, hh_poverty_parlimen.csv (CC BY 4.0)
  MAPSHAPER     path to the mapshaper binary (npm i mapshaper)

Outputs:
  data/maps/<delimitation year>.json   simplified TopoJSON + seat table (adjacency, label point, area)
  data/scenarios/GE-xx.json            one start scenario per general election
  data/index.json                      scenario list for the title screen
"""
import json
import math
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict

import pandas as pd
from shapely.geometry import shape, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MECO_RESULTS = os.environ.get("MECO_RESULTS", "/home/user/thevesh/paper-meco-results")
MECO_MAPS = os.environ.get("MECO_MAPS", "/home/user/thevesh/paper-meco-maps")
TINDAK = os.environ.get("TINDAK", "/home/user/tindak")
DOSM = os.environ.get("DOSM", "/home/user/rawdata/dosm")
MAPSHAPER = os.environ.get("MAPSHAPER", "mapshaper")

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from history import SCENARIO_NOTES, STATE_GOV_OVERRIDES, FEDERAL, PACTS, LEADERS  # noqa: E402

EXCLUDE_STATES = {"Sabah", "Sarawak", "W.P. Labuan"}
DELIMS = [1954, 1958, 1974, 1984, 1994, 2003, 2018]
KM_PER_DEG = 111.32
LAT0 = 4.0


def pcode(s):
    """'P. 001', 'P.1', 'P.001 Name' -> 'P.001'"""
    m = re.match(r"\s*P\.?\s*0*(\d+)", str(s))
    return f"P.{int(m.group(1)):03d}" if m else None


def norm_name(s):
    return re.sub(r"[^a-z]", "", str(s).lower())


# ---------------------------------------------------------------- maps
def load_geo(year):
    g = json.load(open(f"{MECO_MAPS}/data/geojson/delimitations/peninsular_{year}_parlimen.geojson"))
    feats = [f for f in g["features"] if f["properties"]["state"] not in EXCLUDE_STATES]
    out = {}
    for f in feats:
        geom = shape(f["geometry"])
        if not geom.is_valid:
            geom = geom.buffer(0)
        p = f["properties"]
        out[p["code_parlimen"]] = {"geom": geom, "state": p["state"], "name": p["parlimen"].split(" ", 1)[1]}
    return out


def km2(geom):
    # equirectangular area around the peninsula's latitude: fine for ranking density
    c = geom.centroid
    return geom.area * KM_PER_DEG * KM_PER_DEG * math.cos(math.radians(c.y))


# Rough Malaysia-Thailand land border, used to tell a sea coast from the land frontier.
THAI_BORDER = [(100.12, 6.42), (100.17, 6.70), (100.30, 6.70), (100.38, 6.53), (100.66, 6.45), (100.78, 6.44),
               (100.85, 6.24), (101.00, 6.25), (101.10, 5.95), (101.03, 5.74), (101.14, 5.62), (101.28, 5.80),
               (101.58, 5.90), (101.70, 5.76), (101.83, 5.74), (101.94, 5.86), (102.00, 6.03), (102.09, 6.24)]


def near_thai_border(lon, lat, tol=0.07):
    for (x1, y1), (x2, y2) in zip(THAI_BORDER, THAI_BORDER[1:]):
        dx, dy = x2 - x1, y2 - y1
        t = max(0, min(1, ((lon - x1) * dx + (lat - y1) * dy) / (dx * dx + dy * dy)))
        if math.hypot(lon - (x1 + t * dx), lat - (y1 + t * dy)) < tol:
            return True
    return False


def build_map(year):
    geo = load_geo(year)
    src = f"{MECO_MAPS}/data/geojson/delimitations/peninsular_{year}_parlimen.geojson"
    tmp = f"/tmp/tn_map_{year}.json"
    subprocess.run([MAPSHAPER, src, "-filter", 'state != "W.P. Labuan"', "-snap", "-simplify", "weighted",
                    "interval=250", "keep-shapes", "-clean", "-rename-layers", "seats", "-o", tmp,
                    "format=topojson", "quantization=20000"], check=True, capture_output=True)
    topo = json.load(open(tmp))
    geoms = topo["objects"]["seats"]["geometries"]
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]

    def arc_points(i):
        x = y = 0
        pts = []
        for dx, dy in topo["arcs"][i]:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        return pts

    def arcs_of(g):
        rings = g["arcs"] if g["type"] == "Polygon" else [r for poly in g["arcs"] for r in poly]
        return {(a if a >= 0 else ~a) for ring in rings for a in ring}

    users = defaultdict(set)
    for g in geoms:
        for a in arcs_of(g):
            users[a].add(g["properties"]["code_parlimen"])
    adj = defaultdict(set)
    coast_len = Counter()
    for a, codes in users.items():
        codes = list(codes)
        if len(codes) >= 2:
            for c1 in codes:
                for c2 in codes:
                    if c1 != c2:
                        adj[c1].add(c2)
        else:
            pts = arc_points(a)
            for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
                mx, my = (x1 + x2) / 2, (y1 + y2) / 2
                if not near_thai_border(mx, my):
                    coast_len[codes[0]] += math.hypot((x2 - x1) * math.cos(math.radians(LAT0)), y2 - y1) * KM_PER_DEG

    codes = sorted(geo)
    # link islands / disconnected groups (ferry, bridge) to their nearest seats so the map is one graph
    def components():
        seen, comps = set(), []
        for c in codes:
            if c in seen:
                continue
            stack, comp = [c], set()
            while stack:
                u = stack.pop()
                if u in comp:
                    continue
                comp.add(u)
                stack.extend(adj[u] - comp)
            seen |= comp
            comps.append(comp)
        return sorted(comps, key=len, reverse=True)

    sea_links = []
    while True:
        comps = components()
        if len(comps) == 1:
            break
        main, other = comps[0], comps[1]
        pairs = sorted(((geo[a]["geom"].distance(geo[b]["geom"]), a, b) for a in other for b in main))
        for d, a, b in pairs[:2 if len(other) > 1 else 1]:
            adj[a].add(b)
            adj[b].add(a)
            sea_links.append([a, b])

    seats = []
    for c in codes:
        g = geo[c]["geom"]
        big = max(g.geoms, key=lambda p: p.area) if g.geom_type == "MultiPolygon" else g
        lp = big.representative_point()
        ce = big.centroid
        if big.contains(ce):
            lp = ce
        seats.append({"code": c, "name": geo[c]["name"], "state": geo[c]["state"],
                      "pt": [round(lp.x, 4), round(lp.y, 4)], "km2": round(km2(g), 1),
                      "coast": round(coast_len[c], 1), "adj": sorted(adj[c])})
    for g in geoms:
        g["properties"] = {"code": g["properties"]["code_parlimen"]}
    out = {"year": year, "seats": seats, "seaLinks": sea_links, "topo": topo}
    os.makedirs(f"{ROOT}/data/maps", exist_ok=True)
    json.dump(out, open(f"{ROOT}/data/maps/{year}.json", "w"), separators=(",", ":"), ensure_ascii=False)
    return geo, {s["code"]: s for s in seats}


# ---------------------------------------------------------------- demographics
ETH_KEYS = ["m", "c", "i", "oa", "o"]


def demo_from_pct(row, cols):
    v = {k: 0.0 for k in ETH_KEYS}
    for col, key in cols.items():
        x = row.get(col)
        if pd.notna(x):
            v[key] += float(x)
    t = sum(v.values()) or 1
    return [round(v[k] * 100 / t, 1) for k in ETH_KEYS]


def load_demographics():
    """-> {delim_year: {source_label, by_code: {code: {demo, cls}}}} for the eras with published rolls."""
    d = {}
    f22 = pd.read_csv(f"{TINDAK}/GE15-Dataset-ARCHIVED-/MALAYSIA_2022_PARLIAMENT_COMPOSITION.csv", encoding="utf-8-sig")
    f18 = pd.read_csv(f"{TINDAK}/HISTORICAL-ELECTION-RESULTS/2018-ELECTION-RESULTS/MALAYSIA_2018_PARLIAMENT_COMPOSITION.csv", encoding="utf-8-sig")
    f13 = pd.read_csv(f"{TINDAK}/HISTORICAL-ELECTION-RESULTS/2013-ELECTION-RESULTS/MALAYSIA_2013_PARLIAMENT_COMPOSITION.csv", encoding="utf-8-sig")
    cols = {"MALAY (%)": "m", "CHINESE (%)": "c", "INDIANS (%)": "i", "ORANG ASLI (%)": "oa",
            "BUMIPUTERA SABAH (%)": "o", "BUMIPUTERA SARAWAK (%)": "o", "OTHERS (%)": "o"}
    for key, f, year in (("GE-15", f22, 2022), ("GE-14", f18, 2018), ("GE-13", f13, 2013)):
        codecol = [c for c in f.columns if "CODE" in c and "UNIQUE" not in c][0]
        namecol = [c for c in f.columns if "NAME" in c][0]
        clscol = [c for c in f.columns if c.startswith("URBAN")][0]
        by = {}
        for _, r in f.iterrows():
            if str(r["STATE"]).upper() in ("SABAH", "SARAWAK") or "LABUAN" in str(r["STATE"]).upper():
                continue
            by[pcode(r[codecol])] = {"demo": demo_from_pct(r, cols), "cls": str(r[clscol]).strip().upper(),
                                     "name": r[namecol]}
        d[key] = {"src": f"Electoral roll {year} (TindakMalaysia)", "by": by, "est": False}
    # 1993 roll by DUN -> aggregate to parliament (1994 delimitation)
    f93 = pd.read_csv(f"{TINDAK}/Historical-Electoral-Demographic-Data/1993 Election Demographics/1993_DUN_ETHNIC_COMPOSITION.csv", encoding="utf-8-sig")
    f93 = f93[~f93["STATE"].str.upper().isin(["SABAH", "SARAWAK"]) & ~f93["STATE"].str.upper().str.contains("LABUAN")]
    by = {}
    for (st, code), grp in f93.groupby(["STATE", "PARLIAMENTARY CODE"]):
        s = {k: 0.0 for k in ETH_KEYS}
        for col, key in (("MALAY", "m"), ("NON MALAY BUMIPUTERA", "oa"), ("CHINESE", "c"), ("INDIAN", "i"), ("OTHERS", "o")):
            s[key] += pd.to_numeric(grp[col].astype(str).str.replace(",", "").str.strip(), errors="coerce").fillna(0).sum()
        t = sum(s.values()) or 1
        by[pcode(code)] = {"demo": [round(s[k] * 100 / t, 1) for k in ETH_KEYS], "name": grp["PARLIAMENTARY NAME"].iloc[0]}
    d["1994"] = {"src": "Electoral roll 1993 (TindakMalaysia)", "by": by, "est": False}
    f86 = pd.read_csv(f"{TINDAK}/Historical-Electoral-Demographic-Data/1986 Electoral Demographics/1986_ETHNIC_COMPOSITION.csv", encoding="utf-8-sig")
    f86 = f86[~f86["STATE"].str.upper().isin(["SABAH", "SARAWAK"]) & ~f86["STATE"].str.upper().str.contains("LABUAN")]
    by = {}
    for _, r in f86.iterrows():
        by[pcode(r["PARLIAMENT CODE"])] = {"demo": demo_from_pct(r, {"MALAY (%)": "m", "CHINESE (%)": "c", "INDIAN (%)": "i", "OTHERS (%)": "o"}),
                                           "name": r["PARLIAMENT NAME"]}
    d["1984"] = {"src": "Electoral roll 1986 (TindakMalaysia)", "by": by, "est": False}
    return d


def transfer(src_geo, src_vals, dst_geo):
    """Areal interpolation: spread each source seat's electors (by community) over its area, re-collect per target seat."""
    codes = list(src_geo)
    tree = STRtree([src_geo[c]["geom"] for c in codes])
    out = {}
    for dc, dv in dst_geo.items():
        g = dv["geom"]
        acc = [0.0] * 5
        for idx in tree.query(g):
            sc = codes[idx]
            if sc not in src_vals:
                continue
            sg = src_geo[sc]["geom"]
            try:
                inter = g.intersection(sg).area
            except Exception:
                inter = g.buffer(0).intersection(sg.buffer(0)).area
            if inter <= 0:
                continue
            w = inter / sg.area
            n, demo = src_vals[sc]
            for k in range(5):
                acc[k] += w * n * demo[k] / 100
        t = sum(acc)
        out[dc] = [round(a * 100 / t, 1) for a in acc] if t > 0 else None
    return out


def calibrate(demos, electors, target):
    """Scale community counts so the peninsula-wide electorate matches a documented national mix."""
    tot = [0.0] * 5
    for c, d in demos.items():
        if d:
            for k in range(5):
                tot[k] += electors.get(c, 0) * d[k] / 100
    s = sum(tot)
    fac = [(target[k] / 100) / (tot[k] / s) if tot[k] > 0 else 1 for k in range(5)]
    out = {}
    for c, d in demos.items():
        if not d:
            out[c] = d
            continue
        v = [d[k] * fac[k] for k in range(5)]
        t = sum(v)
        out[c] = [round(x * 100 / t, 1) for x in v]
    return out


# Documented composition of the electorate in the first two federal elections (Malay, Chinese, Indian, Orang Asli, others).
KNOWN_ELECTORATE = {"GE-00": [84.2, 11.2, 3.9, 0.2, 0.5], "GE-01": [56.8, 35.6, 7.4, 0.1, 0.1]}

# ---------------------------------------------------------------- tags
BOXES = {
    "padi": [(100.10, 5.55, 100.62, 6.65), (102.00, 5.72, 102.47, 6.27), (100.35, 4.88, 100.72, 5.22),
             (100.85, 3.38, 101.32, 3.88), (102.38, 5.58, 102.68, 5.88), (100.83, 3.92, 101.07, 4.38),
             (100.33, 5.38, 100.56, 5.62)],
    "felda": [(102.20, 3.40, 102.90, 4.05), (102.30, 2.55, 103.40, 3.40), (102.70, 1.60, 104.15, 2.75),
              (102.05, 2.55, 102.75, 3.15), (102.75, 4.15, 103.35, 4.95), (101.25, 3.75, 101.60, 4.20),
              (100.75, 5.85, 101.10, 6.30), (101.95, 4.55, 102.45, 5.20)],
    "tin": [(100.95, 4.15, 101.28, 4.78), (100.62, 4.72, 100.88, 4.98), (101.48, 2.98, 101.82, 3.38),
            (101.05, 3.95, 101.30, 4.18)],
}
CAPITALS = {"Kangar": (100.198, 6.441), "Alor Setar": (100.368, 6.121), "George Town": (100.337, 5.415),
            "Ipoh": (101.082, 4.597), "Kuala Lumpur": (101.693, 3.148), "Shah Alam": (101.518, 3.073),
            "Seremban": (101.938, 2.726), "Melaka": (102.249, 2.196), "Johor Bahru": (103.762, 1.463),
            "Kuantan": (103.326, 3.808), "Kuala Terengganu": (103.137, 5.330), "Kota Bharu": (102.238, 6.125),
            "Putrajaya": (101.696, 2.926)}
CAMPUSES = [("Universiti Malaya", 101.654, 3.121, 1959), ("Universiti Sains Malaysia", 100.302, 5.356, 1969),
            ("UKM Bangi", 101.777, 2.930, 1977), ("UPM Serdang", 101.706, 2.999, 1971),
            ("UTM Skudai", 103.638, 1.559, 1985), ("UUM Sintok", 100.505, 6.458, 1990),
            ("UIAM Gombak", 101.733, 3.251, 1983), ("UiTM Shah Alam", 101.503, 3.068, 1967),
            ("UMT Kuala Nerus", 103.088, 5.408, 2001), ("UTAR Kampar", 101.140, 4.340, 2007),
            ("UPSI Tanjong Malim", 101.520, 3.685, 1997), ("UniMAP Arau", 100.270, 6.440, 2002),
            ("UMPSA Gambang", 103.430, 3.540, 2002), ("UTeM Durian Tunggal", 102.320, 2.310, 2000),
            ("UTHM Parit Raja", 103.085, 1.858, 2000), ("USIM Nilai", 101.780, 2.840, 2000),
            ("MMU Cyberjaya", 101.641, 2.928, 1999), ("UMK Bachok", 102.400, 6.010, 2007)]
SPECIAL_POINTS = {"kristang": (102.266, 2.183), "peranakan_mlk": (102.249, 2.196), "peranakan_png": (100.337, 5.415)}


def in_boxes(pt, boxes):
    return any(x1 <= pt[0] <= x2 and y1 <= pt[1] <= y2 for x1, y1, x2, y2 in boxes)


def seat_tags(code, seat, geom, demo, cls, year):
    tags = []
    pt = seat["pt"]
    m, c, i, oa, o = demo
    rural = cls != "urban"
    if seat["coast"] >= 8:
        tags.append("coastal")
    if rural and in_boxes(pt, BOXES["padi"]):
        tags.append("padi")
    if year >= 1960 and cls == "rural" and in_boxes(pt, BOXES["felda"]):
        tags.append("felda")
    if rural and i >= 9:
        tags.append("estate")
    if year <= 1986 and in_boxes(pt, BOXES["tin"]):
        tags.append("tin")
    if year >= 1972 and cls in ("urban", "semi") and seat["state"] in ("Pulau Pinang", "Selangor", "Johor", "Melaka", "W.P. Kuala Lumpur", "Negeri Sembilan", "Perak", "Kedah"):
        tags.append("industry")
    for name, (lon, lat) in CAPITALS.items():
        if name == "Shah Alam" and year < 1978:
            continue
        if name == "Putrajaya" and year < 1999:
            continue
        if geom.contains(Point(lon, lat)):
            tags.append("capital")
            break
    for name, lon, lat, y0 in CAMPUSES:
        if year >= y0 and geom.contains(Point(lon, lat)):
            tags.append("campus")
            break
    if (seat["state"] in ("Perlis", "Kedah") or (seat["state"] == "Kelantan" and pt[1] >= 5.7)) and o >= 2:
        tags.append("siam")
    if geom.contains(Point(*SPECIAL_POINTS["kristang"])):
        tags.append("kristang")
    if geom.contains(Point(*SPECIAL_POINTS["peranakan_mlk"])) or geom.contains(Point(*SPECIAL_POINTS["peranakan_png"])):
        tags.append("peranakan")
    if c >= 20 and cls != "urban" and year >= 1955:
        tags.append("newvillage")
    return tags


# ---------------------------------------------------------------- main build
def main():
    ballots = pd.read_csv(f"{MECO_RESULTS}/data/consol_ballots.csv")
    stats = pd.read_csv(f"{MECO_RESULTS}/data/consol_stats.csv")
    parties = pd.read_csv(f"{MECO_RESULTS}/data/lookup_party.csv")
    coalitions = pd.read_csv(f"{MECO_RESULTS}/data/lookup_coalition.csv")
    d2e = pd.read_csv(f"{MECO_MAPS}/data/delims_to_elections.csv")
    d2e = d2e[d2e.state == "Malaysia"]
    ballots["code"] = ballots.seat.map(pcode)
    stats["code"] = stats.seat.map(pcode)

    geos, seat_tables = {}, {}
    for y in DELIMS:
        geos[y], seat_tables[y] = build_map(y)
        print(f"map {y}: {len(seat_tables[y])} seats, {os.path.getsize(f'{ROOT}/data/maps/{y}.json') // 1024} KB")

    demo_src = load_demographics()
    try:
        inc = pd.read_csv(f"{DOSM}/hh_income_parlimen.csv")
        pov = pd.read_csv(f"{DOSM}/hh_poverty_parlimen.csv")
    except FileNotFoundError:
        inc = pov = None

    ge_all = ballots[ballots.election.str.startswith("GE-")]
    # prior wins / contests per candidate (all Malaysia, parliament only), by election order
    ge_order = sorted(ge_all.election.unique())
    wins_before, runs_before = {}, {}
    cw, cr = Counter(), Counter()
    for e in ge_order:
        sub = ge_all[ge_all.election == e]
        wins_before[e] = dict(cw)
        runs_before[e] = dict(cr)
        for uid, res in zip(sub.candidate_uid, sub.result):
            cr[uid] += 1
            if res.startswith("won"):
                cw[uid] += 1

    party_name = {r.party_uid: (r.party_name_en, r.party_name_bm) for r in parties.itertuples()}
    coal_name = {r.coalition: (r.coalition_name_en, r.coalition_name_bm) for r in coalitions.itertuples()}

    index = []
    for _, row in d2e.iterrows():
        e, year, delim = row.election, int(row.year), int(row.peninsular)
        geo, table = geos[delim], seat_tables[delim]
        sub = ge_all[(ge_all.election == e) & ~ge_all.state.isin(EXCLUDE_STATES)]
        st = stats[(stats.election == e) & ~stats.state.isin(EXCLUDE_STATES)].set_index("code")
        date = sub.date.min()
        codes = sorted(sub.code.unique())
        missing = [c for c in codes if c not in table]
        extra = [c for c in table if c not in codes]
        badname = [(c, table[c]["name"], sub[sub.code == c].seat.iloc[0]) for c in codes if c in table
                   and norm_name(table[c]["name"]) != norm_name(sub[sub.code == c].seat.iloc[0].split(" ", 1)[1])]
        if missing or extra or badname:
            print(f"  ! {e}: missing={missing} extra={extra} names={badname[:5]}")
        electors = {c: int(st.voters_total.get(c, 0)) for c in codes}

        # --- demographics
        if e in demo_src:
            src = demo_src[e]
        elif e in ("GE-11", "GE-12"):
            src = dict(demo_src["GE-13"], src="Electoral roll 2013 (TindakMalaysia), same boundaries")
        elif str(delim) in demo_src:
            src = demo_src[str(delim)]
        else:
            src = None
        if src:
            demos = {c: src["by"][c]["demo"] for c in codes if c in src["by"]}
            cls_src = {c: src["by"][c].get("cls") for c in codes if c in src["by"]}
            label, est = src["src"], False
            bad = [(c, table[c]["name"], src["by"][c]["name"]) for c in codes if c in src["by"] and c in table
                   and norm_name(table[c]["name"])[:5] != norm_name(src["by"][c]["name"])[:5]]
            if bad:
                print(f"  ~ {e}: demographic name mismatches {len(bad)}: {bad[:6]}")
        else:
            base = demo_src["1984"]["by"]
            st86 = stats[(stats.election == "GE-07") & ~stats.state.isin(EXCLUDE_STATES)].set_index("code")
            vals = {c: (float(st86.voters_total.get(c, 0)), base[c]["demo"]) for c in geos[1984] if c in base}
            demos = transfer(geos[1984], vals, geo)
            cls_src = {}
            label, est = "Estimated: 1986 electoral roll re-mapped onto this era's boundaries", True
            if e in KNOWN_ELECTORATE:
                demos = calibrate(demos, electors, KNOWN_ELECTORATE[e])
                label += ", scaled to the documented national electorate mix"
        nodemo = [c for c in codes if not demos.get(c)]
        if nodemo and delim != 1984:
            # e.g. Kuala Lumpur has no state seats, so the 1993 state-seat roll skips it: re-map the 1986 roll instead
            base = demo_src["1984"]["by"]
            st86 = stats[(stats.election == "GE-07") & ~stats.state.isin(EXCLUDE_STATES)].set_index("code")
            vals = {c: (float(st86.voters_total.get(c, 0)), base[c]["demo"]) for c in geos[1984] if c in base}
            fill = transfer(geos[1984], vals, {c: geo[c] for c in nodemo})
            demos.update({c: v for c, v in fill.items() if v})
            label += "; Kuala Lumpur estimated from the 1986 roll"
            nodemo = [c for c in codes if not demos.get(c)]
        if nodemo:
            print(f"  ! {e}: no demographics for {nodemo}")

        # --- urban class
        tot_e = sum(electors.values())
        tot_a = sum(table[c]["km2"] for c in codes if c in table)
        base_density = tot_e / tot_a

        def classify(c):
            t = (cls_src.get(c) or "").upper()
            if t.startswith("URBAN"):
                return "urban"
            if t.startswith("SEMI"):
                return "semi"
            if t.startswith("RURAL"):
                return "rural"
            dens = electors[c] / max(table[c]["km2"], 0.5) / base_density
            return "urban" if dens >= 9 else "semi" if dens >= 1.6 else "rural"

        # --- people & results
        SEX_FIX = {"EGBQK": "F"}   # source error: Lo' Lo' Mohd Ghazali
        people, pidx = [], {}
        seats = {}
        party_meta = {}
        for c in codes:
            rows = sub[sub.code == c].sort_values("rank")
            res = []
            for r in rows.itertuples():
                if r.candidate_uid not in pidx:
                    pidx[r.candidate_uid] = len(people)
                    eth = {"Malay": "M", "Chinese": "C", "Indian": "I", "Orang Asli": "A"}.get(r.ethnicity, "O")
                    people.append([r.candidate_uid, r.name_on_ballot if isinstance(r.name_on_ballot, str) else r.name, r.name, SEX_FIX.get(r.candidate_uid, r.sex), eth,
                                   int(r.age) if r.age and r.age > 0 else None,
                                   wins_before[e].get(r.candidate_uid, 0), runs_before[e].get(r.candidate_uid, 0)])
                pm = party_meta.setdefault(r.party, {"uid": r.party_uid, "coal": Counter(), "won": 0, "ran": 0, "votes": 0})
                pm["coal"][r.coalition] += 1
                pm["ran"] += 1
                pm["votes"] += int(r.votes)
                won = r.result.startswith("won")
                if won:
                    pm["won"] += 1
                res.append([pidx[r.candidate_uid], r.party, int(r.votes), round(float(r.votes_perc), 1) if pd.notna(r.votes_perc) else (100.0 if won else 0.0), 1 if won else 0])
            cls = classify(c)
            demo = list(demos.get(c) or [60, 30, 9, 0.5, 0.5])
            lat = table[c]["pt"][1]
            interior = table[c]["state"] in ("Pahang", "Perak", "Selangor", "Negeri Sembilan", "Johor") or (table[c]["state"] == "Kelantan" and lat < 5.5)
            if demo[3] == 0 and demo[4] >= 2.5 and cls == "rural" and interior:
                # older rolls fold Orang Asli into "others"; in the rural interior that is who the "others" are
                demo[3], demo[4] = round(demo[4] - 0.5, 1), 0.5
            s = {"name": table[c]["name"], "state": table[c]["state"], "electors": electors[c],
                 "turnout": round(float(st.voter_turnout.get(c)), 1) if pd.notna(st.voter_turnout.get(c)) else None,
                 "cls": cls, "demo": demo, "res": res,
                 "tags": seat_tags(c, table[c], geo[c]["geom"], demo, cls, year)}
            if inc is not None and delim == 2018:
                yr = "2022-01-01" if year >= 2022 else "2019-01-01"
                m1 = inc[(inc.date == yr) & (inc.parlimen.map(pcode) == c) & ~inc.state.isin(EXCLUDE_STATES)]
                m2 = pov[(pov.date == yr) & (pov.parlimen.map(pcode) == c) & ~pov.state.isin(EXCLUDE_STATES)]
                if len(m1):
                    s["income"] = int(m1.income_median.iloc[0])
                if len(m2):
                    s["poverty"] = float(m2.poverty_absolute.iloc[0])
            seats[c] = s

        pm_out = {}
        for p, m in party_meta.items():
            coal = m["coal"].most_common(1)[0][0]
            en, bm = party_name.get(m["uid"], (p, p))
            pm_out[p] = {"en": en, "bm": bm, "coal": coal, "won": m["won"], "ran": m["ran"], "votes": m["votes"]}
        for p, (pat, title) in LEADERS.get(e, {}).items():
            hits = [(r[2], r[0]) for s in seats.values() for r in s["res"] if r[1] == p and pat in people[r[0]][2].lower()]
            if p in pm_out and len({i for _, i in hits}) == 1:
                pm_out[p]["leader"] = [hits[0][1], title]
            else:
                print(f"  leader not matched: {e} {p} '{pat}' ({len(hits)} hits)")
        coal_out = {c: {"en": coal_name.get(c, (c, c))[0], "bm": coal_name.get(c, (c, c))[1]}
                    for c in {m["coal"] for m in pm_out.values()} if c != "ALONE"}

        # --- state governments: latest state election on or before this general election
        se = ballots[ballots.election.str.startswith("SE-") & ~ballots.state.isin(EXCLUDE_STATES) & (ballots.date <= max(sub.date.max(), date))]
        state_gov = {}
        for stname in sorted(set(s["state"] for s in seats.values())):
            ov = STATE_GOV_OVERRIDES.get(e, {}).get(stname)
            if stname.startswith("W.P."):
                state_gov[stname] = {"federal": True}
                continue
            ss = se[se.state == stname]
            entry = {}
            if len(ss):
                last = ss[ss.date == ss.date.max()]
                last = se[(se.state == stname) & (se.election == last.election.iloc[0])]
                w = last[last.result.str.startswith("won")]
                by_party = Counter(w.party)
                by_coal = Counter()
                coal_of = {}
                for p_, c_ in zip(w.party, w.coalition):
                    key = c_ if c_ != "ALONE" else p_
                    by_coal[key] += 1
                    coal_of[p_] = key
                total = len(w)
                top, n = by_coal.most_common(1)[0]
                members = sorted([p_ for p_ in by_party if coal_of[p_] == top], key=lambda p_: -by_party[p_])
                entry = {"lead": members[0], "partners": members[1:], "seats": dict(by_party.most_common()), "total": total,
                         "election": last.election.iloc[0], "date": last.date.min(), "hung": n * 2 <= total}
            if ov:
                members = [entry.get("lead")] + entry.get("partners", []) if entry else []
                entry.update(ov)
                entry.pop("partnersAdd", None)
                if "lead" in ov:
                    entry["hung"] = False
                    if "partners" not in ov:
                        entry["partners"] = [m for m in members if m and m != ov["lead"]]
            if not entry:
                raise SystemExit(f"no state government for {stname} in {e}")
            state_gov[stname] = entry

        nat = ge_all[(ge_all.election == e) & ge_all.result.str.startswith("won")]
        nat_seats = Counter(nat.party)
        fed = dict(FEDERAL[e], national=dict(nat_seats.most_common()), totalNational=int(len(nat)))

        note = SCENARIO_NOTES[e]
        scen = {"id": e, "year": year, "date": date, "delim": delim, "title": note["title"], "blurb": note["blurb"],
                "demoSource": label, "demoEstimated": est,
                "parties": pm_out, "coalitions": coal_out, "pacts": PACTS.get(e, []),
                "federal": fed, "stateGov": state_gov,
                "peopleCols": ["id", "ballotName", "name", "sex", "eth", "age", "wins", "runs"], "people": people,
                "seats": seats}
        os.makedirs(f"{ROOT}/data/scenarios", exist_ok=True)
        json.dump(scen, open(f"{ROOT}/data/scenarios/{e}.json", "w"), separators=(",", ":"), ensure_ascii=False)
        won = Counter()
        for s in seats.values():
            won[s["res"][0][1]] += 1
        index.append({"id": e, "year": year, "date": date, "delim": delim, "title": note["title"], "blurb": note["blurb"],
                      "seats": len(seats), "pm": fed["pm"], "won": dict(won.most_common())})
        hung = [k for k, v in state_gov.items() if v.get("hung")]
        print(f"{e} {year}: {len(seats)} seats, {len(people)} candidates, demo={'est' if est else 'roll'}; "
              + " ".join(f"{k[:3]}={v.get('lead', 'FED')}" for k, v in state_gov.items()) + (f"  HUNG:{hung}" if hung else ""))
    json.dump({"scenarios": index}, open(f"{ROOT}/data/index.json", "w"), separators=(",", ":"), ensure_ascii=False)


if __name__ == "__main__":
    main()
