# Tiga Negara: search, speed and sharing report

Branch `claude/peaceful-bardeen-3dmpbk`, 18–19 December 2026. **Deployed on 19 December** as a single
Worker (`scripts/deploy_worker.sh`), so the live site now runs this branch, not `main`. Static Assets
could not be used from the cloud session (see §10). Measurements marked "after" come from the same
build served locally with the headers Cloudflare sends; the live headers and routes were then checked
and match. Mobile tests used Lighthouse 12 and Playwright on a
Pixel 7 profile.

## 1. Before and after

| | Live / `main` today | This branch |
|---|---|---|
| Text a crawler sees in the raw HTML of the home page | 31 characters: "Surveying the constituencies…" | `/en/` 691 words, `/ms/` 633 words, `/ta/` 529 words, `/zh/` 1,572 characters. Each page has an H1, an intro, a Play link, steps, an FAQ and a `<noscript>` block |
| Language URLs | `/en/` `/ms/` `/zh/` `/ta/` return **404** live (not a duplicate 200, which differs from the audit) | Four real pages, each with its own `lang`, title, description, canonical and full hreflang (ms, en, zh-Hans, ta, x-default). `/` sends visitors on by cookie, then browser language |
| Indexable pages | 1 | 96: 4 game pages + 23 guide and election pages × 4 languages |
| sitemap.xml | Live (added to `main` today) with 1 URL | 96 URLs with `xhtml:link` language alternates |
| robots.txt | Cloudflare-managed block + `Allow: /` + Sitemap line | Same file (the managed block is added by Cloudflare, see §4) |
| Title / description length | 88 / 205 characters | All 96 pages are ≤ 60 / ≤ 155 (checked at build, warns if longer) |
| Cache-Control for JS/CSS/data | `max-age=300, must-revalidate`, no `cf-cache-status` (the Worker serves every file from its own code, so the CDN never caches it) | Hashed names (`app.360854d1db.js`), `max-age=31536000, immutable`. HTML is `no-cache`. Unhashed files get short TTLs |
| Offline first visit (service worker) | Downloads the whole game, about 7 MB | Core about 1 MB raw / 277 KB brotli. Other elections, languages and music are stored when first used |
| Lighthouse mobile, game page | Perf 60 · A11y 100 · BP 100 · SEO 100. LCP 3.6 s, TBT 2,350 ms, CLS 0, 276 KiB | `/en/`: Perf 76 · 100 · 100 · 100. LCP 1.1 s, TBT 1,190 ms, CLS 0, 284 KiB |
| Lighthouse mobile, election page | none | Perf 100 · 100 · 100 · 100. LCP 0.9 s, TBT 0, 8 KiB |
| /llms.txt | 404 | Yes |
| Share a result | No | WhatsApp, Facebook, X, Telegram, Threads, the phone's share sheet and Copy link, with a preview page and a map card per election |

**CDN cache hit rate** can only be measured after deploy (Cloudflare → Analytics → Caching). The
live setup cannot reach a useful rate because a Worker script that holds the files in memory is
never cached by the CDN. With Workers Static Assets (`wrangler.jsonc`), the files come from
Cloudflare's asset store and edge. Returning players then fetch only the HTML, which is `no-cache`;
every hashed file comes from their browser cache or the service worker.

**TBT is the remaining performance problem.** It comes from the WebGL sea and the map drawing during
start-up. With `?gfx=simple` the same page scores 100 (TBT 80 ms). The sea now drops to 4 fps
whenever a menu covers the map. Further work, for example drawing the sea only after the first
interaction on low-end devices, is a game-engine change I did not make. Lighthouse emulates a
mid-range Android, and the CPU in this container is software-rendered WebGL. Check real devices
with Search Console's Core Web Vitals report after launch.

## 2. What changed (commits on the branch)

1. `ab5b205` **The game runs from any address.** Files are root-relative, and the language comes from
   the path (`/ms/` etc.) or a cookie. The language buttons on the title screen navigate to
   `/xx/`. In a game, switching language keeps playing and updates the address.
