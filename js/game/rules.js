// Game rules and the jentera (campaign machinery) catalogue. Pure data + small pure helpers: no DOM.

export const COMMUNITIES = [
  { key: "m", name: "Malay", color: "#3f9b5f" },
  { key: "c", name: "Chinese", color: "#d0443c" },
  { key: "i", name: "Indian", color: "#8a5fc7" },
  { key: "oa", name: "Orang Asli", color: "#d9942b" },
  { key: "o", name: "Others", color: "#7f8a96" },
];

export const CLS_NAME = { urban: "Urban", semi: "Semi-urban", rural: "Rural" };

export const TAG_INFO = {
  coastal: { name: "Coast", note: "Fishing villages and jetties" },
  padi: { name: "Padi bowl", note: "Rice-growing plain" },
  felda: { name: "FELDA", note: "Land-scheme settlements" },
  estate: { name: "Estates", note: "Rubber and oil-palm plantations" },
  tin: { name: "Tin fields", note: "Mining towns" },
  industry: { name: "Industry", note: "Factories and industrial estates" },
  capital: { name: "Capital", note: "Seat of government" },
  campus: { name: "Campus", note: "University town" },
  siam: { name: "Siamese community", note: "Thai-speaking villages around the wat" },
  kristang: { name: "Kristang", note: "Portuguese Settlement" },
  peranakan: { name: "Peranakan", note: "Baba Nyonya and Chitty heritage quarter" },
  newvillage: { name: "New Villages", note: "Kampung Baru settlements" },
};

// eff: how persuasive the unit is with each community [Malay, Chinese, Indian, Orang Asli, Others]
// terr: multiplier by seat type. need(seat, year): is it recruitable here?
const share = (seat, k) => seat.demo[{ m: 0, c: 1, i: 2, oa: 3, o: 4 }[k]];
const has = (seat, t) => seat.tags.includes(t);

