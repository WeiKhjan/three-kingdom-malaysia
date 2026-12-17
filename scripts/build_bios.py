# Builds data/bios.json and data/bios-<lang>.json (the written 列传 shown on the biography card) from the researched batches in
# research/bios_*.json. Each batch entry: id, found, wiki_en, name_zh, name_ta, born, died, bio{en,ms,zh,ta},
# rel[], sources[]. Also lists the researched relationships that can be matched to a person in the game,
# for review before they are added by hand to js/game/relations.js.
#   python3 scripts/build_bios.py
import json, glob, os, re, unicodedata
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out, rels = {}, []
def norm(s): return re.sub(r"[^a-z ]", "", unicodedata.normalize("NFKD", s).lower().replace(" bin ", " ").replace(" binti ", " ")).strip()
names = {}
for f in sorted(glob.glob(os.path.join(root, "data/scenarios/GE-*.json"))):
    for row in json.load(open(f, encoding="utf8"))["people"]:
        for n in (row[1], row[2]): names.setdefault(norm(n), row[0])
for f in sorted(glob.glob(os.path.join(root, "research/bios_*.json"))):
    for e in json.load(open(f, encoding="utf8")):
        if not e.get("found") or not e.get("bio") or not e["bio"].get("en"): continue
        row = {"bio": {k: v.strip() for k, v in e["bio"].items() if k in ("en", "ms", "zh", "ta") and v}}
        for k, src in (("zh", "name_zh"), ("ta", "name_ta"), ("born", "born"), ("died", "died"), ("wiki", "wiki_en")):
            if e.get(src): row[k] = e[src]
        if not row.get("wiki") and re.match(r"^(ms|zh):", e.get("wiki") or ""): row["wiki"] = e["wiki"]   # second pass: "ms:Title"
        out[e["id"]] = row
        for r in e.get("rel") or []:
            other = names.get(norm(r.get("with", "")))
            if other and other != e["id"]: rels.append((e["id"], other, r.get("kind"), r.get("with"), r.get("note", "")))
# data/bios.json: names, years and the Wikipedia title; data/bios-<lang>.json: the text, one file per language
def dump(name, obj): json.dump(obj, open(os.path.join(root, "data", name), "w", encoding="utf8"), ensure_ascii=False, separators=(",", ":"))
dump("bios.json", {k: {x: v[x] for x in v if x != "bio"} for k, v in out.items()})
for lang in ("en", "ms", "zh", "ta"): dump(f"bios-{lang}.json", {k: v["bio"].get(lang) or v["bio"]["en"] for k, v in out.items()})
print(len(out), "biographies")
with open(os.path.join(root, "research/rel_candidates.txt"), "w", encoding="utf8") as fh:
    for r in rels: fh.write("\t".join(str(x) for x in r) + "\n")
print(len(rels), "relationship candidates in research/rel_candidates.txt")