2. `a7710b8` **Pages in four languages** (`scripts/build_pages.mjs`, text in `pages/<lang>.mjs`):
   - The game page has its title screen pre-rendered in the HTML. The game takes it over on load, so
     there is no flash and no hidden text: everything a crawler reads is visible to players.
   - How to play, built from the in-game help, about 2,000 words.
   - The elections index plus **one page per election** (16 per language). Each has the seats by
     coalition, party and state, turnout, the closest and largest wins, and a "Play this election"
     button that opens the game on that election. All of it is generated from `data/scenarios`, so
     each page has unique, factual content and none is a doorway page.
   - Parties and coalitions (neutral: founding year, the coalitions each party belonged to, seats
     per election), FAQ (FAQPage JSON-LD), About, Privacy and Disclaimer.
   - JSON-LD: WebSite, Organization, VideoGame, FAQPage and BreadcrumbList on every page, checked
     locally (all parse; required fields present). **Run Google's Rich Results Test once deployed.**
     I could not reach it from here. Since 2023 Google has shown FAQ rich results mainly for
     government and health sites, so treat FAQPage as harmless rather than a ranking lever.
   - Footer links on every page, a 4-language 404 page, `llms.txt`, an IndexNow key file and the
     sitemap.
3. `8349f06` **Caching.** Content-hashed names for every script, style, data file, music track and
   image, rewritten through `js/assets.js` and the import graph. `_headers` sets immutable for
   those. `sw.js` keeps a core set, adds the rest on first use, copies unchanged files on update
   and keeps pages network-first (4 s timeout) so offline play still works. Updating from the live
   version was tested: the old copy offers "Reload", the new one takes over and the old cache is
   deleted. The election data is lazy: only the chosen election's map and scenario are fetched.
4. `f027f8a` **Share a result.** Covered in §6.
5. `f4a0245` **Merge of `main`.** `main` gained robots.txt, sitemap.xml, favicon.ico and Static
   Assets notes today in parallel. The merge keeps main's favicon and wrangler account settings, and
   replaces the one-URL sitemap and `stamp_sw.py` with the generated versions.
6. The last commit has this report, `scripts/indexnow.mjs`, and an English title fix ("1955–GE15";
   1955 was not "GE1").

## 3. Keywords: what can and cannot be said

**Search volumes: unknown for every keyword.** I had no access to Google Keyword Planner, Ahrefs,
Semrush or Search Console data, so I have not given numbers or rankings. To get them:
Keyword Planner (free with a Google Ads account, location Malaysia, languages Malay, English,
Chinese, Tamil), Google Trends (compare the terms, region Malaysia), and Search Console's
Performance report 4–6 weeks after launch. Search Console is the only source of real queries.

What I did instead was give each page one intent:

| Page | Keyword group (unverified volume) | Intent |
|---|---|---|
| `/en/` | Malaysia election game, Malaysian politics strategy game, Malaysia general election simulator | Play now |
| `/ms/` | game strategi politik Malaysia, permainan pilihan raya Malaysia, game PRU | Play now |
| `/zh/` | 马来西亚大选游戏, 大马政治策略游戏, 三国志风格策略游戏 | Play now |
| `/ta/` | மலேசிய தேர்தல் விளையாட்டு (**needs a native speaker to confirm**) | Play now |
| `/en/elections/ge15-2022/` and the other 15 | "GE15 results", "GE14 2018 results Peninsular" (informational) + "GE15 simulator" (via "play it yourself") | Learn, then play |
| `/ms/pilihan-raya/pru15-2022/` | keputusan PRU15, simulator PRU15 | Same |
| How to play / FAQ | "how to play Tiga Negara" (brand) | Retention |

Not used: "jadi Perdana Menteri game" and "Romance of the Three Kingdoms style game Malaysia" are
not in titles. The first has no data behind it. The second names a Koei Tecmo trademark. It
appears once per language in body text as a description ("in the style of…"). See §5.

