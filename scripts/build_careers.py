# Builds data/careers.json: for every real person in the scenarios, the parliamentary contests on record
# (year, seat, state, party, share of the vote, won or lost) and the parties they led. Shown on the 列传 card.
#   python3 scripts/build_careers.py
import json, glob, os
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
seats, states, people, lead = [], [], {}, {}
def idx(table, v):
    if v not in table: table.append(v)
    return table.index(v)
smap, tmap = {}, {}
def fast(table, m, v):
    if v not in m: m[v] = len(table); table.append(v)
    return m[v]
for f in sorted(glob.glob(os.path.join(root, "data/scenarios/GE-*.json"))):
    d = json.load(open(f, encoding="utf8")); yr = d["year"]
    for party, v in d["parties"].items():
        if v.get("leader"):
            pid = d["people"][v["leader"][0]][0]
            lead.setdefault(pid, []).append([yr, party])
    for code, s in sorted(d["seats"].items()):
        for r in s["res"]:
            pid = d["people"][r[0]][0]
            people.setdefault(pid, []).append([yr, fast(seats, smap, s["name"]), fast(states, tmap, s["state"]), r[1], r[3], 1 if r[4] else 0])
# display names for the people named in js/game/relations.js, who may not be candidates in the scenario being played
import re
ids = set(re.findall(r'"([0-9A-Z]{5})"', open(os.path.join(root, "js/game/relations.js"), encoding="utf8").read()))
names = {}
for f in sorted(glob.glob(os.path.join(root, "data/scenarios/GE-*.json"))):
    for row in json.load(open(f, encoding="utf8"))["people"]:
        if row[0] in ids: names[row[0]] = row[1]
out = {"seats": seats, "states": states, "runs": people, "lead": lead, "names": names}
p = os.path.join(root, "data/careers.json")
json.dump(out, open(p, "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
print(len(people), "people,", sum(len(v) for v in people.values()), "contests,", os.path.getsize(p) // 1024, "KB")
