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

1. **Choose an election.** All sixteen general elections are available, PRU 1955 to PRU15 (2022).
   Each starts from the real seat results and the real state governments.
2. **Choose a party.** Any party that won a seat that year, from UMNO, MCA and MIC to DAP, PAS,
   PKR, Amanah, Bersatu, Gerakan, Semangat 46, the Socialist Front and the rest.
3. **Play month by month.** One round is one month, twelve rounds a year.
   * 30 months after the start, and every five years after that, the **state elections** decide who governs each state.
   * Every 60 months the **general election** decides every seat and who forms the federal government.
   * Between elections, a seat changes hands when a campaign leaves you at least 8 points ahead:
     the MP crosses the floor, or a by-election is forced. From October 2022 the anti-hopping
     law applies, so only by-elections remain.

You win by leading the federal government after a general election.

### What you do with your turn

| Action | What it does |
| --- | --- |
| Develop | Raise a seat's Economy (income), Infrastructure (defence, faster recruiting) or Welfare (support for the sitting MP). |
| Raise jentera | Recruit campaign machinery in a seat you hold. Which units are on offer depends on who lives there. |
| Campaign | March jentera into a neighbouring seat. Their strength against the defenders decides the swing in support. |
| Ceramah | A rally in a seat that is close, for a quick lift before polling day. |
| Win over the MP | Persuade a rival MP to cross the floor (until the anti-hopping law). |
| Pacts | Agree with another coalition not to fight each other and to govern together. |
| Jelajah nasional | A national roadshow that spends influence to lift the national mood for your coalition. |

Each party is led by its real leader of that election (president, chairman or secretary-general),
who is its strongest officer for as long as they hold a seat.

Votes decide resources: seats pay dues, the party leading a state government collects most of
that state's revenue, and the federal government brings the largest income and the most influence.

### Animation and phones

Jentera march across the map, campaigns play out as a clash, seats change colour from the centre
outwards, and election night counts the seats one by one on a small map with a running tally.
Click, tap or press Space to skip any animation. The menu has **Animation: Full / Fast / Off**;
it defaults to Off when the device asks for reduced motion.

The game works on phones and tablets: the seat panel becomes a bottom sheet you can drag open,
dialogs fill the screen and the top bar folds into two rows. Pinch to zoom, drag to pan.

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
  the party newspaper (until 2012) and Pasukan Siber (from 2008).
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

## Tests

```bash
node tests/sim.mjs
```

Plays every scenario for ten years with all parties under computer control and checks the
game state stays consistent. `node tests/sim.mjs GE-12 240` plays one scenario for 240 months.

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