export const UNITS = {
  petugas: { name: "Petugas Parti", en: "Party canvassers", group: "core", cost: 45, upkeep: 3,
    eff: [1, 1, 1, 0.8, 1], terr: { urban: 1, semi: 1, rural: 1 }, home: null,
    text: "Volunteers who knock on every door. Reliable everywhere, brilliant nowhere.", need: () => true },
  penceramah: { name: "Penceramah", en: "Ceramah speakers", group: "core", cost: 60, upkeep: 4,
    eff: [1.25, 0.9, 1, 0.8, 0.9], terr: { urban: 0.9, semi: 1.1, rural: 1.3 }, home: null,
    text: "Night-time rally orators with a lorry stage and a loudspeaker. Strongest in the kampung.", need: () => true },
  poster: { name: "Skuad Poster", en: "Poster & flag brigade", group: "core", cost: 40, upkeep: 2, defBonus: 0.5,
    eff: [0.8, 0.8, 0.8, 0.6, 0.8], terr: { urban: 1.1, semi: 1, rural: 0.9 }, home: null,
    text: "They win the 'perang poster'. Weak on the attack, excellent at holding home ground.", need: () => true },
  akhbar: { name: "Pengedar Akhbar", en: "Party newspaper sellers", group: "core", cost: 50, upkeep: 3, until: 2012,
    eff: [1.05, 1.05, 1.05, 0.5, 1], terr: { urban: 1.2, semi: 1.05, rural: 0.85 }, home: null,
    text: "Party organs sold hand to hand, from Suara Merdeka to Harakah and The Rocket.", need: () => true },
  siber: { name: "Jentera Siber", en: "Cyber troopers", group: "core", cost: 70, upkeep: 5, from: 2008,
    eff: [1.1, 1.2, 1.15, 0.3, 1.1], terr: { urban: 1.5, semi: 1.1, rural: 0.6 }, home: null,
    text: "Blogs, then Facebook, then TikTok. Devastating in the cities, faint where the signal drops.", need: () => true },
  wanita: { name: "Sayap Wanita", en: "Women's wing", group: "core", cost: 55, upkeep: 3, defBonus: 0.25, wing: true,
    eff: [1.15, 1.1, 1.1, 0.9, 1.05], terr: { urban: 1, semi: 1.1, rural: 1.15 }, home: null,
    text: "The backbone of every jentera: house-to-house visits, the voter list and the polling-day kitchen.", need: () => true },
  pemuda: { name: "Sayap Pemuda", en: "Youth wing", group: "core", cost: 55, upkeep: 3, attBonus: 0.2, morale: 0.04, wing: true,
    eff: [1.1, 1.05, 1.05, 0.8, 1], terr: { urban: 1.15, semi: 1.1, rural: 1 }, home: null,
    text: "Motorcycle convoys, the poster war and the front rows of every ceramah. At their best on the attack.", need: () => true },
  paca: { name: "PACA", en: "Polling and counting agents", group: "core", cost: 45, upkeep: 2, defBonus: 0.8, paca: true,
    eff: [0.6, 0.6, 0.6, 0.5, 0.6], terr: { urban: 1, semi: 1, rural: 1 }, home: null,
    text: "Trained agents at every saluran and every count. Little use on the attack; on polling day they are worth votes to whoever holds the seat.", need: () => true },

  kompang: { name: "Pasukan Kompang", en: "Kompang troupe", group: "community", cost: 55, upkeep: 3, morale: 0.08,
    eff: [1.55, 0.6, 0.7, 0.8, 0.8], terr: { urban: 0.95, semi: 1.1, rural: 1.2 }, home: "m",
    text: "Hand drums that open every kenduri and every candidate's walkabout. Lifts the whole army's morale.",
    need: (s) => share(s, "m") >= 30 },
  surau: { name: "Jemaah Surau", en: "Surau network", group: "community", cost: 70, upkeep: 4,
    eff: [1.85, 0.3, 0.4, 0.5, 0.5], terr: { urban: 0.85, semi: 1.05, rural: 1.3 }, home: "m",
    text: "Kuliah maghrib circles and the surau committee. Nothing moves a Malay kampung faster.",
    need: (s) => share(s, "m") >= 40 },
  silat: { name: "Perguruan Silat", en: "Silat guild", group: "community", cost: 65, upkeep: 4, defBonus: 0.4,
    eff: [1.45, 0.5, 0.6, 0.9, 0.7], terr: { urban: 0.9, semi: 1.05, rural: 1.15 }, home: "m",
    text: "Gelanggang brotherhoods who marshal rallies and guard the home turf.", need: (s) => share(s, "m") >= 50 },
  singa: { name: "Pasukan Tarian Singa", en: "Lion dance troupe", group: "community", cost: 60, upkeep: 3, morale: 0.08,
    eff: [0.7, 1.6, 0.8, 0.5, 0.9], terr: { urban: 1.2, semi: 1.1, rural: 0.9 }, home: "c",
    text: "Drums, cymbals and a lion at every shop-house opening. Raises morale wherever it performs.",
    need: (s) => share(s, "c") >= 20 },
  kopitiam: { name: "Rangkaian Kopitiam", en: "Kopitiam network", group: "community", cost: 65, upkeep: 4,
    eff: [0.75, 1.8, 1.0, 0.3, 1], terr: { urban: 1.3, semi: 1.1, rural: 0.8 }, home: "c",
    text: "Coffee-shop talk is the town's opinion poll. Win the kopitiam and you have won the street.",
    need: (s) => share(s, "c") >= 25 },
  huiguan: { name: "Persatuan Kaum", en: "Clan & guild associations", group: "community", cost: 80, upkeep: 3, income: 4,
    eff: [0.4, 1.6, 0.6, 0.3, 0.7], terr: { urban: 1.15, semi: 1.05, rural: 0.9 }, home: "c",
    text: "Huay kuan, chambers of commerce and school boards. Slow to move, but they fund the campaign.",
    need: (s) => share(s, "c") >= 30 },
  kgbaru: { name: "JK Kampung Baru", en: "New Village committees", group: "community", cost: 60, upkeep: 3, defBonus: 0.3,
    eff: [0.6, 1.7, 0.8, 0.4, 0.7], terr: { urban: 0.8, semi: 1.15, rural: 1.25 }, home: "c",
    text: "Tight-knit settlements dating from the Emergency. They vote as a block and defend as one.",
    need: (s) => has(s, "newvillage") },
  ladang: { name: "Kesatuan Ladang", en: "Estate workers' union", group: "community", cost: 55, upkeep: 3,
    eff: [0.8, 0.7, 1.9, 0.6, 0.8], terr: { urban: 0.7, semi: 1.1, rural: 1.35 }, home: "i",
    text: "Plantation line-site organisers in the tradition of the NUPW.", need: (s) => has(s, "estate") },
  urumi: { name: "Kumpulan Urumi Melam", en: "Urumi drummers", group: "community", cost: 55, upkeep: 3, morale: 0.08,
    eff: [0.7, 0.8, 1.7, 0.5, 0.9], terr: { urban: 1.15, semi: 1.1, rural: 1 }, home: "i",
    text: "The thunder of the urumi leads every Thaipusam procession, and every walkabout. Lifts morale.",
    need: (s) => share(s, "i") >= 8 },
  kuil: { name: "JK Kuil", en: "Temple committees", group: "community", cost: 60, upkeep: 3, defBonus: 0.3,
    eff: [0.5, 0.7, 1.8, 0.4, 0.7], terr: { urban: 1.1, semi: 1.1, rural: 1.1 }, home: "i",
    text: "Temple management committees are the heart of the community's social life.",
    need: (s) => share(s, "i") >= 12 },
  sewadar: { name: "Sewadar Gurdwara", en: "Gurdwara volunteers", group: "community", cost: 65, upkeep: 3,
    eff: [0.9, 1.0, 1.5, 0.6, 1.3], terr: { urban: 1.3, semi: 1.05, rural: 0.7 }, home: "i",
    text: "Sikh volunteers famous for feeding anyone who turns up. Welcome in every neighbourhood.",
    need: (s) => s.cls === "urban" && share(s, "i") >= 9 },
  batin: { name: "Rangkaian Tok Batin", en: "Tok Batin network", group: "community", cost: 50, upkeep: 2,
    eff: [0.8, 0.5, 0.5, 3.2, 0.8], terr: { urban: 0.5, semi: 0.9, rural: 1.4 }, home: "oa",
    text: "Orang Asli village headmen of the interior. Where they lead, the village follows.",
    need: (s) => share(s, "oa") >= 3 },
  siam: { name: "Komuniti Wat", en: "Wat community", group: "community", cost: 50, upkeep: 2,
    eff: [0.9, 1.0, 0.7, 0.6, 3.0], terr: { urban: 0.8, semi: 1.1, rural: 1.3 }, home: "o",
    text: "Malaysian Siamese villages of the north, organised around the temple and its abbot.",
    need: (s) => has(s, "siam") },
  kristang: { name: "Regedor Kristang", en: "Kristang settlement council", group: "community", cost: 50, upkeep: 2, morale: 0.05,
    eff: [0.9, 1.0, 1.0, 0.5, 2.8], terr: { urban: 1.3, semi: 1, rural: 0.7 }, home: "o",
    text: "The Portuguese Settlement of Melaka, with its Regedor, its branyo music and its festa.",
    need: (s) => has(s, "kristang") },
  peranakan: { name: "Persatuan Peranakan", en: "Peranakan associations", group: "community", cost: 60, upkeep: 3, income: 2,
    eff: [1.1, 1.4, 1.1, 0.5, 1.6], terr: { urban: 1.3, semi: 1, rural: 0.7 }, home: null,
    text: "Baba Nyonya and Chitty families of the old Straits ports: at home in every community at once.",
    need: (s) => has(s, "peranakan") },

  johor: { name: "Bangsa Johor", en: "Bangsa Johor \u2013 Southern Tigers", group: "community", cost: 75, upkeep: 4, morale: 0.06,
    tiger: true, defBonus: 0.25,
    eff: [1.35, 1.3, 1.3, 1.0, 1.2], terr: { urban: 1.15, semi: 1.1, rural: 1.05 }, home: null,
    text: "One identity above race: Bangsa Johor. Harimau Selatan supporters fight with a tiger's heart on Johor soil, and their roar unsettles any rival.",
    need: (s) => s.state === "Johor" },

  felda: { name: "Peneroka FELDA", en: "FELDA settlers", group: "livelihood", cost: 65, upkeep: 3, defBonus: 0.4, from: 1960,
    eff: [1.8, 0.4, 0.6, 0.8, 0.6], terr: { urban: 0.5, semi: 0.9, rural: 1.45 }, home: "m",
    text: "Land-scheme settlers: the most disciplined vote bank in the country.", need: (s) => has(s, "felda") },
  pesawah: { name: "Pesawah", en: "Padi farmers", group: "livelihood", cost: 50, upkeep: 2,
    eff: [1.6, 0.7, 0.6, 0.6, 1.0], terr: { urban: 0.5, semi: 1, rural: 1.4 }, home: "m",
    text: "The rice bowl votes on the price of padi and the state of the canals.", need: (s) => has(s, "padi") },
  nelayan: { name: "Nelayan", en: "Fishermen", group: "livelihood", cost: 50, upkeep: 2,
    eff: [1.45, 1.1, 0.7, 0.6, 1.0], terr: { urban: 0.8, semi: 1.1, rural: 1.3 }, home: null,
    text: "Jetty associations of the coast, Malay and Chinese alike.", need: (s) => has(s, "coastal") && s.cls !== "urban" },
  pelombong: { name: "Pelombong Bijih", en: "Tin miners", group: "livelihood", cost: 55, upkeep: 3, until: 1986,
    eff: [0.7, 1.7, 1.1, 0.5, 0.8], terr: { urban: 1, semi: 1.2, rural: 1.1 }, home: "c",
    text: "Dulang washers and dredge crews of the Kinta and Klang valleys, before the 1985 tin crash.",
    need: (s) => has(s, "tin") },
  kilang: { name: "Pekerja Kilang", en: "Factory workers", group: "livelihood", cost: 55, upkeep: 3, from: 1972,
    eff: [1.3, 1.2, 1.3, 0.6, 1.1], terr: { urban: 1.25, semi: 1.2, rural: 0.7 }, home: null,
    text: "Shift workers of the free trade zones and industrial estates.", need: (s) => has(s, "industry") },
  penjawat: { name: "Penjawat Awam", en: "Civil servants", group: "livelihood", cost: 70, upkeep: 4, govOnly: true,
    eff: [1.6, 0.8, 0.9, 0.6, 0.9], terr: { urban: 1.3, semi: 1.1, rural: 0.9 }, home: "m",
    text: "The government quarters vote. Only a party in the state or federal government can rally them.",
    need: (s) => has(s, "capital") },
  mahasiswa: { name: "Mahasiswa", en: "Student activists", group: "livelihood", cost: 45, upkeep: 2,
    eff: [1.2, 1.2, 1.2, 0.8, 1.2], terr: { urban: 1.35, semi: 1.15, rural: 0.8 }, home: null,
    text: "Campus firebrands, from the Speakers' Corner of 1974 to Undi18.", need: (s) => has(s, "campus") },
  penjaja: { name: "Persatuan Penjaja", en: "Hawkers & pasar malam traders", group: "livelihood", cost: 50, upkeep: 2, income: 2,
    eff: [1.15, 1.3, 1.1, 0.5, 1.1], terr: { urban: 1.35, semi: 1.1, rural: 0.7 }, home: null,
    text: "Everyone passes the night market. The traders know what the town is thinking.", need: (s) => s.cls === "urban" },
};