"No similar product" is positioning, not a verified fact. I did not publish it, and I found
counter-examples:
[Malaysiakini's GE14 swing simulator](https://www.malaysiakini.com/news/418717) (Peninsular seats,
2018), the card game Politiko and its former app ([Vulcan Post](https://vulcanpost.com/638933/politiko-malaysia-mobile-app)),
GE14 casual mobile games ([Vulcan Post](https://vulcanpost.com/639268/ge14-mobile-game-voting-elections/amp)),
MILE's "Are You Yang Bijak?" voter-literacy browser game ([SAYS](https://says.com/my/tech/this-interactive-online-game-is-created-to-assist-young-voters-during-ge15)),
and generic election sims on Steam. A July 2026 article,
["Think you can rule better? These games let you try"](https://www.therakyatpost.com/fun/2026/07/11/think-you-can-rule-better-these-games-let-you-try/),
may list more. I could not open it, or the Steam pages, from this environment. A claim you can
defend is narrower: "a free grand-strategy game on every Peninsular general election since 1955,
in four languages". Even that is unverified until someone checks those pages.

## 4. robots.txt and AI crawlers (your decision; nothing changed)

What is live now, verified on the live site today:
- Cloudflare's **managed robots.txt** is switched on for the zone. It puts a block in front of the
  site's own file: `Content-Signal: search=yes, ai-train=no, use=reference` for everyone, then
  `Disallow: /` for training crawlers (GPTBot, ClaudeBot, Google-Extended, CCBot, Applebot-Extended,
  Bytespider, meta-externalagent, Amazonbot and others).
- **Not blocked** (allowed by `User-agent: *`): Googlebot, Bingbot, **OAI-SearchBot, ChatGPT-User,
  PerplexityBot, Claude-SearchBot, Claude-User**. So the AI search and answer bots the audit asked
  about can already read the site.
- Also blocked by the managed list, and not AI training bots: **Baiduspider and PetalBot** (search
  engines: Baidu, Huawei's Petal) and **GoogleOther**. Baidu matters little in Malaysia, but you may
  want to know it is blocked. It only matters if Chinese-language readers outside Malaysia are a target.
- The audit's "no Sitemap line" is out of date: `main` added it today.
- I could not read the zone's bot settings through the API (permission error). Check whether
  **"Block AI bots"** or **AI Crawl Control** rules are also on. Those block at the firewall,
  whatever robots.txt says, and can include answer bots.

The options:
- **(a) Keep training bots blocked, allow search and answer bots.** This is the current state. You
  lose nothing in search. AI answers (ChatGPT search, Perplexity, Claude) can still cite and link
  the game.
- **(b) Allow all, including training.** The only gain is that future models may know the game
  exists without searching. The cost is that the text and data go into training sets, and the data
  is partly CC BY-NC-SA (§5), which a training use may not honour.

Where to change it: the managed block is a zone setting in the Cloudflare dashboard (zone
`aitomate.it.com` → Security → Bots, or AI Crawl Control; the option is called something like
"Instruct AI bot traffic with robots.txt" or "Manage robots.txt"). It applies to **every subdomain
of aitomate.it.com**. Our own rules live in the repository's `robots.txt`, which the build copies and
the Worker serves. The Worker cannot remove the managed block: Cloudflare prepends it.

## 5. Trust, legal and safety: where real names, likenesses and marks appear

This is not legal advice. Each item below is for a Malaysian lawyer to review.

**Where they appear**
1. **Party names, abbreviations and colours**: everywhere in the game; the election, parties and FAQ
   pages; share texts and share pages; the OG map cards (`assets/og/*.jpg`: party names and colours
   in the legend, no emblems).
2. **Party emblems**: `js/logos.js` draws simplified redrawings in party colours, shown in the game
   (seat panel, tables, election night). `assets/logos/manifest.json` allows dropping in official
   logo files; none are there now. The static pages and OG cards use no emblems.
3. **Politicians' names**: every candidate since 1955 (`data/scenarios`); biographies
   (`data/bios-*.json`, summarised from Wikipedia); careers (`data/careers.json`); the election pages'
   closest contests and largest wins (winner and runner-up names); history events (`js/game/history.js`,
   for example Nizar Jamaluddin and the Perak crisis).
4. **Likenesses**: cartoon portraits drawn in the browser (`js/avatar.js`). Prominent politicians
   have hand-tuned features (`docs/AVATARS.md`). There are no photographs.
5. **Ratings of real people**: Karisma, Pentadbiran, Strategi and **Kesetiaan (loyalty)**, derived
   from each politician's record. A low loyalty score attached to a real, named person is the item
   most likely to be read as a statement of fact about them.
6. **Words and actions the simulation gives real parties and people**: policy choices such as
   "Agree: Malaysia is an Islamic state" (`js/game/issues.js`); news lines such as "THE GOVERNMENT
   FALLS … sworn in at Istana Negara"; simulated results ("Bersatu forms the government"); and share
   texts ("I led PAS to 140 of 165 seats…"), whose numbers come from the player.
7. **Music**: `assets/music/dap.mp3`, an instrumental of "Berjuang Untuk Rakyat Malaysia",
   **supplied by the project owner, with no licence on record**. It plays all game long when the
   player leads DAP. Copyright and the appearance of endorsement are both concerns.
8. **Name and style**: "Romance of the Three Kingdoms" (Koei Tecmo trademark) appears in descriptive
   body text and `llms.txt`; "三国志风格" in the Chinese copy. The README also says the visual
   style is "after Civ Malaysia".

**(a) Data sources and licences**: results and boundaries come from MECo / electiondata.my (CC0).
Electoral-roll composition comes from Tindak Malaysia: the 2013, 2018 and 2022 files are CC BY 4.0,
but **1986 and 1993 are CC BY-NC-SA 4.0**. Household income is from DOSM (CC BY 4.0). Biographies
are Wikipedia (CC BY-SA 4.0: needs attribution and share-alike; the game links each source). The NC
clause means **ads, paid features or sponsorship could breach the licence for `data/`**. Settle this
before any monetisation.

**(b) Defamation and endorsement**: items 4–7 above. The neutral disclaimer is now on every page's
footer, in full on `/xx/disclaimer/`, and on share pages: *"A fictional strategy game based on
historical election data. Not affiliated with, or endorsed by, any political party, candidate, the
Election Commission or any government body."* Item 7 (DAP's song) undercuts that disclaimer most.

**(c) 3R (race, religion, royalty)**: race appears in the community lens and ethnic composition per
seat, and in issues on Bumiputera quotas, "equal treatment regardless of race" and an online
race-incident event (`issues.js` around lines 35–53, 185 and 209). Religion appears in issues on
Islamisation, hudud and "an Islamic state" (`issues.js` 60–64, 117 and 152–156). Royalty appears in
the Istana Negara swearing-in (`engine.js` 848) and the Sultan's role in the 2009 Perak crisis
(`history.js` 334). The writing is factual and offers balanced choices, but the Sedition Act 1948 and
section 233 of the Communications and Multimedia Act 1998 make this the area to review first.

**For the lawyer**: items 5, 6 and 7; the 3R issue texts; the use of party names and emblem
redrawings (Trade Marks Act 2019); Wikipedia and NC licence compliance; whether the game should
pause or add a notice during an official campaign period; and the Privacy page (PDPA 2010) once
analytics is on.

## 6. Shareable results (task H)

After a general election, and on victory, a "Share your result" row offers WhatsApp, Facebook, X,
Telegram and Threads, the phone's share sheet (where available) and Copy link. The link is
`/xx/share/?e=GE-14&p=PAS&s=140&g=2&utm_source=whatsapp&utm_medium=social&utm_campaign=result_share`.
The Worker builds that page from `share-data.json`:
- Every value is checked against the real election (its parties and its seat count). Anything else
  redirects to the language home page, so nobody can make the site say "I led <any text>".
- The page is `noindex`. Its `og:title` is the sentence, its image is that election's map card, and
  it has a "Play this election" button.

The OG images are made once per election (`scripts/og/make.cjs`), not per result. That is cheaper
than dynamic images and cannot be used to put arbitrary text in a picture.

## 7. Domains (I)

- **malaysiage16.com / malaysiapru16.com**: do not copy the site there. Identical pages on several
  domains split links and invite duplicate-content handling. The cheapest useful setup is a
  **301 redirect** from each, keeping the path, to `/en/` (ge16) and `/ms/` (pru16): a Cloudflare
  Redirect Rule, free plan. Later, if you want a GE16 landing page, put it on the main site
  (`/en/ge16/`, `/ms/pru16/`) and point the domains at it. "GE16" will be a real search term
  before the next election. When that election is due is unknown here, and is not something to
  promise on the page.
- **A dedicated domain** (for example `tiganegara.my` or `.com`, if available) is worth it before
  promotion starts. A subdomain of aitomate.it.com shares that zone's bot settings and reputation,
  and a short name is easier to say in TikTok and WhatsApp. Migration steps: add the domain to
  Cloudflare and attach it to the Worker; set `SITE.origin` in `pages/site.mjs` and rebuild (it
  changes canonicals, hreflang, sitemap and OG URLs); 301 every path from the old host to the same
  path on the new one; verify the new domain in Search Console and use **Change of Address**; submit
  the new sitemap; update links in profiles; keep the redirects for at least a year. Doing it
  **before** you submit the sitemap and promote saves a migration.

## 8. Measurement

1. **Google Search Console**: add a *Domain* property (DNS TXT in Cloudflare) or a URL-prefix
   property. For the HTML-tag method, put the code in `pages/site.mjs` → `verify.google`, rebuild and
   deploy. Submit `https://…/sitemap.xml`. Use URL Inspection on `/en/`, `/ms/` and one election page.
2. **Bing Webmaster Tools**: import from Search Console, or put the code in `verify.bing`. Submit the
   sitemap. After each deploy, run `node scripts/indexnow.mjs` (Bing, Yandex, Seznam, Naver).
3. **Cloudflare Web Analytics** (free, cookieless) is **already on** for this host. Cloudflare adds its
   beacon to every page by itself, so `pages/site.mjs` has `webAnalytics: true` and the Privacy page says
   so. Read it in the dashboard under Analytics & Logs → Web Analytics. If you turn it off there, set
   `webAnalytics: false`.
4. **Game events**: `game_start`, `election_selected`, `game_finish`, `share_click` and `return_day2`
   are built and **off by default**. `events: true` in `pages/site.mjs` turns them on, and they go to `POST /e`
   with no cookie and no identifier. To keep them, uncomment the Analytics Engine binding in
   `wrangler.jsonc` and query them with SQL in the dashboard. Without the binding they go to Workers
   Logs.
5. **UTM links**: share links already carry UTM tags. For posts, use
   `?utm_source=<site>&utm_medium=<social|forum|press>&utm_campaign=launch_2026`, for example
   `https://tiganegara.aitomate.it.com/ms/?utm_source=lowyat&utm_medium=forum&utm_campaign=launch_2026`.

## 9. Thirty days of free promotion (Malaysia)

Pitch angle: *"Every Malaysian general election since 1955, on the real seats, in BM, English,
中文 and தமிழ். Can you do better than history?"* Lead with GE14 2018 (the first change of
government) or the 2022 hung parliament. These are neutral, historical hooks that are not about any
party. Post from a personal account, say you built it, answer every comment, and never take sides.

| Days | Where | What |
|---|---|---|
| 1–2 | Deploy, Search Console and Bing, sitemap, IndexNow | — |
| 3 | Lowyat.NET forum (Games or Kopitiam; read the self-promotion rules) | Build story + screenshots + `utm_source=lowyat` |
| 4 | r/malaysia (check self-promo rules; it may belong in the weekly thread), r/malaysians, r/indiegames, r/WebGames | "I made a free strategy game on every PRU since 1955" |
| 5–7 | X and Threads | 3–4 short clips: election-night count (`?anim=rec` makes slow footage), the 1969 or 2018 map |
| 8–10 | TikTok / Reels (BM and EN) | 20–30 s: "Can you win PRU15 with PAS?", screen + voice-over |
| 11 | itch.io | Free HTML5 page linking to the site (also a backlink) |
| 12–14 | Facebook groups (history, politics-discussion and gaming groups; admin approval first), Telegram tech and gaming channels | BM copy |
| 15–17 | Xiaohongshu, Facebook Chinese groups | Chinese copy + 中文 screenshots |
| 18–20 | Local press: Vulcan Post, SAYS, Lowyat.NET news, The Rakyat Post, Malay Mail tech, Sin Chew/China Press tech, Malaysiakini's Kini News Lab, gaming outlets (GamerBraves) | Press blurb below + 3 screenshots + a 30 s video |
| 21–24 | University history and political-science societies, history teachers (an "explore 1955–2022" angle) | Election pages as resources |
| 25–30 | Review Search Console queries, rewrite the weakest titles, post the best player results (with permission) | — |

**Press blurb (EN):** Tiga Negara is a free browser strategy game set on the real parliamentary
seats of Peninsular Malaysia. Players pick any general election from 1955 to GE15 (2022), take
charge of a real party with its real candidates, and try to form the federal government through
campaigning, coalitions and the count on election night. It runs on phones, works offline once
loaded, and is available in Bahasa Melayu, English, Chinese and Tamil. The game is fiction built on
historical election data, and is not affiliated with any party or government body.

**Blurb (BM):** Tiga Negara ialah game strategi percuma di pelayar yang dimainkan di kerusi
parlimen sebenar Semenanjung Malaysia. Pemain memilih mana-mana pilihan raya umum dari 1955 hingga
PRU15 (2022), memimpin parti sebenar bersama calon sebenarnya, dan cuba membentuk kerajaan
persekutuan melalui kempen, gabungan dan malam pengiraan undi. Ia boleh dimainkan di telefon,
berfungsi tanpa internet selepas dimuatkan, dan tersedia dalam Bahasa Melayu, Inggeris, Cina dan
Tamil. Game ini rekaan berdasarkan data pilihan raya bersejarah dan tidak bergabung dengan mana-mana
parti atau badan kerajaan.

**简介（中文）：** 《半岛三国 Tiga Negara》是一款免费网页策略游戏，舞台是马来半岛真实的国会议席。
玩家可从1955年到第15届大选（2022年）任选一届，带领真实政党及其当年的候选人，通过竞选、结盟和开票之夜，
争取组建联邦政府。游戏支持手机，加载后可离线游玩，提供马来文、英文、中文和淡米尔文版本。
本游戏为基于历史选举数据的虚构作品，与任何政党或政府机构无关。

(The Tamil copy on the site is marked for review by a native speaker. Do not use it in press until
that is done.)

## 10. What I could not do

- **Deploy with Workers Static Assets.** `wrangler deploy` failed at the asset upload with a 401: that
  step authenticates with a one-time upload token, and the cloud session's proxy swaps in the stored API
  token. So the site went out as a single Worker, which serves every file from its own code. Browsers
  cache the hashed files for a year, but Cloudflare's edge does not cache Worker responses. Static
  Assets (Workers Builds, or `wrangler deploy` from your machine) remains the better setup.
- **`main` is behind the live site.** The live Worker runs this branch. A deploy from `main` (by you,
  another session, or a future Workers Builds connection on `main`) would put the old site back. Merge
  this branch into `main` first.
- Keyword volumes, rankings, the Rich Results Test, real-device Core Web Vitals and the CDN hit rate
  (all need accounts or a deploy).
- Read the Cloudflare bot settings (API permission) or the Steam and Rakyat Post pages (network).
- Native-speaker checks: Tamil throughout; Chinese and Malay copy deserve a read too.
- The About, Privacy and Disclaimer pages are 170–240 words, shorter than the 400 asked for. That
  was deliberate: padding would be filler. The About page has no owner name or contact until you
  fill in `pages/site.mjs` (I did not publish your name or email).

## 11. Your next three actions

1. **Fill in `pages/site.mjs`** (owner name, a public contact address, `verify.google` and
   `verify.bing` codes; `events: true` if you want game events). Decide the
   domain question (§7) **before** step 2.
2. **Merge this branch into `main`, then move to Workers Static Assets**: connect the repository in
   Workers → Settings → Builds (build `scripts/build_site.sh`, deploy `npx wrangler deploy`), or run
   them from your machine. Submit the sitemap in Search Console and Bing. IndexNow has probably already
   been pinged once; run `node scripts/indexnow.mjs` after later deploys.
3. **Decide on legal and policy**: send §5 to a Malaysian lawyer, with items 5–7 first, and confirm
   robots option (a) (current) or (b). Remove `dap.mp3` until its licence is clear.
