// How-to-play text and the unit glyphs.
import { UNITS, FLIP_MARGIN, TIGER } from "../game/rules.js";

export const UNIT_ICON = {
  petugas: "🚶", penceramah: "📢", poster: "🚩", akhbar: "📰", siber: "💻",
  kompang: "🥁", surau: "🕌", silat: "🥋", singa: "🦁", kopitiam: "☕", huiguan: "🏮", kgbaru: "🏘️",
  ladang: "🌴", urumi: "🪘", kuil: "🛕", sewadar: "🍛", batin: "🏹", siam: "🪷", kristang: "🎻", peranakan: "🏺",
  johor: "🐯", felda: "🌳", pesawah: "🌾", nelayan: "🎣", pelombong: "⛏️", kilang: "🏭", penjawat: "🏛️",
  mahasiswa: "🎓", penjaja: "🍢",
};

export function helpHTML() {
  const group = (k) => Object.entries(UNITS).filter(([, u]) => u.group === k)
    .map(([t, u]) => `<li>${UNIT_ICON[t] || ""} <b>${u.name}</b> (${u.en}). ${u.text}${u.from ? ` From ${u.from}.` : ""}${u.until ? ` Until ${u.until}.` : ""}</li>`).join("");
  return `<div class="modal-head"><div><div class="kicker">Almanac</div><h2>How to play</h2></div><button class="icon-btn" data-act="close">✕</button></div>
  <div class="modal-body help">
    <h3>The idea</h3>
    <p>Tiga Negara borrows the shape of <i>Romance of the Three Kingdoms</i>: territories, officers, armies and a long campaign for supremacy. Here the territories are the parliamentary constituencies of Peninsular Malaysia, drawn on the real boundaries of the election you start from; the officers are the real candidates of that election; and the armies are each party's <i>jentera</i>, the campaign machinery that fights for the voters' support.</p>
    <h3>Time and elections</h3>
    <ul><li>One round is one month, twelve rounds a year.</li>
    <li>Every 30 months the rakyat vote, alternately in <b>state elections</b> and a <b>general election</b>.</li>
    <li>A state election decides who governs each state. The leading party of a state government collects most of the state's revenue and develops its seats more cheaply.</li>
    <li>A general election re-fights every seat. Whichever bloc commands a majority forms the federal government, which brings the largest revenue of all. Lead that government and you have won; you may play on.</li>
    <li>Between elections the national mood drifts, governing parties tire, and events such as floods, scandals and commodity booms move voters.</li></ul>
    <h3>Your month</h3>
    <ul><li><b>Develop</b> a seat: <i>Ekonomi</i> raises income, <i>Prasarana</i> strengthens its defence, <i>Kebajikan</i> draws voters to the sitting MP.</li>
    <li><b>Raise jentera</b>: units depend on who lives in the seat and how they earn a living.</li>
    <li><b>Ceramah</b>: a rally that lifts your support in your own seat or a neighbour.</li>
    <li><b>March out</b>: move units to a friendly neighbour, or <b>campaign</b> in a rival's seat. Win, and support swings to you. Lead the incumbent by ${FLIP_MARGIN} points and the seat falls at once: a disloyal MP crosses the floor, otherwise a by-election returns your candidate.</li>
    <li><b>Win over the MP</b>: tempt a rival MP to defect. From October 2022 the anti-hopping law makes this impossible.</li>
    <li><b>Pacts</b>: at party headquarters you can propose a pact, break one or leave your coalition.</li>
    <li><b>Jelajah nasional</b>: a national roadshow from party headquarters. It costs influence and lifts the national mood for your bloc, at the others' expense.</li>
    <li><b>Delegate</b> spends any remaining action points on defence and development for you.</li></ul>
    <h3>Communities and muhibbah</h3>
    <p>Every unit has a different pull with Malay, Chinese, Indian, Orang Asli and other voters, and is stronger in town or in the kampung. A unit's strength in a seat is weighted by that seat's real community mix, so the right army for Kepong is the wrong one for Pengkalan Chepa. An army whose units between them speak to every community that makes up 15% or more of the seat earns the <b>muhibbah bonus</b> (+18%). No single-community force can win the whole Peninsula.</p>
    <h3>Community jentera</h3><ul>${group("community")}</ul>
    <p><b>🐯 Tiger effect.</b> Bangsa Johor units fight at +${Math.round((TIGER.home - 1) * 100)}% on Johor soil (Tiger's Heart), and wherever they campaign their roar cuts the opposing army's strength by ${Math.round(TIGER.roar * 100)}% per tiger unit, up to ${Math.round(TIGER.roarMax * 100)}%. They count towards muhibbah for every community.</p>
    <h3>Livelihood jentera</h3><ul>${group("livelihood")}</ul>
    <h3>Party machine</h3><ul>${group("core")}</ul>
    <h3>Officers</h3>
    <p>Each seat's MP has four ratings worked out from the record: <b>KAR</b> karisma (vote share and terms served) drives campaigns and ceramah; <b>TAD</b> pentadbiran raises income and cuts development costs; <b>STR</b> strategi reduces losses; <b>SET</b> kesetiaan is loyalty.</p>
    <p>Each party is led by its real leader of that election, who is its strongest officer while they hold a seat.</p>
    <h3>Animation</h3>
    <p>Marches, campaigns and election night are animated. Click, tap or press Space to skip. Choose Full, Fast or Off in the menu.</p>
    <h3>What is real and what is not</h3>
    <ul><li>Real: seat boundaries, candidates, votes and winners for all sixteen general elections (Malaysian Election Corpus, <a href="https://electiondata.my" target="_blank" rel="noopener">electiondata.my</a>, CC0); the state governments in office at each election; voter community mix from the electoral rolls of 1986, 1993, 2013, 2018 and 2022 (TindakMalaysia); household income and poverty for recent seats (DOSM, <a href="https://data.gov.my" target="_blank" rel="noopener">data.gov.my</a>).</li>
    <li>Estimated: community mix before 1986 is re-mapped from the 1986 roll onto older boundaries, so treat it as indicative. Seat tags such as padi, FELDA or tin are approximations.</li>
    <li>Invented: officer ratings, unit strengths and everything that happens after the opening month. Portraits are cartoons and party emblems are simplified redrawings, not official logos.</li></ul>
  </div>`;
}