// Units a party's machinery is historically good at (+20% strength).
export const PARTY_AFFINITY = {
  UMNO: ["felda", "penjawat", "silat", "kompang", "wanita"], PAS: ["surau", "penceramah", "pesawah", "pemuda"],
  MCA: ["huiguan", "kgbaru", "singa"], MIC: ["ladang", "kuil"], DAP: ["kopitiam", "penjaja", "penceramah"],
  GERAKAN: ["kopitiam", "peranakan", "kilang"], PKR: ["mahasiswa", "siber", "kilang", "pemuda"], PKN: ["mahasiswa", "penceramah"],
  AMANAH: ["surau", "siber"], BERSATU: ["felda", "kompang", "pemuda"], PPP: ["pelombong", "kuil"], MYPPP: ["kuil"],
  LPM: ["pelombong", "ladang", "kgbaru"], PR: ["nelayan", "pesawah"], PRM: ["nelayan", "mahasiswa"],
  S46: ["kompang", "silat"], PSM: ["ladang", "kilang"], MUDA: ["siber", "mahasiswa"], NEG: ["pesawah"],
  PAP: ["kilang", "kopitiam"], PEKEMAS: ["mahasiswa"], HAMIM: ["surau"], UDP: ["kopitiam"],
};

// The real names of each party's women's and youth wings.
export const WINGS = {
  UMNO: { wanita: "Wanita UMNO", pemuda: "Pemuda UMNO" }, PAS: { wanita: "Dewan Muslimat PAS", pemuda: "Dewan Pemuda PAS" },
  MCA: { wanita: "Wanita MCA", pemuda: "Pemuda MCA" }, MIC: { wanita: "Wanita MIC", pemuda: "Pemuda MIC" },
  DAP: { wanita: "Wanita DAP", pemuda: "DAPSY" }, PKR: { wanita: "Wanita Keadilan", pemuda: "Angkatan Muda Keadilan" },
  PKN: { wanita: "Wanita Keadilan", pemuda: "Angkatan Muda Keadilan" }, GERAKAN: { wanita: "Wanita Gerakan", pemuda: "Pemuda Gerakan" },
  AMANAH: { wanita: "AWAN (Wanita Amanah)", pemuda: "Pemuda Amanah" }, BERSATU: { wanita: "Srikandi Bersatu", pemuda: "Armada Bersatu" },
  S46: { wanita: "Wanita Semangat 46", pemuda: "Pemuda Semangat 46" }, PEJUANG: { wanita: "Wanita Pejuang", pemuda: "Pemuda Pejuang" },
  PPP: { wanita: "Wanita PPP", pemuda: "Pemuda PPP" }, PSM: { wanita: "Wanita PSM", pemuda: "Pemuda Sosialis" },
};
// Wanita UMNO was Kaum Ibu until 1971.
export function wingName(type, party, year) {
  if (type === "wanita" && party === "UMNO" && year && year < 1971) return "Kaum Ibu UMNO";
  return WINGS[party]?.[type] || null;
}

