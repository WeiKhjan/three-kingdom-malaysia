#!/usr/bin/env python3
"""Writes the MPs' researched stats into every scenario as `traits`: {person index: [kar, adm, str, ly]}.

kar/adm/str come from research/traits/ratings.json (796 MPs with a biography, rated from the documented
record; see research/traits/BRIEF.md); they are null for everyone else, who keeps the engine's formula.
ly is a personal loyalty adjustment: the researched value, or for everyone else -12 for each change of
party in the candidate records (data/careers.json) and -6 for each run as an independent, renames and
mergers excepted. The engine adds it to the party's baseline loyalty (PARTY_LOYALTY in js/game/rules.js).
Run after scripts/build_data.py."""
import json, glob, os
ROOT = os.path.join(os.path.dirname(__file__), "..")
J = lambda p: json.load(open(os.path.join(ROOT, p)))
ratings = J("research/traits/ratings.json")
runs = J("data/careers.json")["runs"]
# the same party under another name, or a merger the whole party joined
SAME = [{"PKN", "PKR"}, {"PR", "PSRM", "PRM"}, {"UDP", "GERAKAN"}, {"PRM", "PKR"}, {"PSRM", "PKR"}]
def same(a, b): return a == b or any(a in s and b in s for s in SAME)
def switches(pid):
    ps = [r[3] for r in runs.get(pid, [])]
    ly, last = 0, None
    for p in ps:
        if p == "BEBAS": ly -= 6; continue
        if last and not same(last, p): ly -= 12
        last = p
    return max(-35, ly)
n = 0
for f in sorted(glob.glob(os.path.join(ROOT, "data/scenarios/GE-*.json"))):
    sc = json.load(open(f))
    tr = {}
    for i, row in enumerate(sc["people"]):
        pid = row[0]
        r = ratings.get(pid)
        if r: tr[i] = [r["kar"], r["adm"], r["str"], r["ly"]]
        else:
            ly = switches(pid)
            if ly: tr[i] = [None, None, None, ly]
    sc["traits"] = tr
    with open(f, "w") as out: json.dump(sc, out, ensure_ascii=False, separators=(",", ":"))
    n += 1
    print(os.path.basename(f), len(tr), "with traits,", sum(1 for v in tr.values() if v[0] is not None), "researched")
print(n, "scenarios")
