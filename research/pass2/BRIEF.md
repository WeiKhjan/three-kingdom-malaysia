# Brief: short biographies (列传) of Malaysian politicians

Context: a civic-education strategy game about elections in Peninsular Malaysia shows a card for each real
candidate. Each card needs a short, factual biography in four languages. You are researching one batch.

## Input
A JSON file (path given in your task) listing people with: `id`, `name`, `ballot` (names as printed on ballots),
`born_approx` (estimated birth year, may be off by a year or missing), `eth` (M Malay, C Chinese, I Indian, O other),
`record` (parliamentary contests in the game's data: year, seat, state, party, result) and `party_leader`.
Use the record to make sure you have the RIGHT person (same seats, party and era). Namesakes are common.

## Research
Use Wikipedia first (English; Malay or Chinese Wikipedia when the English article is thin or missing), then other
reliable sources (official parliament pages, major newspapers). Fetch pages rather than answering from memory.
Only write a bio when the person has their OWN Wikipedia article (English, or another Wikipedia you can open); news pages may add detail to it. If they have no article of their own, set `"found": false` quickly and move on: do not build bios from constituency or by-election tables, or from search-result snippets of pages you could not open. If you cannot find a reliable source for a person, do NOT invent anything: set `"found": false` and leave `bio` null.
Work through the whole list; it is fine to give well-known figures a little more room than backbenchers.

## Output
Write ONE JSON file (path given in your task): a list with one object per input person, in input order:
```
{ "id": "<same id>", "found": true,
  "wiki_en": "<English Wikipedia article title, or null>",
  "name_zh": "<Chinese name as used by zh Wikipedia / Malaysian Chinese press, or null if not established>",
  "name_ta": "<Tamil-script name if established (Tamil Wikipedia / Malaysian Tamil press), else null>",
  "born": 1925, "died": null,
  "bio": { "en": "...", "ms": "...", "zh": "...", "ta": "..." },
  "rel": [ { "with": "<other politician's name as titled on English Wikipedia>", "kind": "kin|mentor|ally|rival", "note": "short English note, e.g. 'son', 'defeated him for the UMNO presidency in 1987'" } ],
  "sources": ["https://..."] }
```
### Biography rules
- English: 45 to 90 words, 2 to 4 sentences, in your own words (never copy sentences from Wikipedia). Cover: year and
  place of birth, background or profession, the main offices held with years, and what they are best known for in
  Malaysian politics. Past tense for the dead, and say the year of death.
- Neutral, encyclopedic, factual. No praise, no blame, no rumours, no allegations, nothing about private life beyond
  basic family ties that are politically relevant. Mention a court case only when it is central to the person's
  public career, and then state only the documented final outcome, neutrally and briefly.
- `ms`: standard Bahasa Malaysia. `zh`: Simplified Chinese with Malaysian usage (巫统, 马华, 国大党, 行动党, 公正党,
  伊斯兰党, 民政党, 土著团结党, 诚信党, 四六精神党, 国阵, 联盟, 希盟, 国盟, 首相, 副首相, 州务大臣, 首席部长, 国会议员,
  州议员; use the person's established Chinese name, and for people without one keep the Latin-script name).
  `ta`: Tamil as written in the Malaysian Tamil press. The three translations carry the same facts as the English.
- `rel`: at most 4 well-documented relationships with OTHER Malaysian politicians: family (`kin`), mentor or protégé
  (`mentor`), close long-term political ally (`ally`), well-known political rivalry (`rival`). Leave empty if none.
- The file must be valid JSON (UTF-8). Write it incrementally if you like, but leave it valid at the end.

## Report back
A few lines only: how many found / not found, and any person whose identity you were unsure about.