// Manifestos: what a party promises decides where it gains and where it pays on polling day.
// bonus(seat, inFederalGovernment) -> points added to the party's candidate when the rakyat vote.
const malay = (s) => s.demo[0];
export const MANIFESTOS = {
  sara: { name: "Kos sara hidup", en: "Cost of living", text: "Prices, wages and housing. Plays best in the towns.",
    bonus: (s) => ({ urban: 3, semi: 1.5, rural: 0 }[s.cls]) },
  desa: { name: "Pembangunan luar bandar", en: "Rural development", text: "Roads, subsidies and land schemes. Plays best in the kampung, FELDA and the padi belt.",
    bonus: (s) => ({ urban: 0, semi: 1, rural: 3 }[s.cls]) + (s.tags.includes("felda") || s.tags.includes("padi") ? 1 : 0) },
  agama: { name: "Agama, bangsa dan tanah air", en: "Faith, race and homeland", text: "Rallies the Malay heartland and costs you the mixed seats.",
    bonus: (s) => (malay(s) >= 70 ? 3.5 : malay(s) >= 50 ? 1 : -3) },
  majmuk: { name: "Malaysia untuk semua", en: "A Malaysia for all", text: "Wins the mixed and non-Malay seats and costs you the rural Malay heartland.",
    bonus: (s) => (malay(s) < 50 ? 3 : malay(s) < 70 ? 1.5 : malay(s) >= 85 && s.cls === "rural" ? -2.5 : 0) },
  bersih: { name: "Reformasi dan integriti", en: "Reform and integrity", text: "Clean government and institutional reform. Strong from the opposition benches, awkward once you are in the federal government.",
    bonus: (s, inFed) => (inFed ? -1 : s.cls === "rural" ? 1 : 2.5) },
};
export const PARTY_MANIFESTO = {
  UMNO: "desa", PAS: "agama", BERJASA: "agama", HAMIM: "agama", S46: "agama", BERSATU: "agama", PEJUANG: "agama", PUTRA: "agama", NEG: "agama",
  DAP: "majmuk", GERAKAN: "majmuk", PPP: "majmuk", MYPPP: "majmuk", LPM: "majmuk", PAP: "majmuk", UDP: "majmuk", MUDA: "majmuk", PSM: "majmuk", PRM: "majmuk", PSRM: "majmuk", PR: "majmuk",
  PKR: "bersih", PKN: "bersih", AMANAH: "bersih", PEKEMAS: "bersih", MCA: "sara", MIC: "sara",
};
// Divisions (bahagian): every seat a party holds does its own work each month, following the standing order
// the player gives each state. They need no action points; the leader's action points are kept for the big moves.
export const DIVISION_ORDERS = {
  kerja: { name: "Gerak kerja", en: "Groundwork", icon: "🏠", text: "House visits, kenduri and the voter list. Free. Builds up to {n} extra points for the seat holder on polling day." },
  bina: { name: "Bina", en: "Develop", icon: "🏗️", text: "Spends party funds raising the seat's development, starting with the lowest track." },
  jentera: { name: "Jentera", en: "Raise jentera", icon: "🥁", text: "In seats that face a rival, raises the best unit for the seat while fewer than two stand guard." },
  pertahan: { name: "Pertahan", en: "Hold the line", icon: "🛡️", text: "Free. Your jentera in the seat recover to full strength every month." },
  rehat: { name: "Rehat", en: "Stand down", icon: "💤", text: "Does nothing and spends nothing." },
};
export const GROUND = { perMonth: 0.1, karBonus: 0.001, cap: 2 };   // groundwork: points on polling day, per month and at most
export const DIVISION_RESERVE = 150;  // divisions never spend party funds below RM150k, nor more than half of what is above it in a month
export const JELAJAH_NEGERI = { ap: 1, inf: 25, cooldown: 6 };
// The campaign period: the month before polling day, from nomination day, played as three weeks.
// Allied support: a partner (same bloc or a pact) with a seat bordering the fight sends its freshest
// units to whichever side it is allied with. Each adds a share of its strength, takes a share of the
// losses, and can help once a turn without using up its own move.
export const AID = { share: 0.5, max: 3, minStr: 40, loss: 0.5 };
export const CAMPAIGN = {
  weeks: 3,
  stand: 5,          // a coalition fields a candidate where it holds at least this share of support
  standBebas: 4,     // an independent stands at this share
  majorShare: 0.15,  // a coalition with this share of the national following contests nearly every seat...
  standMajor: 1,     // ...anywhere it has at least this share
  standOpen: 2,      // the player may file papers in a seat where the party has at least this share
  // seat talks between partners on nomination eve (goodwill runs 0-100, 50 neutral)
  claim: { fairGap: 0.05, fairInf: 3, fairGw: 3, inf: 8, gw: 6, minGw: 35 },   // a fair claim (your chance about as good) is cheap
  clashInf: 5,       // influence lost by standing against an ally...
  clashGw: 15,       // ...and goodwill
  talk: { reach: 0.12, swap: 5, decline: 2, concede: 6, refuse: 5, stepAside: 4, spoilAt: 25 },
  clashKeep: 0.92,   // share of a coalition's vote that still turns out when two partners split it
  transfer: 0.7,     // share of a stood-down ally's voters who follow the pact
  swing: 1.35, loss: 0.7, ceramah: 1.5,       // campaigning is worth more, and costs the jentera less
  rally: { ap: 2, cost: 60 },                 // ceramah perdana: the party leader's mega-rally, once a week
  buses: { ap: 2, cost: 120, margin: 6, lift: 1.2 },  // balik mengundi: buses home for outstation voters, final week
  freshFace: 1.0,    // support a new candidate brings
  // the week's campaign focus: one a week, picked by every party. Support points in the seats it stands in.
  focus: {
    economy: { urban: 0.8, semi: 0.45, rural: 0.15 },          // bread and butter: plays best in the towns
    pledges: { lift: 1.0, cost: 40 },                          // local pledges where the party governs the state
    online: { lift: 0.35, cost: 50 },                          // cyber troopers: a little everywhere
    debate: { win: 0.6, lose: -0.45, lift: 0.4 },              // TV debate: the leader's charisma decides it
  },
  battleground: 5,   // a contested seat with a projected top-two margin under this many points
};
// Loyalty to the party, before the person's own record: PAS and DAP members are famously steadfast;
// Bersatu and Pejuang, born of splits and the 2020 crossings, much less so. Others sit at the default.
export const PARTY_LOYALTY = { PAS: 82, DAP: 80, PSM: 76, PRM: 72, PSRM: 72, PR: 72, AMANAH: 72, MCA: 70, MIC: 70, UMNO: 68, LPM: 70,
  GERAKAN: 66, PPP: 62, MYPPP: 60, PKR: 62, PKN: 64, MUDA: 62, S46: 56, HAMIM: 56, BERJASA: 56, PUTRA: 54, PEJUANG: 50, BERSATU: 46, BEBAS: 42 };
