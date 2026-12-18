# Tiga Negara: Semenanjung

A grand strategy game in the tradition of *Romance of the Three Kingdoms*, played on the real
parliamentary seats of Peninsular Malaysia. Pick a general election from 1955 to 2022, take
charge of a real party with its real candidates, and try to lead the federal government.

It is a civic-education project: every opening position is the real election result, on the
real constituency borders of that year, with the real electorate of each seat.

## Play

No build step. Serve the folder with any static web server and open it in a browser:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

Or play it online at **https://tiganegara.aitomate.it.com** (`/ms/`, `/en/`, `/zh/`, `/ta/`; `/` sends
each visitor on to their language). Locally the game runs at `/` with no build; the published site is
built by `scripts/build_site.sh`, which writes `dist/`:

* every script, stylesheet, data file and the music with a content hash in its name, cached for a year
  (`_headers`); a module's hash covers what it imports, so a change renames everything that leads to it;
* the pages, by `scripts/build_pages.mjs`: the game's page in each language with its title screen and an
  introduction already in the HTML, and under each language how to play, the elections (one page per
  election, built from `data/scenarios`), parties and coalitions, FAQ, about, privacy and disclaimer.
  Their text is in `pages/<lang>.mjs`; owner, contact, verification codes and analytics in `pages/site.mjs`;
* `sitemap.xml` (with language alternates), `robots.txt`, `llms.txt`, `favicon.ico`, the IndexNow key, a 404
  page and `sw.js`, stamped with the files to keep for offline play.

Publish it with Workers Static Assets, where files come from Cloudflare's asset store and edge cache
without running the Worker (free requests, no invocations): `scripts/build_site.sh && npx wrangler deploy`
(`wrangler.jsonc`; `worker/miss.js` runs only for `/` and for paths that match no file). Or as a single
Worker that serves every file from its own code: `scripts/deploy_worker.sh`, which builds the same `dist/`
(its responses are not edge-cached). Both publish to the same Worker name, so whichever ran last is live.
Static Assets needs either the repository connected in the Cloudflare dashboard (Workers Builds: build
command `scripts/build_site.sh`, deploy command `npx wrangler deploy`) or `npx wrangler deploy` from a
machine logged in to Cloudflare.

Requests no file answers (404 and 405) are written to Workers Logs with their path, user
agent and referrer, so missing files and old links can be found.

1. **Choose an election.** All sixteen general elections are available, PRU 1955 to PRU15 (2022).
   Each starts from the real seat results and the real state governments.
2. **Choose a party.** Any party that won a seat that year, from UMNO, MCA and MIC to DAP, PAS,
   PKR, Amanah, Bersatu, Gerakan, Semangat 46, the Socialist Front and the rest.
3. **Play month by month.** One round is one month, twelve rounds a year.
   * 30 months after the start, and every five years after that, the **state elections** decide who governs each state.
   * A Parliament lasts at most 60 months. The **general election** decides every seat and who
     forms the federal government. The Prime Minister may dissolve Parliament early, any time
     after 18 months, and polling follows two months later.
   * A government lasts only while it commands a majority. If partners walk out or MPs cross
     the floor, it falls without an election and whoever has the numbers is sworn in.
   * When a seat falls vacant there is a **by-election** two months later.

You win by leading the federal government, whether you get there at a general election or by
gathering a majority in the Dewan Rakyat.

### Two sets of rules

Chosen when you pick your party.

* **Realistic** (the default). Seats change hands only when the rakyat vote, in a general
  election or a by-election, or when an MP crosses the floor (impossible from October 2022,
  when the anti-hopping law applies). Going *turun padang* between elections builds the support that is
  counted on polling day.
* **Three Kingdoms.** All of the above, and a seat also falls at once when a successful turun padang
  leaves you at least 8 points ahead, as a province falls to an army.

### The politics

The game was re-examined from the point of view of someone who has actually run for office in
Malaysia, and these are the things that were added so that it rings true:

