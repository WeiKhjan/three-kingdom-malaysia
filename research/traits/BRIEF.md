# Rating Malaysian MPs for a strategy game

You are helping a civic-education strategy game set on Peninsular Malaysia's parliament seats (1955–2022). Every MP has four stats shown on their card. The game currently fills them with random numbers; the player wants values that reflect each person's documented public record.

Your input is one JSON file (a list of people). Each entry has:
- `id`: keep it exactly.
- `name`: the person's name.
- `runs`: their election runs, as "year party seat won/lost". This is the real record.
- `led`: years and party when they were the party's leader in the game data.
- `bio`: a short factual biography drawn from Wikipedia.

## What to output

For EVERY person, give: `{"id": ..., "kar": n, "adm": n, "str": n, "ly": n, "why": "..."}`

**kar — Charisma (30–97).** Public appeal: oratory, crowd-pulling power, media profile, personal popularity and vote-winning.
- 90+: national icons and famous orators (e.g. Anwar Ibrahim, Mahathir Mohamad, Nik Aziz Nik Mat, Lim Kit Siang).
- 75–89: well-known faces, prominent party leaders, ministers with a strong public profile, popular orators (e.g. Nga Kor Ming is well known for his charm and oratory).
- 55–74: established MPs with a solid local following.
- 40–54: ordinary backbenchers with little public profile.

**adm — Administration (30–97).** Executive and administrative capability shown by offices actually held.
- 90+: Prime Minister or long-serving Finance Minister with a strong record.
- 78–89: senior cabinet ministers, Deputy PM, long-serving Menteri Besar or Chief Minister.
- 65–77: ministers, Menteri Besar or Chief Minister, senior state executives.
- 55–64: deputy ministers, state executive councillors, senior civil service or corporate management.
- 40–54: no executive office.

**str — Strategy (30–97).** Political strategy and organisation: election strategists, party secretaries-general and election directors, coalition builders, policy thinkers, those known for political manoeuvre.
- 85+: renowned strategists (e.g. Liew Chin Tong and Ong Kian Ming, known for election strategy and analysis; Mahathir).
- 70–84: party organisers, secretaries-general, election directors, known tacticians.
- 50–69: ordinary experience.
- 35–49: no notable strategic role.

**ly — Personal loyalty adjustment (−35 to +15).** The game sets a baseline loyalty from the party (PAS and DAP members high, Bersatu low, and so on). You give the PERSONAL adjustment from the documented record:
- Each documented party switch, defection, or crossing the floor: about −10 to −15 (several switches: down to −35). Use the `runs` (a change of party between runs) and the `bio`.
- Note: these are NOT switches: a party renaming itself (PKN → PKR, PAS / PMIP, Perikatan → BN, UMNO Baru), or a party that moved as a whole into a new coalition.
- Being expelled or sacked from a party, or leading a breakaway: −10 to −15.
- A long career in one party through its hard times, or well-known steadfastness: +5 to +15.
- Otherwise 0.

**why** — one short phrase (max 15 words) giving the documented basis for anything notable, e.g. "Finance Minister 1959–74; MCA president" or "DAP election strategist; ex-deputy defence minister" or "left PAS for Amanah 2017". Plain backbenchers: "backbencher".

## Rules

- Base every rating on the documented record in the entry plus well-established public knowledge. Do not invent achievements, scandals, or traits. If you know nothing beyond the entry, rate from the entry (offices held, how many elections won, leadership roles) and keep values moderate.
- Be fair and even-handed across parties and communities. These are game stats, not moral judgements. Do not lower ratings because of court cases, allegations or controversies; rate public appeal, administrative record, strategic role and party-switching only.
- Keep the scales consistent: most backbenchers sit in the 40s–60s; reserve 85+ for genuinely outstanding figures.
- You may look up a person on English Wikipedia with WebFetch if you are unsure who they are, but do not spend long on any one person.

Write the result as a JSON list to the output path given in your task, and check it parses and has one entry per input id. Report back the count and up to ten of the most notable ratings you assigned.