export const PARTY_LOYALTY_DEFAULT = 64;
export const maxActionPoints = (seats) => Math.min(15, 4 + Math.floor(seats / 8));
// Which communities a party's flag draws (Malay, Chinese, Indian, Orang Asli, others), for deciding
// which partner should carry a coalition's flag in a seat. Parties not listed appeal evenly.
const MALAY = [1, 0.25, 0.45, 0.8, 0.6], CHINESE = [0.3, 1, 0.55, 0.45, 0.65], INDIAN = [0.35, 0.45, 1, 0.45, 0.6], MIXED = [0.75, 0.8, 0.85, 0.7, 0.8];
const FIT = {
  UMNO: MALAY, PAS: MALAY, BERSATU: MALAY, PEJUANG: MALAY, PUTRA: MALAY, BERJASA: MALAY, HAMIM: MALAY, S46: MALAY, AKIM: MALAY, IKATAN: MALAY, KIMMA: [0.5, 0.3, 0.6, 0.4, 0.6],
  AMANAH: [0.95, 0.5, 0.6, 0.75, 0.65],
  MCA: CHINESE, DAP: [0.45, 1, 0.8, 0.5, 0.8], GERAKAN: [0.45, 0.9, 0.7, 0.5, 0.7], SDP: CHINESE, PRM: [0.6, 0.85, 0.7, 0.6, 0.7],
  MIC: INDIAN, IPF: INDIAN, MMSP: INDIAN, PPP: [0.35, 0.75, 0.9, 0.45, 0.65], MYPPP: [0.35, 0.75, 0.9, 0.45, 0.65],
  PKR: MIXED, PKN: MIXED, MUDA: MIXED, PSM: [0.65, 0.7, 0.9, 0.85, 0.75], PSRM: MIXED, KITA: MIXED, PBM: MIXED, WARISAN: MIXED,
};
// how well a party's flag suits a seat's communities, 0 to 1
export function partyFit(p, seat) { const w = FIT[p] || MIXED; let f = 0; for (let k = 0; k < 5; k++) f += (seat.demo[k] / 100) * w[k]; return f; }