| Feature | In the game |
| --- | --- |
| Culaan | The canvass. A map lens and a chip on every seat show where your side stands: *putih* (ahead by 10 points or more), *kelabu* (in play), *hitam* (out of reach). The top bar counts the seats you would win today. |
| Gabungan | The coalitions lens colours every seat by the coalition (gabungan) of the party that holds it; the legend counts each coalition's seats and shows its member parties. |
| Manifesto | Five platforms: cost of living, rural development, faith-race-and-homeland, a Malaysia for all, reform and integrity. Each gains votes in some seats and loses them in others. None wins both the Malay heartland and the mixed towns, and reform is awkward once you are in government. |
| Dissolution | The party that leads the federal government picks the election date. |
| Bantuan Rakyat | Once a year the federal government can announce cash aid, which warms the national mood. |
| Peruntukan | Development is cheaper in seats on the government side. |
| Confidence | A government without a majority falls. A junior partner can be lured out of a rival coalition, and enough statutory declarations make a new Prime Minister. |
| By-elections | A vacancy now and then, most often in a marginal seat. The result moves the national mood. |
| Corners | Every seat is a straight fight, three-cornered or multi-cornered. A split opposition lets the incumbent through. |
| Deposits | A candidate who polls under one-eighth of the vote loses the RM10,000 deposit. |
| Tsunami | Most elections confirm the map. Now and then the swing becomes a wave and safe seats fall. |
| Wings and PACA | Wanita and Pemuda appear under each party's real wing names (Kaum Ibu UMNO before 1971, Dewan Muslimat PAS, DAPSY, Angkatan Muda Keadilan, Srikandi and Armada Bersatu). Polling and counting agents protect the vote of the party that holds the seat. |

Sabah and Sarawak are not on the map. A majority is counted among the Peninsula's seats only.

### What you do with your turn

Every game opens on **election night** of the election you picked: the map goes dark and the
real results come in seat by seat, gains flashing as they are declared, until the government is
formed. Your first month starts after that.

