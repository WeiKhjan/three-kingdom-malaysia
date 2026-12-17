# Biography second pass (Malay / Chinese Wikipedia)

chunk_m1..m7.json: the 443 elected MPs who still have no biography after the English Wikipedia pass
(they have no English article of their own). Brief: BRIEF2.md, which builds on BRIEF.md.
Each researcher writes research/bios_m<N>.json; then `python3 scripts/build_bios.py` merges every research/bios_*.json
into data/bios*.json. Entries are only used when found is true and bio.en is set; "wiki": "ms:<Title>" makes the
card's Wikipedia link point at the Malay (or zh:) edition.
