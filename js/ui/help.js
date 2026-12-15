// How-to-play text and the unit glyphs.
import { UNITS, FLIP_MARGIN, TIGER, DIVISION_ORDERS, GROUND, JELAJAH_NEGERI, CAMPAIGN, AID, DEPOSIT } from "../game/rules.js";
import { t, unitName } from "../i18n.js";

export const UNIT_ICON = {
  petugas: "🚶", penceramah: "📢", poster: "🚩", akhbar: "📰", siber: "💻",
  kompang: "🥁", surau: "🕌", silat: "🥋", singa: "🦁", kopitiam: "☕", huiguan: "🏮", kgbaru: "🏘️",
  ladang: "🌴", urumi: "🪘", kuil: "🛕", sewadar: "🍛", batin: "🏹", siam: "🪷", kristang: "🎻", peranakan: "🏺",
  johor: "🐯", felda: "🌳", pesawah: "🌾", nelayan: "🎣", pelombong: "⛏️", kilang: "🏭", penjawat: "🏛️",
  mahasiswa: "🎓", penjaja: "🍢", wanita: "👩", pemuda: "🏍️", paca: "🗳️",
};

export function helpHTML(party, year) {
  const group = (k) => Object.entries(UNITS).filter(([, u]) => u.group === k)
    .map(([id, u]) => { const n = unitName(id, party, year); return `<li>${UNIT_ICON[id] || ""} <b>${n.main}</b>${n.sub ? ` (${n.sub})` : ""}. ${t(u.text)}${u.from ? ` ${t("From {year}.", { year: u.from })}` : ""}${u.until ? ` ${t("Until {year}.", { year: u.until })}` : ""}</li>`; }).join("");
  const pc = (x) => Math.round(x * 100);
  return `<div class="modal-head"><div><div class="kicker">${t("Almanac")}</div><h2>${t("How to play")}</h2></div><button class="icon-btn" data-act="close">✕</button></div>
  <div class="modal-body help">
    <h3>${t("The idea")}</h3>
    <p>${t("Tiga Negara borrows the shape of <i>Romance of the Three Kingdoms</i>: territories, officers, armies and a long campaign for supremacy. Here the territories are the parliamentary constituencies of Peninsular Malaysia, drawn on the real boundaries of the election you start from; the officers are the real candidates of that election; and the armies are each party's <i>jentera</i>, the campaign machinery that fights for the voters' support.")}</p>
    <h3>${t("Time and elections")}</h3>
    <ul><li>${t("One round is one month, twelve rounds a year.")}</li>
    <li>${t("A Parliament lasts five years, with <b>state elections</b> at mid-term. The Prime Minister may dissolve it any time after 18 months, and polling follows two months later: choosing the moment is half the art of holding power.")}</li>
    <li>${t("A state election decides who governs each state. The leading party of a state government collects most of the state's revenue and develops its seats more cheaply.")}</li>
    <li>${t("A general election re-fights every seat. Whichever bloc commands a majority forms the federal government, which brings the largest revenue of all. Lead that government and you have won; you may play on.")}</li>
    <li>${t("A government lasts only while it commands a majority in the Dewan Rakyat. If partners walk out or MPs cross the floor it falls without an election, and whoever can show the numbers is sworn in at Istana Negara.")}</li>
    <li>${t("When a seat falls vacant there is a <b>by-election</b> two months later. Only that seat votes, and everyone reads the result as a verdict on the national mood.")}</li>
    <li>${t("A seat may be a straight fight, three-cornered or multi-cornered: a split opposition lets the incumbent through. A candidate who polls under one-eighth of the vote loses the deposit.")}</li>
    <li>${t("Now and then the swing becomes a wave, a <i>tsunami</i>, and safe seats fall that no canvass saw coming.")}</li>
    <li>${t("Between elections the national mood drifts, governing parties tire, and events such as floods, scandals and commodity booms move voters.")}</li></ul>
    <h3>${t("Two sets of rules")}</h3>
    <ul><li>${t("<b>Realistic</b>: seats change hands only when the rakyat vote, in a general election or a by-election, or when an MP crosses the floor. Going turun padang between elections builds the support that is counted on polling day.")}</li>
    <li>${t("<b>Three Kingdoms</b>: all of that, and a seat also falls at once when turun padang leaves you {n} points ahead, as a province falls to an army.", { n: FLIP_MARGIN })}</li></ul>
    <h3>${t("Your month")}</h3>
    <p>${t("Every month you have <b>action points</b> for your own orders: 4, and one more for every 8 seats you hold, up to 15. Everything else is done by your divisions.")}</p>
    <ul><li>${t("<b>Develop</b> a seat: <i>Ekonomi</i> raises income, <i>Prasarana</i> strengthens its defence, <i>Kebajikan</i> draws voters to the sitting MP.")}</li>
    <li>${t("<b>Raise jentera</b>: units depend on who lives in the seat and how they earn a living.")}</li>
    <li>${t("<b>Ceramah</b>: a rally that lifts your support in your own seat or a neighbour.")}</li>
    <li>${t("<b>March out</b>: move units to a friendly neighbour, or go <b>turun padang</b> in a rival's seat. Win, and support swings to you.")}</li>
    <li>${t("<b>Allies help</b>: when a seat is attacked, partners in the same coalition or a pact that hold a bordering seat send up to {n} units to their side, attacking or defending. Each adds half its strength, takes half the losses and can help once a turn. Your own units do the same for your allies.", { n: AID.max })}</li>
    <li>${t("<b>Win over the MP</b>: tempt a rival MP to defect. From October 2022 the anti-hopping law makes this impossible.")}</li>
    <li>${t("<b>Pacts</b>: at party headquarters you can propose a pact, break one or leave your coalition.")}</li>
    <li>${t("<b>Jelajah nasional</b>: a national roadshow from party headquarters. It costs influence and lifts the national mood for your bloc, at the others' expense.")}</li>
    <li>${t("<b>Manifesto</b>: at party headquarters, choose what the party stands for. Every manifesto gains votes in some seats and loses them in others; none wins both the Malay heartland and the mixed towns.")}</li>
    <li>${t("<b>Culaan</b>: the canvass. The map lens and every seat show where you stand: <i>putih</i> is safe, <i>kelabu</i> is in play, <i>hitam</i> is out of reach. The top bar counts the seats you would win today.")}</li>
    <li>${t("<b>The Prime Minister's prerogatives</b>: the party that leads the federal government picks the election date and can announce <i>Bantuan Rakyat</i>, cash aid that warms the national mood. Seats on the government side also enjoy <i>peruntukan</i>: cheaper development.")}</li>
    <li>${t("<b>Lure</b>: draw a junior partner out of a rival coalition and into yours. Take enough of them and a government falls.")}</li>
    <li>${t("<b>Jelajah negeri</b>: from any seat, take the leadership on a tour of its state. Support rises in every seat there where the party has a following. {inf} influence and 1 action; once every {n} months per state.", { inf: JELAJAH_NEGERI.inf, n: JELAJAH_NEGERI.cooldown })}</li>
    <li>${t("<b>Delegate</b> spends any remaining action points on defence and development for you.")}</li></ul>
    <h3>${t("Divisions")}</h3>
    <p>${t("Every seat you hold is a party division (<i>bahagian</i>) that works by itself at the end of each month, without using your action points. At party headquarters you give each state a standing order, or one order for all states:")}</p>
    <ul>${Object.values(DIVISION_ORDERS).map((o) => `<li>${o.icon} <b>${t(o.en)}</b> (${o.name}). ${t(o.text, { n: GROUND.cap })}</li>`).join("")}</ul>
    <p>${t("Groundwork is spent at each general election and lost with the seat. Divisions that cannot afford their order go back to groundwork.")}</p>
    <h3>${t("Communities and muhibbah")}</h3>
    <p>${t("Every unit has a different pull with Malay, Chinese, Indian, Orang Asli and other voters, and is stronger in town or in the kampung. A unit's strength in a seat is weighted by that seat's real community mix, so the right army for Kepong is the wrong one for Pengkalan Chepa. An army whose units between them speak to every community that makes up 15% or more of the seat earns the <b>muhibbah bonus</b> (+18%). No single-community force can win the whole Peninsula.")}</p>
    <h3>${t("Community jentera")}</h3><ul>${group("community")}</ul>
    <p>${t("<b>🐯 Tiger effect.</b> Bangsa Johor units fight at +{home}% on Johor soil (Tiger's Heart), and wherever they march their roar cuts the opposing army's strength by {roar}% per tiger unit, up to {max}%. They count towards muhibbah for every community.", { home: pc(TIGER.home - 1), roar: pc(TIGER.roar), max: pc(TIGER.roarMax) })}</p>
    <h3>${t("Livelihood jentera")}</h3><ul>${group("livelihood")}</ul>
    <h3>${t("Party machine")}</h3><ul>${group("core")}</ul>
    <p>${t("The women's and youth wings appear under each party's own names, from Kaum Ibu and Pemuda UMNO to Dewan Muslimat PAS, DAPSY and Angkatan Muda Keadilan. PACA are the polling and counting agents: they do not go turun padang, but on polling day they protect the vote of the party that holds the seat.")}</p>
    <h3>${t("Officers")}</h3>
    <p>${t("Each seat's MP has four ratings worked out from the record: <b>CHA</b> charisma (vote share and terms served) drives turun padang, campaigns and ceramah; <b>ADM</b> administration raises income and cuts development costs; <b>STR</b> strategy reduces losses; <b>LOY</b> is loyalty.")}</p>
    <p>${t("Each party is led by its real leader of that election, who is its strongest officer while they hold a seat.")}</p>
    <h3>${t("Nomination day and the campaign")}</h3>
    <p>${t("The month before every general or state election is the official campaign. It opens on <b>nomination day</b> and runs for {n} weeks, one week per turn, until polling day.", { n: CAMPAIGN.weeks })}</p>
    <ul><li>${t("On nomination day each bloc names one candidate per seat; partners in a pact stand aside for each other. Each seat becomes a straight fight, three-cornered or multi-cornered, and a lone candidate wins unopposed on the spot.")}</li>
    <li>${t("<b>Seat talks</b>: within a coalition or pact the sitting MP's party defends its seat; elsewhere the partner with the best chance of winning, counting the candidate it would name, carries the flag. On nomination eve partners propose seat swaps or ask for one of your seats. You may also step aside, claim a partner's seat (a fair claim is cheap, a greedy one costs dear, and a partner with little goodwill refuses), stand against an ally ({x} influence; the vote splits) or try an open seat. Every deal moves the goodwill between partners: it decides how loyally their voters follow each other, and a partner that is crossed or angry fields spoilers in your seats. Each candidate risks a deposit of RM{d}k below one-eighth of the vote.", { x: CAMPAIGN.clashInf, d: DEPOSIT })}</li>
    <li>${t("In the first week you may drop a sitting MP for a fresh face. The seat gains, but the dropped MP may stand as an independent and split your vote.")}</li>
    <li>${t("<b>Ceramah perdana</b>: a big rally in a seat you contest, once a week, that also lifts the neighbouring contests.")}</li>
    <li>${t("<b>Balik mengundi</b>: in the final week, buses bring outstation voters home to the close seats.")}</li>
    <li>${t("Campaigning is stronger than turun padang, but no seat changes hands until the votes are counted. A poll comes out every week, and events on the trail can move it.")}</li></ul>
    <h3>${t("Election night")}</h3>
    <p>${t("Every game opens on the night of the election you chose: the real results come in seat by seat on a dark map, and you take over your party the month after.")}</p>
    <h3>${t("Offline play")}</h3>
    <p>${t("After your first visit the whole game is kept in the browser, so it opens and plays without internet, every election and every language. On a phone, <b>Add to Home Screen</b> installs it like an app. When a new version comes out, a notice offers to reload.")}</p>
    <h3>${t("Full screen")}</h3>
    <p>${t("Press <b>F</b>, or use the full screen button on the title screen, in the top bar or in the menu, to hide the browser around the map. On an iPhone, add the game to your home screen instead: it then opens without the browser bar.")}</p>
    <h3>${t("Guided tour")}</h3>
    <p>${t("The tour starts by itself the first time you begin a game. Replay it from the menu at any time.")}</p>
    <h3>${t("Animation")}</h3>
    <p>${t("Marches, turun padang and election night are animated. Click, tap or press Space to skip. Choose Full, Fast or Off in the menu.")}</p>
    <h3>${t("Languages")}</h3>
    <p>${t("The game can be played in Bahasa Melayu, English, 中文 and தமிழ்; change the language on the title screen or in the menu. Seat names and candidates' names stay as they appeared on the ballot.")}</p>
    <h3>${t("What is real and what is not")}</h3>
    <ul><li>${t(`Real: seat boundaries, candidates, votes and winners for all sixteen general elections (Malaysian Election Corpus, <a href="https://electiondata.my" target="_blank" rel="noopener">electiondata.my</a>, CC0); the state governments in office at each election; voter community mix from the electoral rolls of 1986, 1993, 2013, 2018 and 2022 (TindakMalaysia); household income and poverty for recent seats (DOSM, <a href="https://data.gov.my" target="_blank" rel="noopener">data.gov.my</a>).`)}</li>
    <li>${t("Estimated: community mix before 1986 is re-mapped from the 1986 roll onto older boundaries, so treat it as indicative. Seat tags such as padi, FELDA or tin are approximations.")}</li>
    <li>${t("Not on the map: Sabah and Sarawak. Their parties and their place in the federation deserve a game of their own. Here the Dewan Rakyat is the Peninsula's seats only, and a majority is counted among them.")}</li>
    <li>${t("Invented: officer ratings, unit strengths and everything that happens after the opening month. Portraits are cartoons and party emblems are simplified redrawings, not official logos.")}</li></ul>
  </div>`;
}