Every election after that is preceded by a **campaign month**. It opens on **nomination day**:
each bloc names one candidate per seat (pact partners stand aside for each other), so every seat
becomes a straight fight, a three-cornered or a multi-cornered contest, and a lone candidate wins
unopposed. The big coalitions contest nearly every seat, so walkovers are rare. Inside a coalition or pact the
sitting MP's party defends its seat; elsewhere the partner with the best chance of winning, counting the candidate it
would name, carries the flag. Before the papers are filed the **seat talks** open: partners propose swaps or ask for
one of your seats, and you may step aside, claim a partner's seat (fair claims are cheap, greedy ones cost influence
and goodwill, and a partner short of goodwill refuses), stand against an ally (the coalition vote splits), or try an
open seat at the risk of the RM10k deposit. Every deal moves the **goodwill** between partners, which decides how
loyally their voters follow each other; a partner that is crossed or angry fields spoilers in your seats.
In the first week you may drop weak sitting MPs for fresh faces, at the risk of the old MP standing as an
independent. Then come three weeks, one per turn, with a poll each week: hold a *ceramah perdana*
(a big rally that also lifts nearby contests), react to events on the trail, and in the final week
lay on *balik mengundi* buses to bring outstation voters home to the close seats. Each week you also
pick a **campaign focus**: bread-and-butter issues (strongest in the towns), local pledges in the states
you govern, an online war room (a little everywhere) or the TV debate (your leader's charisma decides
it; lose and your coalition's mood sags). Every rival picks one too, and the week's poll lists them.
Seats projected within 5 points fly a red pennant on the map as **battlegrounds**; the count in the top
bar opens the full list, and the top bar counts down the days to polling day. The top bar is
hung with bunting, a contests lens shows every fight on the map, and "To the polls" ends the
campaign. Between elections the same field work is called *turun padang*; "campaign" is kept for
this month.

A first game starts with a **guided tour**: a spotlight walks through the map, a seat, your
resources and one month of play, and you raise jentera and go turun padang along the way. Short
tips also appear the first time you choose an election and a party. The tour can be replayed
from the menu.

You have **action points** for your own orders: 4 a month, plus one for every 8 seats you hold,
up to 15. The routine work is done by your **divisions**: every seat you hold works by itself at
the end of the month, following a standing order you give each state at party headquarters.

| Division order | What it does |
| --- | --- |
| Groundwork (Gerak kerja) | Free. Builds up to 2 extra points for the seat holder on polling day. |
| Develop (Bina) | Spends funds raising the seat's development, lowest track first. |
| Raise jentera (Jentera) | In seats facing a rival, raises the best unit while fewer than two stand guard. |
| Hold the line (Pertahan) | Free. Units in the seat recover to full strength. |
| Stand down (Rehat) | Nothing. |

Divisions never spend funds below RM150k, nor more than half of what is above it in one month.

| Action | What it does |
| --- | --- |
| Develop | Raise a seat's Economy (income), Infrastructure (defence, faster recruiting) or Welfare (support for the sitting MP). |
| Raise jentera | Recruit campaign machinery in a seat you hold. Which units are on offer depends on who lives there. |
| Turun padang | March jentera into a neighbouring seat. Their strength against the defenders decides the swing in support. Partners holding a bordering seat send up to 3 units to the side they are allied with, on attack and defence. |
| Ceramah | A rally in a seat that is close, for a quick lift before polling day. |
| Win over the MP | Persuade a rival MP to cross the floor (until the anti-hopping law). |
| Pacts | Agree with another coalition not to fight each other and to govern together. |
| Lure | Draw a junior partner out of a rival coalition and into yours. |
| Manifesto | Choose the platform the party fights the election on. |
| Dissolve Parliament, Bantuan Rakyat | Only for the party that leads the federal government. |
| Jelajah nasional | A national roadshow that spends influence to lift the national mood for your coalition. |
| Jelajah negeri | A state tour from any seat: support rises in every seat of that state where you have a following. |

Each party is led by its real leader of that election (president, chairman or secretary-general),
who is its strongest officer for as long as they hold a seat.

Votes decide resources: seats pay dues, the party leading a state government collects most of
that state's revenue, and the federal government brings the largest income and the most influence.

### Animation and phones

Jentera march across the map, turun padang plays out as a clash, seats change colour from the centre
outwards, and election night counts the seats one by one on a small map with a running tally.
Monthly events play out too (js/render/scene.js): the camera flies over the seats an event
touches, they light up with its icon, and a small scene plays: floods rising around kampung houses
on stilts with a relief boat in the rain, oil palms and a climbing price chart raining coins for a
commodity boom, the front page spinning in under camera flashes for a scandal, a ribbon cut and the
traffic let through for a new highway, and crowds with placards for cost-of-living protests. Every
turun padang report shows each party's support in the seat before and after, with the gain lit
up and the loss struck through.
Click, tap or press Space to skip any animation. The menu has **Animation: Full / Fast / Off**;
it defaults to Off when the device asks for reduced motion.

With **Graphics: Rich** (the default), WebGL draws an animated sea with surf along the real
coastline, and lights the seat colours with a relief model of the main ranges (Titiwangsa,
Bintang, Tahan, Benom, Gunung Jerai, Ledang and others), so the highlands stand out. Clashes throw
sparks, seats that change hands burst into confetti in the new colour, and election night ends in
fireworks in the winners' colours. **Simple** turns all of this off and draws the flat 2D map,
which is also what you get on a device without WebGL (js/render/gl.js).

The game works on phones and tablets. On a phone held upright the main buttons sit in a bar at
the bottom, within reach of a thumb (party HQ, map views, news, delegate, end month); the top bar
is a read-out of funds, influence, seats and actions; and round buttons at the side zoom the map,
show the whole Peninsula and jump to the next seat with units ready. The seat panel is a sheet
above the bar with the orders first: swipe its heading up for more, down to put it away. Tap a
seat and the map moves it clear of the sheet. Pinch to zoom (two fingers also pan), double-tap to
zoom in, drag to pan. Every control is at least 38 pixels high. A phone on its side gets the
desktop layout in miniature.

### Music and sound

All sound is made in the browser with Web Audio (js/audio.js): there are no audio files, so it
costs nothing to download and plays offline. The music is generated as it plays, in the manner of
a gamelan: a five-note slendro-like scale, a core melody on the saron with the bonang running ahead
of it, kenong and kempul marking the phrase, a bamboo flute, and the big gong closing each 16-beat
cycle in an A A B A form. The campaign adds interlocking kompang drums; election night has a low
heartbeat and a clock; fights quicken the drums. Effects: the gong for a new month, rally horns,
crowds and drums on the battle stage, a cheer or a groan, a run up the scale when a seat changes
hands, a soft ping for every seat declared on counting night, fireworks and a fanfare. Browsers only
allow sound after the first tap or key press. The speaker button, the M key and the menu turn it
off, or set music and effects to Soft or Full.

### Offline play

The first visit stores the game itself in the browser (a service worker, `sw.js`): its scripts, styles,
the list of elections and the latest election, about 1 MB. Every other election, language, biography
and the music is stored the first time it is used, so the game then opens and plays without internet
for everything already opened, with saves on the device. It can be installed to a phone's home screen
(`manifest.webmanifest`). Because file names carry a content hash, a new version downloads only the
files that changed and copies the rest from the old copy; players see "A new version of the game is
ready" with a Reload button. Pages come from the network first (at most 4 seconds), with the stored
copy as the fallback. `scripts/build_site.mjs` stamps the version and file lists into `sw.js`; the
unstamped file in the repository caches nothing, so local development always loads fresh files. `?sw=0`
stops the page from registering it.

### Languages

The game is in **Bahasa Melayu, English, 中文 and தமிழ்**. Pick one on the title screen or in the menu;
the choice is remembered, and `?lang=ms|en|zh|ta` in the address forces one. On a first visit the
browser's language is used if it is one of the four.

Seat names and candidates' names stay as they appeared on the ballot. Party names, states, units,
news and the almanac are translated. English text is the key: `js/i18n/<lang>.js` maps each English
string to its translation, and `node scripts/check_i18n.mjs` lists anything missing or stale.

### Jentera: the armies

Armies are *jentera*, party campaign machinery, and they are tied to the people of each seat.
A unit can only be raised where its community or livelihood is present, and it is strongest
among its own voters.

* **Core**, available everywhere: Petugas (party workers), Penceramah (speakers), Pasukan Poster,
  the party newspaper (until 2012), Pasukan Siber (from 2008), the Wanita and Pemuda wings, and
  PACA (polling and counting agents).
* **Community**, by the electoral roll of the seat: Pasukan Kompang, Jemaah Surau and Perguruan
  Silat in Malay-majority seats; Lion Dance troupes, Kopitiam circles, Huiguan (clan
  associations) and New Village committees in Chinese communities; Estate unions, Urumi Melam
  drummers, Temple committees and Sewadar in Indian and Sikh communities; Tok Batin councils in
  Orang Asli areas; Siamese temple committees in the north; the Kristang of Melaka; the Peranakan.
* **Bangsa Johor**, in Johor seats only. The tiger effect: at home in Johor it fights 30% harder,
  it counts for every community when the muhibbah bonus is worked out, and each Bangsa Johor
  unit on your side lowers the enemy's strength by 7% (up to 14%).
* **Livelihood**, by the land: FELDA settlers, padi farmers, fishermen, tin miners, factory
  workers, civil servants (government parties only), students in campus seats, hawkers in the towns.

Mix the communities of a seat in one force and it earns the **muhibbah** bonus.

The game has a built-in almanac (the `?` button) with the full rules and unit tables.

## History mode and the issue of the day

A new game asks one more question: **As it happened** (史实) or **Free play** (虚构).

In *As it happened*:

- **Real turning points arrive when their conditions hold in your game.** There are 36 of them, from Merdeka
  to the 2023 state elections: the MCA crisis of 1959, 13 May, the Barisan Nasional, the Kelantan emergency,
  Team A against Team B, Semangat 46, Reformasi, the Barisan Alternatif, Pakatan Rakyat, the Perak crisis,
  Bersatu, Muafakat Nasional, the Sheraton Move, the anti-hopping law and more. Each card shows what really
  happened, the conditions that are true in your game, and what it changes. The Sheraton Move, for example,
  needs Bersatu leading the government with PKR beside it, no date fixed for the handover, Azmin Ali sitting
  for PKR, and a majority available with UMNO and PAS. Fix the date, or make peace with Azmin, and it never
  comes. When the party that decides is yours, you choose; one choice is always the course history took.
  The History tab at party HQ lists what has happened, what was averted and what is still ahead.
- **Flags travel only as far as they really do.** Each party has ground it can and cannot win: PAS fights at
  a discount in Chinese-majority city seats and its support there has a ceiling, the DAP likewise in the
  Malay countryside. The seat panel and the campaign preview show the ground as home, fair, hard or hostile.
- **People remember.** Family ties, mentors, allies and rivals (js/game/relations.js, dated, so Mahathir and
  Anwar are mentor and protégé in 1990, rivals in 2000 and allies in 2018) move MPs' loyalty, the odds of
  wooing a defector and how a pact proposal is received.

*Free play* switches all three off: no script, no old loyalties, any party can win anywhere.

In both modes an **issue of the day** comes up every few months, 47 in all, each tied to its era: citizenship
in the 1950s, the national language, the New Economic Policy, hudud, the UEC, fuel subsidies, the GST, ICERD,
Jawi in the textbook, lottery shops. You pick one of three stands or say nothing. A stand moves support among
the voters it speaks to (by community, by city, town or countryside) wherever your party has a following, and
may cost or earn influence, funds and your partners' goodwill. Saying nothing costs a little everywhere.
The other parties take their own stands, and you see whom each one sided with. The **?** on each stand
explains why each group of voters reacts the way it does.

The events and their rules are in js/game/history.js; the issues are in js/game/issues.js.

Every real politician has a **biography card** (列传), opened from the MP card: the real record of the general
elections they stood in (data/careers.json, built by scripts/build_careers.py from the sixteen scenarios), the
parties they led, their documented ties, and, for the better-known figures, a short written biography in four
languages with a link to Wikipedia (data/bios.json).

## What is real and what is not

| Real | Estimated | Invented |
| --- | --- | --- |
| Seat borders for every delimitation, 1954 to 2018 | Ethnic mix of seats before 1986, interpolated from the 1986 roll and calibrated to the published national electorate | Everything after the opening month |
| Every candidate, party, vote count and winner, 1955 to 2022 | Urban, semi-urban, rural class of older seats | Character ratings (Karisma, Pentadbiran, Strategi, Kesetiaan), derived from each politician's record |
| State governments formed after each election | Land-use tags such as padi, FELDA, estate and tin | The cartoon portraits and the redrawn party emblems |
| Electoral-roll composition 1986, 1993, 2013, 2018, 2022 | | |
| Household income and poverty by seat (DOSM, recent scenarios) | | |

Portraits are cartoons, drawn in the browser. Prominent politicians have hand-tuned features;
everyone else is generated from their name, sex, community and age. See `docs/AVATARS.md`.

Party emblems are simplified redrawings in each party's colours. To use official logo files,
drop them into `assets/logos/` and list them in `assets/logos/manifest.json`.

## Rebuilding the data

The files in `data/` are generated by `scripts/build_data.py` from public datasets.
See [`docs/DATA.md`](docs/DATA.md) for sources, licences and the exact steps.

### MPs' stats

The 796 MPs with a biography have charisma, administration and strategy rated from their documented
record (offices held, party roles, known strategists and orators), with a one-line basis for each, in
research/traits/ratings.json (brief: research/traits/BRIEF.md). Loyalty starts from the party
(PARTY_LOYALTY in js/game/rules.js: PAS and DAP high, Bersatu low) and moves with the person's record:
party switches, expulsions and breakaways lower it, a long career through a party's hard times raises it.
Candidates without a biography lose loyalty for each change of party in the candidate records.
`python3 scripts/build_traits.py` writes these into the scenarios; run it after scripts/build_data.py.

## Tests

```bash
node tests/sim.mjs
```

Plays every scenario for ten years with all parties under computer control and checks the
game state stays consistent. `node tests/sim.mjs GE-12 240` plays one scenario for 240 months,
and `RULES=classic node tests/sim.mjs` uses the Three Kingdoms rules. `node tests/campaign.mjs`
plays four scenarios to their first campaign and checks nomination day, rallies, buses and the vote.
`node tests/history.mjs` plays every scenario in history mode and prints the events that fired;
`PLAYER=BERSATU ASK=alt node tests/history.mjs GE-14 60` takes the road history did not.
`node tests/pace.mjs` checks that at 2 or 3 months per turn every election still falls on its month, with nomination day the month before.

## Credits and licences

* Election results and constituency boundaries: the **Malaysian Election Corpus (MECo)** by
  Thevesh Thevananthan, the data behind [electiondata.my](https://electiondata.my). CC0.
* Electoral-roll composition by seat: **Tindak Malaysia**. The 2013, 2018 and 2022 files are
  CC BY 4.0; the 1986 and 1993 files are CC BY-NC-SA 4.0.
* Household income and poverty by parliament: **Department of Statistics Malaysia (DOSM)** via
  [data.gov.my](https://data.gov.my) and OpenDOSM. CC BY 4.0.
* Visual style after [Civ Malaysia](https://civ-malaysia.vercel.app/).

Because the scenario files include figures derived from Tindak Malaysia's CC BY-NC-SA data, the
contents of `data/` may be shared and adapted for **non-commercial** use only, with attribution
and under the same licence. This project is not affiliated with any political party, the
Election Commission, or the game series that inspired it. Party names and the names of
politicians are used to describe the public electoral record.

## Election results and the desktop layout

On election night, click any seat on the count map (or in the "Every seat" list) to see its result: each candidate, votes, share and majority. Votes are an estimate from the seat's electorate and turnout. The seat panel keeps the latest general election or by-election result.

Screens wider than 1180px use a dashboard layout: a left column with the House, state governments and news, a taller top bar, and a wider seat panel.

## Pace

A turn covers one, two or three months (new games default to three). Choose it on the party screen, or change it mid-game from the menu.
The calendar never skips the month before polling day: nomination day and the campaign weeks happen as before, and polling day
lands in its own month.

## Party theme music

Playing DAP, the generated music gives way, all game long (months, campaign, fights, election night), to the instrumental "Berjuang Untuk Rakyat Malaysia"
(assets/music/dap.mp3, supplied by the project owner). It was softened for play under the game: treble rolled off, gentle
compression, -23 LUFS with peaks at -10 dB, fades at both ends so it loops cleanly. Sound effects still play over it;
the Music volume setting applies. Other parties can get a theme the same way (THEMES in js/audio.js).