export const DEPOSIT = 10;          // RM10,000 lost by a candidate who polls under one-eighth of the vote
export const DEPOSIT_SHARE = 12.5;

// Tiger effect (Bangsa Johor): stronger on Johor soil, and its roar weakens the opposing army anywhere.
export const TIGER = { home: 1.3, roar: 0.07, roarMax: 0.14 };
export function tigerRoar(units) {
  return Math.min(TIGER.roarMax, units.filter((u) => UNITS[u.type].tiger).length * TIGER.roar);
}

export const MAX_UNITS_PER_SEAT = 6;
export const DEV_NAMES = ["Ekonomi", "Prasarana", "Kebajikan"];
export const DEV_EN = ["Economy", "Infrastructure", "Welfare"];
export const DEV_TEXT = ["Raises the seat's monthly income.", "Strengthens the defence of the seat and speeds recruitment.",
  "Voters drift towards the sitting MP's party every month."];
export const DEV_MAX = 5;
export const devCost = (level) => 70 + 55 * level;

export const COST = { ceramah: 30, pujukFunds: 120, pujukInfluence: 35 };
export const ELECTION_CYCLE = 60; // months between national elections; state elections fall halfway
export const FLIP_MARGIN = 8;
export const PARTY_BASE_INCOME = 25; // membership dues: keeps a one-seat party alive     // lead needed for a seat to change hands between elections

