# Avatars and party emblems

Three dependency-free ES modules draw every face and badge in the game as inline SVG.
Nothing is downloaded and no photograph or official logo file is stored in the repo.

| File | Exports |
| --- | --- |
| `js/avatar.js` | `avatarSVG(person, opts)`, `avatarParams(person, override?)` |
| `js/avatar-stars.js` | `STARS` — hand-tuned overrides keyed by `candidate_uid` |
| `js/logos.js` | `PARTY_STYLE`, `partyLogoSVG(code, size)`, `partyColor(code)`, `partyInk(code)` |

Open `tests/gallery.html` (serve the repo root, e.g. `python3 -m http.server`) to see all
emblems, a spread of procedural portraits, the ageing strips and every star.

## How the generator works

```js
avatarSVG({ id: 'F0G2M', name: 'Hashim bin Awang', sex: 'M', ethnicity: 'Malay',
            age: 50, party: 'UMNO', year: 1959 }, { size: 96, ring: true })
```

* Returns an `<svg viewBox="0 0 100 100">` string: a head-and-shoulders bust in flat colour with
  two-tone shading, on a radial party-colour background inside a gold ring.
  `opts.bg` overrides the background, `opts.ring: false` drops the ring, `opts.override` merges a
  partial parameter object on top of everything (handy for editors and tests).
* **Deterministic.** Each trait draws one uniform number from `mulberry32(hash(trait + id))`, so
  the same `id` always gives the same person and changing one rule never reshuffles other traits.
* **Permanent traits** depend on the id only (plus sex / ethnicity ranges): skin tone, face shape,
  jaw, brows, eyes, nose, mouth, base hair colour.
* **Evolving traits** depend on `age` and `year`, using fixed per-person thresholds so they only
  ever move one way as a figure gets older: greying (black → salt-and-pepper → grey → white),
  receding / balding, glasses (likelier with age and from the 1970s), age lines from 60.
  Unknown age (`null`, `-1`) is treated as 48.
* **Headwear and attire** are chosen from sex + ethnicity + party + era, e.g. songkok for Malay men
  (more for UMNO and earlier decades); kopiah / serban and beards more often for PAS; tudung
  becoming common for Malay women from the 1980s and near-universal for PAS, with a loose
  selendang or a bare head with hair tied back before that; suits, bush jackets (1970s–80s),
  batik and open collars for men generally; baju kurung, kebaya, saree drape, cheongsam, blazer
  for women. A man whose name contains "Singh" has an even chance of a turban and beard.
  Skin tones are sampled from overlapping continuous ranges, never one tone per community.
* Gradient / clip ids are derived from a hash of the person and context, so many avatars can sit
  inline on one page. Typical size is about 3.3 KB (max about 4.9 KB).

`avatarParams(person)` returns the resolved parameter object (useful in tests and for debugging).

### Parameters

| Key | Values |
| --- | --- |
| `skin` | hex colour |
| `face` | `round` `oval` `square` `long` |
| `jaw`, `build` | 0–1 (narrow → wide jaw; slim → heavy) |
| `hair` | men: `side` `swept` `crew` `fringe` `wavy` `receding` `balding` `bald`; women: `bob` `perm` `bun` `tied` `shoulder` `long` `pixie` |
| `hairColor` | hex — pins the colour outright |
| `hairDark`, `greyOnset`, `grey`, `hairByAge` | base colour before greying; age at which greying starts; pin greyness 0–1; `hairByAge: false` = never greys |
| `brows` | `flat` `soft` `thick` `arched` `thin` |
| `eyes` | `almond` `round` `narrow` `hooded` |
| `nose` | `soft` `line` `broad` `pointed` |
| `mouth` | `smile` `neutral` `firm` `grin` |
| `glasses`, `glassesColor` | `none` `round` `rect` `halfrim` `rimless`; hex |
| `facialHair`, `facialHairColor`, `goateeLinked` | `none` `moustache` `goatee` `beard` `longbeard` `stubble`; hex; `false` separates moustache and chin tuft |
| `headwear`, `headwearColor`, `innerCap` | `none` `songkok` `kopiah` `serban` `turban` `tudung` `tudungLabuh` `selendang`; hex; `true` adds a contrast band under a tudung |
| `attire`, `attireColor`, `accent`, `tie`, `floral` | `suit` `bajuMelayu` `jubah` `batik` `bush` `shirt` `bajuKurung` `kebaya` `saree` `blazer` `cheongsam`; hex; hex (tie / trim / motif / blazer top); bool; bool |
| `lines` | 0, 1 or 2 (age lines; default from age) |
| `bindi`, `earrings`, `lipstick`, `lipColor` | bool, bool, bool, hex |

## Adding or overriding a star

Stars live in `js/avatar-stars.js`:

```js
export const STARS = {
  ZAT99: { name: 'Mahathir Mohamad', demo: { party: 'UMNO', year: 1995, born: 1925 },
    face: 'long', build: 0.3, headwear: 'none', facialHair: 'none', hair: 'side', greyOnset: 52,
    attire: 'bush', attireColor: '#8d949c',
    eras: [
      { until: 1975, attire: 'suit', attireColor: '#33363d', tie: true },
      { until: 2003 },
      { until: 2035, hair: 'swept', glasses: 'rimless', attire: 'suit', tie: true },
    ] },
};
```

1. Find the `candidate_uid` in `lookup_candidate.csv` and confirm it against the seats and
   years in `consol_ballots.csv` (several names are shared).
2. Add an entry with only the traits you are sure of — anything omitted stays procedural.
   Greying still follows age unless you set `hairColor`, `grey` or `hairByAge: false`.
3. Optional `eras`: the first entry whose `until` is ≥ the scenario year is merged over the base,
   so list younger looks first. `{ until: 2003 }` with nothing else means "base look until 2003".
4. `name` and `demo` (`party`, `year`, `born`, optional `sex`, `ethnicity`) are ignored by the
   generator; the gallery uses them to render the star. Reload `tests/gallery.html` to check.

Keep to neutral, publicly documented appearance (hair, glasses, facial hair, habitual headwear,
typical dress, rough build). The portraits are friendly medallions, not caricatures.

## Party emblems and colours

`PARTY_STYLE[code]` gives `{ color, ink, name, full }` — `color` is tuned as a map fill on dark
navy, `ink` is readable text over it. Coalitions use a `C:` prefix (`C:BN`, `C:PH`, …).
`partyColor(code)` / `partyInk(code)` fall back to a stable muted colour for unknown codes.

`partyLogoSVG(code, size)` returns a 64×64-viewBox badge: round for parties, a shield for
coalitions. Every emblem is an original simplified redraw inspired by the party's well-known
symbol and colours (keris, star, full moon, rocket, eye, hibiscus, scales, sailing boat …); where
the real symbol was uncertain the badge shows serif initials on the party colours. Unknown codes
get an initials badge in their fallback colour.

To add a party: add a `PARTY_STYLE` entry, then either an `EMBLEM[code]` drawing function or a
`LABEL[code]` short string in `js/logos.js`.

### Dropping in an official logo

Official logos are copyrighted / trademarked, so none ship with the repo. An owner who has the
right to use one can save it as `assets/logos/<CODE>.svg` (for example `assets/logos/UMNO.svg`)
and add the code to the `files` array in `assets/logos/manifest.json`
(`{"files": ["UMNO"]}`). The UI (`js/app.js`) then shows that file instead of the drawn emblem
and keeps using `partyLogoSVG` for every code not listed. `partyLogoSVG` itself never reads
files — it only draws — and `PARTY_STYLE` colours are unaffected by the override.
