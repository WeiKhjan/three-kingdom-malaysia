// English text of the published pages (scripts/build_pages.mjs). Factual and non-partisan: every number on
// an election page comes from data/, and nothing here praises or blames a party or a person.
export default {
  lang: "en", htmlLang: "en", ogLocale: "en_MY", label: "EN", name: "English",
  paths: { home: "", howto: "how-to-play", elections: "elections", parties: "parties-and-coalitions", about: "about", faq: "faq", privacy: "privacy", disclaimer: "disclaimer" },
  electionSlug: (n, year) => (n ? `ge${n}-${year}` : `${year}`),
  months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  date: (d, m, y, M) => `${d} ${M[m]} ${y}`,

  // ---- search results and link previews (titles at most 60 characters, descriptions at most 155)
  meta: {
    home: { title: "Tiga Negara – Malaysia Election Strategy Game (1955–GE15)", desc: "Free browser strategy game on Peninsular Malaysia's real parliament seats. Pick any election from 1955 to GE15, lead a real party and form the government." },
    howto: { title: "How to Play Tiga Negara – Malaysia Election Game Guide", desc: "Rules of Tiga Negara: seats, jentera, turun padang, campaigns, coalitions and elections. Learn how to win the Dewan Rakyat in this Malaysian strategy game." },
    elections: { title: "Malaysian General Elections 1955–2022: Results by Year", desc: "Every Malaysian general election from 1955 to GE15 (2022): seats won in Peninsular Malaysia by party and coalition, turnout and the government formed." },
    parties: { title: "Malaysian Political Parties and Coalitions, 1955–2022", desc: "Malaysia's parties and coalitions, from the Alliance to Pakatan Harapan and Perikatan Nasional, and the Peninsular seats each won at every election." },
    about: { title: "About Tiga Negara – a Malaysian Election Strategy Game", desc: "Who makes Tiga Negara, where its election data comes from and how to get in touch. A free, non-partisan civic-education game about Malaysian elections." },
    faq: { title: "Tiga Negara FAQ – Malaysia Election Strategy Game", desc: "Answers about Tiga Negara: is it free, which elections it covers, why Sabah and Sarawak are not on the map, where the data comes from, and playing offline." },
    privacy: { title: "Privacy – Tiga Negara", desc: "What Tiga Negara keeps on your device and what the server records. No accounts, no advertising, and your saved game stays in your own browser." },
    disclaimer: { title: "Disclaimer – Tiga Negara", desc: "Tiga Negara is a fictional strategy game based on historical election data, not affiliated with or endorsed by any party, candidate or government body." },
    election: (e) => ({
      title: e.n ? `GE${e.n} ${e.year} Results in Peninsular Malaysia | Tiga Negara` : `1955 Malayan Election Results | Tiga Negara`,
      desc: `${e.n ? `GE${e.n} (${e.year})` : "The 1955 Federal Legislative Council election"}: ${e.topBloc} won ${e.topSeats} of ${e.seats} Peninsular seats. Seats and votes by party, closest contests, and play it yourself.`,
    }),
  },

  // ---- shared interface
  ui: {
    tagline: "Malaysia election strategy game",
    play: "Play now", loading: "Loading…", playThis: "Play this election", playFree: "Play free in your browser",
    nav: { home: "Play", howto: "How to play", elections: "Elections", parties: "Parties", faq: "FAQ", about: "About", privacy: "Privacy", disclaimer: "Disclaimer" },
    home: "Home", language: "Language", skip: "Skip to content",
    noscript: "Tiga Negara needs JavaScript to play. Everything written on this page can still be read without it.",
    footNote: "A fictional strategy game based on historical election data. Not affiliated with, or endorsed by, any political party, candidate, the Election Commission or any government body.",
    updated: "Page updated",
    prev: "Earlier election", next: "Later election",
  },

  // ---- the game's own page
  home: {
    whatTitle: "What is Tiga Negara?",
    what: [
      "Tiga Negara: Semenanjung is a free strategy game for the browser, in the spirit of <i>Romance of the Three Kingdoms</i>, played on the real parliamentary constituencies of Peninsular Malaysia. Choose any of the sixteen elections from 1955 to GE15 in 2022 and the map opens as the voters left it: every seat held by the candidate who really won it, on that year's boundaries and electoral roll, with every state government in place.",
      "Then it is your turn. Take charge of a real party (UMNO, PAS, DAP, PKR, MCA, Bersatu, Amanah, Gerakan and many more) and lead it month by month: raise your <i>jentera</i>, go <i>turun padang</i>, bargain for seats with coalition partners, survive by-elections and floor-crossings, and fight the campaign when Parliament is dissolved. You win by forming the federal government, at the ballot box or by gathering a majority in the Dewan Rakyat.",
      "The map covers the parliamentary seats of the Peninsula (165 since 2004, 52 in 1955); Sabah and Sarawak are not on it. Everything after the opening month is fiction: a what-if, not a forecast. It runs on phones and computers with nothing to install, in Bahasa Melayu, English, 中文 and தமிழ்.",
    ],
    stepsTitle: "How a game goes",
    steps: [
      ["Choose an election", "Sixteen elections, from the road to Merdeka in 1955 to the hung Parliament of 2022."],
      ["Choose a party", "Any party that won a seat that year, with its real leader and candidates. Pick realistic rules or Three Kingdoms rules."],
      ["Play to polling day", "One turn is one to three months. Build support seat by seat, manage your coalition, then fight the campaign."],
    ],
    electionsTitle: "Pick an election",
    faqTitle: "Questions",
    more: "All questions",
  },

  // ---- questions (the FAQ page; the first four also appear on the game's page)
  faq: {
    h1: "Frequently asked questions",
    intro: "Short answers about the game. If yours is not here, the About page says how to get in touch.",
    items: [
      ["Is Tiga Negara free?", "Yes. It is free to play in any modern browser, with no download, no account and no advertising."],
      ["Which elections can I play?", "All sixteen held in Peninsular Malaysia from 1955 to 2022: the 1955 Federal Legislative Council election and the general elections GE1 (1959) to GE15 (2022). Each starts from the real result of that election."],
      ["Why are Sabah and Sarawak not on the map?", "The game is set on the Peninsula only. A majority is counted among the Peninsula's seats, so the numbers needed to govern differ from the real Dewan Rakyat. Sabah and Sarawak may come in a later version."],
      ["Are the results real?", "The opening position is: every seat, candidate, boundary and electorate comes from the published results of that election. From the first month onwards everything is a simulation, and the game's events and outcomes are fiction."],
      ["Does the game support any party?", "No. It is not affiliated with any party, candidate or government body, and every party is playable on the same rules. What happens in your game is the result of your choices and of chance, not a prediction or an endorsement."],
      ["Does it work on my phone?", "Yes. It is designed for phones as well as computers, and it can be added to your home screen. Once loaded, the game keeps working without a connection for the elections you have opened."],
      ["Is my game saved?", "The game saves itself at the end of every turn, in your own browser. Nothing is sent to a server, so a saved game stays on the device where you played it."],
      ["Where does the data come from?", "Results and boundaries come from the Malaysian Election Corpus (electiondata.my), the ethnic make-up of the electoral roll from TindakMalaysia, and household income from the Department of Statistics Malaysia (data.gov.my)."],
      ["Can I play GE16?", "Not yet: GE16 has not been held. The latest election in the game is GE15 (2022). You can start from GE15 and play on to a GE16 of your own making."],
      ["Which languages are there?", "Bahasa Melayu, English, 中文 (Simplified Chinese) and தமிழ் (Tamil). Names of seats and people stay as they appear on the ballot."],
    ],
  },

  howto: {
    h1: "How to play Tiga Negara",
    intro: "Tiga Negara is played on the parliamentary seats of Peninsular Malaysia, one turn at a time. This is the full guide from inside the game; a guided tour also walks you through your first month.",
  },

  elections: {
    h1: "Malaysian general elections, 1955–2022",
    intro: [
      "Sixteen elections have been held in Peninsular Malaysia since 1955: the Federal Legislative Council election that led to Merdeka, and fifteen general elections for the Dewan Rakyat. Each page below gives the result in the Peninsula's seats, party by party, with the closest contests and the government that followed.",
      "Figures are for Peninsular Malaysia only, the part of the country the game is played on, and come from the Malaysian Election Corpus (electiondata.my). Seats in Sabah and Sarawak are counted in the national total but are not listed here.",
    ],
    cols: { year: "Year", election: "Election", seats: "Peninsular seats", largest: "Most seats", pm: "Prime Minister" },
  },

  election: {
    crumb: (e) => (e.n ? `GE${e.n} (${e.year})` : "1955"),
    h1: (e) => (e.n ? `GE${e.n} (${e.year}): ${e.title}` : `1955: ${e.title}`),
    kicker: (e) => (e.n ? `${ordinal(e.n)} general election · Peninsular Malaysia` : "Federal Legislative Council election · Malaya"),
    facts: "Key facts",
    f: {
      date: "Polling day", seats: "Peninsular seats", national: "Seats in Parliament", electors: "Registered electors (Peninsula)",
      turnout: "Turnout in contested seats", unopposed: "Won unopposed", pm: "Government led by",
    },
    nationalNote: (n) => `${n} in all, with Sabah and Sarawak`,
    summary: (e) => [
      e.n
        ? `Polling day was ${e.dateText}. Peninsular Malaysia elected ${e.seats} of the ${e.national} members of the Dewan Rakyat${e.national > e.seats ? ", the rest coming from Sabah and Sarawak" : ""}.`
        : `Polling day was ${e.dateText}. Voters in the Federation of Malaya elected 52 members of the Federal Legislative Council, the first elected seats in the country's history.`,
      `${e.topBloc} won ${e.topSeats} of the ${e.seats} Peninsular seats with ${e.topShare}% of the votes cast there${e.second ? `, ahead of ${e.second} with ${e.secondSeats}` : ""}.`,
      `Turnout in the contested seats was ${e.turnout}%${e.unopposed ? `, and ${e.unopposed} ${e.unopposed === 1 ? "seat was" : "seats were"} won unopposed` : ""}. The government formed after the election was led by ${e.pm}.`,
    ].join(" "),
    partiesTitle: "Result by party (Peninsular Malaysia)",
    pc: { party: "Party", bloc: "Coalition", won: "Won", ran: "Contested", votes: "Votes", share: "Vote share" },
    alone: "—",
    blocsTitle: "Seats by coalition",
    statesTitle: "Seats by state",
    sc: { state: "State", seats: "Seats", result: "Won by", gov: "State government led by" },
    closeTitle: "Closest contests",
    bigTitle: "Largest majorities",
    cc: { seat: "Seat", winner: "Winner", runner: "Runner-up", margin: "Majority" },
    votes: (n) => `${n} votes`,
    pts: (n) => `${n} points`,
    unopposedTitle: "Won unopposed",
    playTitle: "Play it yourself",
    playText: (e) => `Start a game on the ${e.year} map. Every seat opens as it was won on polling day; from there, any party can take its chance.`,
    source: "Source: Malaysian Election Corpus (electiondata.my), as used in the game. Peninsular seats only; vote shares are of valid votes in contested Peninsular seats.",
  },

  parties: {
    h1: "Parties and coalitions in Peninsular Malaysia",
    intro: [
      "Malaysian elections have been fought by coalitions as much as by parties. The Alliance (Perikatan) of UMNO, MCA and MIC won the first elections; in 1973–74 it widened into Barisan Nasional, which governed until 2018. Opposition parties formed fronts of their own, from the Socialist Front of the 1960s to Barisan Alternatif, Pakatan Rakyat and Pakatan Harapan, and since 2020 Perikatan Nasional.",
      "The tables below are built from the game's election data. They list the coalition each party contested under at each election and the Peninsular seats it won. They describe results only; they do not rate any party's policies or record.",
    ],
    coalTitle: "Coalitions at each election",
    coalCols: { year: "Election", coalitions: "Coalitions and their member parties" },
    partyTitle: "Peninsular seats won by party",
    partyCols: { party: "Party", founded: "Founded" },
    founded: "Founding years are given for the larger parties only.",
  },

  about: {
    h1: "About Tiga Negara",
    body: [
      "Tiga Negara: Semenanjung is an independent project: a strategy game that lets anyone replay Malaysian electoral history on the real map. It began as a civic-education idea: that the easiest way to understand seat arithmetic, coalitions and swing is to try to win them yourself.",
      "Every game opens on real data. Results and constituency boundaries come from the Malaysian Election Corpus (electiondata.my); the ethnic make-up of each seat's electoral roll from TindakMalaysia; household income and poverty from the Department of Statistics Malaysia (data.gov.my). Short biographies of politicians are summarised from Wikipedia articles, with a link to each source.",
      "Portraits in the game are cartoons drawn by the program, not photographs, and party emblems are simplified redrawings. The game is not affiliated with, or endorsed by, any party, candidate, the Election Commission (SPR) or any government body.",
    ],
    contactTitle: "Contact",
    contact: (c) => (c.email ? `Corrections to the data, and any other questions, are welcome at <a href="mailto:${c.email}">${c.email}</a>.` : "Corrections to the data, and any other questions, are welcome."),
    builtBy: (c) => (c.owner ? `Tiga Negara is made by ${c.owner}.` : ""),
  },

  privacy: {
    h1: "Privacy",
    body: [
      ["No accounts, no advertising", "Tiga Negara has no sign-up, shows no advertising and sells no data. You can play without giving any personal information."],
      ["What stays on your device", "Your saved game, your language, sound and graphics settings, and which help tips you have seen are kept in your browser's local storage. A small cookie (tn_lang) remembers your language so that the site's front page opens in it. For offline play the browser also keeps a copy of the game's files. Clearing your browser's site data removes all of it, including your saved game."],
      ["What the server records", "The site runs on Cloudflare. Like any web server it handles your IP address to deliver the pages, and Cloudflare may keep security logs. When a page that does not exist is requested, the server writes a short note (the address asked for, the browser type, the referring page and the country) so that broken links can be fixed."],
      ["Number of players", "While an election is being played, the game tells our server that somebody is playing, using a random number that changes every day. It only counts players: it cannot tell who you are or follow you from one day to the next. The numbers are deleted within a few days and only the daily total is kept."],
    ],
    webAnalytics: "To see which pages are used, visits are counted with Cloudflare Web Analytics, which does not use cookies or track you across sites.",
    events: "The game also counts anonymous events (for example that a game started or an election was chosen), with no name, address or identifier attached.",
    contact: "Questions about privacy can be sent to the contact given on the About page.",
  },

  disclaimer: {
    h1: "Disclaimer",
    body: [
      "Tiga Negara is a work of fiction: a strategy game based on historical election data. Each game opens with the real result of a past election; everything that happens after that, including events, defections, campaigns, statements and results, is simulated by the program and did not happen.",
      "The game is not affiliated with, endorsed by, or connected to any political party, coalition, candidate, the Election Commission of Malaysia (SPR) or any government body. The names of parties, coalitions and people are used only to describe the historical record. Nothing in the game is a prediction of any future election, or a statement of support for or against any party or person.",
      "Portraits are computer-drawn cartoons, not likenesses taken from photographs, and party emblems are simplified redrawings used for identification. Biographies are short summaries of public sources, linked in the game.",
      "Election data is taken from public datasets and may contain errors. If you find one, please tell us (see the About page) and it will be corrected.",
    ],
  },
};

function ordinal(n) { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