export function unitAvailable(type, seat, year, party, inGov) {
  const u = UNITS[type];
  if (u.from && year < u.from) return false;
  if (u.until && year > u.until) return false;
  if (u.govOnly && !inGov) return false;
  return u.need(seat, year);
}

export function recruitable(seat, year, party, inGov) {
  return Object.keys(UNITS).filter((t) => unitAvailable(t, seat, year, party, inGov));
}

export const CLS_INCOME = { urban: 1.35, semi: 1.1, rural: 0.9 };
export function seatBaseIncome(seat) {
  return (2.2 + Math.sqrt(seat.electors) / 75) * CLS_INCOME[seat.cls];
}

// How strongly one unit pulls in a given seat.
export function unitPower(unit, seat, party) {
  const u = UNITS[unit.type];
  let p = 0;
  for (let k = 0; k < 5; k++) p += (seat.demo[k] / 100) * u.eff[k];
  p *= u.terr[seat.cls] * unit.str;
  if ((PARTY_AFFINITY[party] || []).includes(unit.type)) p *= 1.2;
  p *= 1 + Math.min(unit.xp || 0, 5) * 0.05;
  if (u.tiger && seat.state === "Johor") p *= TIGER.home; // Tiger's Heart: at home in Johor
  return p;
}

// Muhibbah: an army that speaks to every sizeable community in the seat campaigns better together.
export function muhibbahBonus(units, seat) {
  const big = [];
  ["m", "c", "i", "oa", "o"].forEach((k, idx) => { if (seat.demo[idx] >= 15) big.push(k); });
  if (big.length < 2) return 0;
  const covered = new Set();
  for (const un of units) {
    const u = UNITS[un.type];
    if (u.home) covered.add(u.home);
    else ["m", "c", "i"].forEach((k, idx) => { if (u.eff[idx] >= 1.1) covered.add(k); });
    if (u.tiger) ["oa", "o"].forEach((k) => covered.add(k)); // Bangsa Johor speaks to everyone
  }
  return big.every((k) => covered.has(k)) ? 0.18 : 0;
}

// enemyRoar: tigerRoar() of the opposing army, which saps this army's strength.
export function armyPower(units, seat, party, { defending = false, leader = null, infra = 0, enemyRoar = 0 } = {}) {
  if (!units.length) return 0;
  let p = 0, morale = 0;
  for (const un of units) {
    const u = UNITS[un.type];
    let x = unitPower(un, seat, party);
    if (defending && u.defBonus) x *= 1 + u.defBonus;
    if (!defending && u.attBonus) x *= 1 + u.attBonus;
    p += x;
    if (u.morale) morale += u.morale;
  }
  p *= 1 + Math.min(morale, 0.2) + muhibbahBonus(units, seat);
  if (leader) p *= 0.8 + (leader.kar / 100) * 0.55;
  if (defending) p *= 1 + 0.08 * infra;
  p *= 1 - enemyRoar;
  return p;
}

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
