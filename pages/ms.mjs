// Teks Bahasa Melayu bagi halaman yang diterbitkan (scripts/build_pages.mjs). Berfakta dan tidak berpihak.
export default {
  lang: "ms", htmlLang: "ms", ogLocale: "ms_MY", label: "BM", name: "Bahasa Melayu",
  paths: { home: "", howto: "cara-bermain", elections: "pilihan-raya", parties: "parti-dan-gabungan", about: "tentang", faq: "soalan-lazim", privacy: "privasi", disclaimer: "penafian" },
  electionSlug: (n, year) => (n ? `pru${n}-${year}` : `${year}`),
  months: ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"],
  date: (d, m, y, M) => `${d} ${M[m]} ${y}`,

  meta: {
    home: { title: "Tiga Negara – Game Strategi Pilihan Raya Malaysia (PRU)", desc: "Game strategi politik Malaysia percuma di pelayar. Pilih mana-mana PRU dari 1955 hingga PRU15, pimpin parti sebenar dan bentuk kerajaan di Dewan Rakyat." },
    howto: { title: "Cara Bermain Tiga Negara – Panduan Game Pilihan Raya", desc: "Peraturan Tiga Negara: kerusi, jentera, turun padang, kempen, gabungan dan pilihan raya. Ketahui cara menguasai Dewan Rakyat dalam game strategi ini." },
    elections: { title: "Keputusan PRU Malaysia 1955–2022 Mengikut Tahun", desc: "Setiap pilihan raya umum Malaysia dari 1955 hingga PRU15 (2022): kerusi di Semenanjung mengikut parti dan gabungan, peratus keluar mengundi dan kerajaan." },
    parties: { title: "Parti dan Gabungan Politik Malaysia, 1955–2022", desc: "Parti dan gabungan Malaysia, dari Perikatan hingga Pakatan Harapan dan Perikatan Nasional, serta kerusi Semenanjung yang dimenangi pada setiap PRU." },
    about: { title: "Tentang Tiga Negara – Game Strategi Politik Malaysia", desc: "Siapa membina Tiga Negara, dari mana data pilihan rayanya dan cara menghubungi kami. Game pendidikan sivik yang percuma dan tidak berpihak." },
    faq: { title: "Soalan Lazim Tiga Negara – Game Pilihan Raya Malaysia", desc: "Jawapan tentang Tiga Negara: adakah ia percuma, pilihan raya mana yang ada, mengapa Sabah dan Sarawak tiada, sumber data dan bermain tanpa internet." },
    privacy: { title: "Privasi – Tiga Negara", desc: "Apa yang Tiga Negara simpan dalam peranti anda dan apa yang direkodkan pelayan. Tiada akaun, tiada iklan, dan simpanan permainan kekal dalam pelayar anda." },
    disclaimer: { title: "Penafian – Tiga Negara", desc: "Tiga Negara ialah game strategi rekaan berdasarkan data pilihan raya bersejarah, tidak bergabung dengan atau disokong oleh mana-mana parti atau kerajaan." },
    election: (e) => ({
      title: e.n ? `Keputusan PRU${e.n} ${e.year} di Semenanjung | Tiga Negara` : "Keputusan Pilihan Raya 1955 Tanah Melayu | Tiga Negara",
      desc: `${e.n ? `PRU${e.n} (${e.year})` : "Pilihan raya 1955"}: ${e.topBloc} menang ${e.topSeats} daripada ${e.seats} kerusi Semenanjung. Kerusi dan undi parti, saingan terdekat, dan main sendiri.`,
    }),
  },

  ui: {
    tagline: "Game strategi pilihan raya Malaysia",
    play: "Main sekarang", loading: "Memuatkan…", playThis: "Main pilihan raya ini", playFree: "Main percuma dalam pelayar",
    nav: { home: "Main", howto: "Cara bermain", elections: "Pilihan raya", parties: "Parti", faq: "Soalan lazim", about: "Tentang", privacy: "Privasi", disclaimer: "Penafian" },
    home: "Utama", language: "Bahasa", skip: "Langkau ke kandungan",
    noscript: "Tiga Negara memerlukan JavaScript untuk dimainkan. Semua yang tertulis di halaman ini masih boleh dibaca tanpanya.",
    footNote: "Game strategi rekaan berdasarkan data pilihan raya bersejarah. Tidak bergabung dengan, atau disokong oleh, mana-mana parti politik, calon, Suruhanjaya Pilihan Raya atau badan kerajaan.",
    updated: "Dikemas kini",
    prev: "Pilihan raya sebelumnya", next: "Pilihan raya berikutnya",
  },

  home: {
    whatTitle: "Apa itu Tiga Negara?",
    what: [
      "Tiga Negara: Semenanjung ialah game strategi percuma untuk pelayar, dalam semangat <i>Romance of the Three Kingdoms</i>, yang dimainkan di kawasan parlimen sebenar Semenanjung Malaysia. Pilih mana-mana daripada enam belas pilihan raya dari 1955 hingga PRU15 pada 2022, dan peta dibuka seperti yang ditinggalkan pengundi: setiap kerusi dipegang oleh calon yang benar-benar memenanginya, mengikut sempadan dan daftar pemilih tahun itu, dengan setiap kerajaan negeri di tempatnya.",
      "Kemudian giliran anda. Pimpin parti sebenar (UMNO, PAS, DAP, PKR, MCA, Bersatu, Amanah, Gerakan dan banyak lagi) dari bulan ke bulan: bina <i>jentera</i>, turun padang, berunding kerusi dengan rakan gabungan, harungi pilihan raya kecil dan lompat parti, dan bertempur dalam kempen apabila Parlimen dibubarkan. Anda menang dengan membentuk kerajaan persekutuan dan menjadi Perdana Menteri, sama ada melalui peti undi atau dengan mengumpul majoriti di Dewan Rakyat.",
      "Peta merangkumi kerusi parlimen Semenanjung (165 sejak 2004, 52 pada 1955); Sabah dan Sarawak tiada di dalamnya. Segala-galanya selepas bulan pertama ialah rekaan: andaian \"bagaimana jika\", bukan ramalan. Ia berjalan di telefon dan komputer tanpa perlu dipasang, dalam Bahasa Melayu, English, 中文 dan தமிழ்.",
    ],
    stepsTitle: "Bagaimana permainan berjalan",
    steps: [
      ["Pilih pilihan raya", "Enam belas pilihan raya, dari jalan ke Merdeka pada 1955 hingga Parlimen tergantung 2022."],
      ["Pilih parti", "Mana-mana parti yang memenangi kerusi pada tahun itu, dengan pemimpin dan calon sebenarnya. Pilih peraturan realistik atau peraturan Tiga Kerajaan."],
      ["Main hingga hari mengundi", "Satu giliran ialah satu hingga tiga bulan. Bina sokongan kerusi demi kerusi, urus gabungan anda, kemudian hadapi kempen."],
    ],
    electionsTitle: "Pilih pilihan raya",
    faqTitle: "Soalan",
    more: "Semua soalan",
  },

  faq: {
    h1: "Soalan lazim",
    intro: "Jawapan ringkas tentang permainan ini. Jika soalan anda tiada di sini, halaman Tentang menerangkan cara menghubungi kami.",
    items: [
      ["Adakah Tiga Negara percuma?", "Ya. Ia percuma dimainkan dalam mana-mana pelayar moden, tanpa muat turun, tanpa akaun dan tanpa iklan."],
      ["Pilihan raya mana yang boleh dimainkan?", "Kesemua enam belas yang diadakan di Semenanjung Malaysia dari 1955 hingga 2022: pilihan raya Majlis Perundangan Persekutuan 1955 dan pilihan raya umum PRU1 (1959) hingga PRU15 (2022). Setiap satu bermula daripada keputusan sebenar pilihan raya itu."],
      ["Mengapa Sabah dan Sarawak tiada dalam peta?", "Permainan ini berlatarkan Semenanjung sahaja. Majoriti dikira dalam kalangan kerusi Semenanjung, jadi jumlah yang diperlukan untuk memerintah berbeza daripada Dewan Rakyat sebenar. Sabah dan Sarawak mungkin ditambah dalam versi akan datang."],
      ["Adakah keputusannya benar?", "Kedudukan permulaan memang benar: setiap kerusi, calon, sempadan dan jumlah pemilih diambil daripada keputusan rasmi yang diterbitkan. Mulai bulan pertama, semuanya ialah simulasi, dan peristiwa serta keputusan dalam permainan ialah rekaan."],
      ["Adakah permainan ini menyokong mana-mana parti?", "Tidak. Ia tidak bergabung dengan mana-mana parti, calon atau badan kerajaan, dan setiap parti dimainkan dengan peraturan yang sama. Apa yang berlaku dalam permainan anda ialah hasil pilihan anda dan nasib, bukan ramalan atau sokongan."],
      ["Bolehkah saya bermain di telefon?", "Boleh. Ia direka untuk telefon dan komputer, dan boleh ditambah ke skrin utama. Setelah dimuatkan, permainan terus berjalan tanpa sambungan internet bagi pilihan raya yang telah anda buka."],
      ["Adakah permainan saya disimpan?", "Permainan disimpan secara automatik pada akhir setiap giliran, dalam pelayar anda sendiri. Tiada apa-apa dihantar ke pelayan, jadi simpanan kekal dalam peranti tempat anda bermain."],
      ["Dari mana datangnya data?", "Keputusan dan sempadan daripada Malaysian Election Corpus (electiondata.my), komposisi kaum daftar pemilih daripada TindakMalaysia, dan pendapatan isi rumah daripada Jabatan Perangkaan Malaysia (data.gov.my)."],
      ["Bolehkah saya main PRU16?", "Belum: PRU16 belum diadakan. Pilihan raya terkini dalam permainan ialah PRU15 (2022). Anda boleh bermula dari PRU15 dan meneruskan permainan ke PRU16 versi anda sendiri, seperti simulator PRU."],
      ["Bahasa apa yang ada?", "Bahasa Melayu, English, 中文 (Cina Ringkas) dan தமிழ் (Tamil). Nama kerusi dan nama orang kekal seperti di kertas undi."],
    ],
  },

  howto: {
    h1: "Cara bermain Tiga Negara",
    intro: "Tiga Negara dimainkan di kerusi parlimen Semenanjung Malaysia, satu giliran demi satu giliran. Inilah panduan penuh dari dalam permainan; lawatan berpandu juga akan membimbing anda melalui bulan pertama.",
  },

  elections: {
    h1: "Pilihan raya umum Malaysia, 1955–2022",
    intro: [
      "Enam belas pilihan raya telah diadakan di Semenanjung Malaysia sejak 1955: pilihan raya Majlis Perundangan Persekutuan yang membawa kepada Merdeka, dan lima belas pilihan raya umum bagi Dewan Rakyat. Setiap halaman di bawah memberikan keputusan di kerusi-kerusi Semenanjung, parti demi parti, bersama saingan terdekat dan kerajaan yang dibentuk.",
      "Angka hanya bagi Semenanjung Malaysia, bahagian negara tempat permainan ini dimainkan, dan diambil daripada Malaysian Election Corpus (electiondata.my). Kerusi di Sabah dan Sarawak dikira dalam jumlah keseluruhan tetapi tidak disenaraikan di sini.",
    ],
    cols: { year: "Tahun", election: "Pilihan raya", seats: "Kerusi Semenanjung", largest: "Kerusi terbanyak", pm: "Perdana Menteri" },
  },

  election: {
    crumb: (e) => (e.n ? `PRU${e.n} (${e.year})` : "1955"),
    h1: (e) => (e.n ? `PRU${e.n} (${e.year}): ${e.title}` : `1955: ${e.title}`),
    kicker: (e) => (e.n ? `Pilihan raya umum ke-${e.n} · Semenanjung Malaysia` : "Pilihan raya Majlis Perundangan Persekutuan · Tanah Melayu"),
    facts: "Fakta utama",
    f: {
      date: "Hari mengundi", seats: "Kerusi Semenanjung", national: "Kerusi Parlimen", electors: "Pemilih berdaftar (Semenanjung)",
      turnout: "Keluar mengundi (kerusi bertanding)", unopposed: "Menang tanpa bertanding", pm: "Kerajaan dipimpin oleh",
    },
    nationalNote: (n) => `${n} kesemuanya, bersama Sabah dan Sarawak`,
    summary: (e) => [
      e.n
        ? `Hari mengundi ialah ${e.dateText}. Semenanjung Malaysia memilih ${e.seats} daripada ${e.national} ahli Dewan Rakyat${e.national > e.seats ? ", selebihnya dari Sabah dan Sarawak" : ""}.`
        : `Hari mengundi ialah ${e.dateText}. Pengundi di Persekutuan Tanah Melayu memilih 52 ahli Majlis Perundangan Persekutuan, kerusi pilihan raya yang pertama dalam sejarah negara.`,
      `${e.topBloc} memenangi ${e.topSeats} daripada ${e.seats} kerusi Semenanjung dengan ${e.topShare}% undi di sana${e.second ? `, mendahului ${e.second} dengan ${e.secondSeats}` : ""}.`,
      `Peratus keluar mengundi di kerusi yang dipertandingkan ialah ${e.turnout}%${e.unopposed ? `, dan ${e.unopposed} kerusi dimenangi tanpa bertanding` : ""}. Kerajaan yang dibentuk selepas pilihan raya dipimpin oleh ${e.pm}.`,
    ].join(" "),
    partiesTitle: "Keputusan mengikut parti (Semenanjung Malaysia)",
    pc: { party: "Parti", bloc: "Gabungan", won: "Menang", ran: "Bertanding", votes: "Undi", share: "Peratus undi" },
    alone: "—",
    blocsTitle: "Kerusi mengikut gabungan",
    statesTitle: "Kerusi mengikut negeri",
    sc: { state: "Negeri", seats: "Kerusi", result: "Dimenangi oleh", gov: "Kerajaan negeri dipimpin oleh" },
    closeTitle: "Saingan paling sengit",
    bigTitle: "Majoriti terbesar",
    cc: { seat: "Kerusi", winner: "Pemenang", runner: "Tempat kedua", margin: "Majoriti" },
    votes: (n) => `${n} undi`,
    pts: (n) => `${n} mata`,
    unopposedTitle: "Menang tanpa bertanding",
    playTitle: "Main sendiri",
    playText: (e) => `Mulakan permainan di peta ${e.year}. Setiap kerusi dibuka seperti dimenangi pada hari mengundi; dari situ, mana-mana parti boleh mencuba nasib.`,
    source: "Sumber: Malaysian Election Corpus (electiondata.my), seperti digunakan dalam permainan. Kerusi Semenanjung sahaja; peratus undi ialah daripada undi sah di kerusi Semenanjung yang dipertandingkan.",
  },

  parties: {
    h1: "Parti dan gabungan di Semenanjung Malaysia",
    intro: [
      "Pilihan raya Malaysia dipertandingkan oleh gabungan sama seperti oleh parti. Perikatan UMNO, MCA dan MIC memenangi pilihan raya terawal; pada 1973–74 ia diperluas menjadi Barisan Nasional, yang memerintah hingga 2018. Parti pembangkang membentuk barisan mereka sendiri, dari Barisan Sosialis pada 1960-an hingga Barisan Alternatif, Pakatan Rakyat dan Pakatan Harapan, dan sejak 2020 Perikatan Nasional.",
      "Jadual di bawah dibina daripada data pilihan raya dalam permainan. Ia menyenaraikan gabungan yang disertai setiap parti dalam setiap pilihan raya dan kerusi Semenanjung yang dimenanginya. Ia hanya menggambarkan keputusan; ia tidak menilai dasar atau rekod mana-mana parti.",
    ],
    coalTitle: "Gabungan dalam setiap pilihan raya",
    coalCols: { year: "Pilihan raya", coalitions: "Gabungan dan parti anggotanya" },
    partyTitle: "Kerusi Semenanjung dimenangi mengikut parti",
    partyCols: { party: "Parti", founded: "Ditubuhkan" },
    founded: "Tahun penubuhan diberikan bagi parti-parti yang lebih besar sahaja.",
  },

  about: {
    h1: "Tentang Tiga Negara",
    body: [
      "Tiga Negara: Semenanjung ialah projek bebas: sebuah game strategi yang membolehkan sesiapa sahaja memainkan semula sejarah pilihan raya Malaysia di atas peta sebenar. Ia bermula sebagai idea pendidikan sivik: cara paling mudah untuk memahami kiraan kerusi, gabungan dan ayunan undi ialah dengan cuba memenanginya sendiri.",
      "Setiap permainan bermula dengan data sebenar. Keputusan dan sempadan kawasan daripada Malaysian Election Corpus (electiondata.my); komposisi kaum daftar pemilih setiap kerusi daripada TindakMalaysia; pendapatan isi rumah dan kemiskinan daripada Jabatan Perangkaan Malaysia (data.gov.my). Biografi ringkas ahli politik diringkaskan daripada rencana Wikipedia, dengan pautan ke setiap sumber.",
      "Potret dalam permainan ialah kartun yang dilukis oleh program, bukan gambar foto, dan lambang parti ialah lukisan semula yang dipermudah. Permainan ini tidak bergabung dengan, atau disokong oleh, mana-mana parti, calon, Suruhanjaya Pilihan Raya (SPR) atau badan kerajaan.",
    ],
    contactTitle: "Hubungi",
    contact: (c) => (c.email ? `Pembetulan data dan sebarang soalan dialu-alukan di <a href="mailto:${c.email}">${c.email}</a>.` : "Pembetulan data dan sebarang soalan amat dialu-alukan."),
    builtBy: (c) => (c.owner ? `Tiga Negara dibina oleh ${c.owner}.` : ""),
  },

  privacy: {
    h1: "Privasi",
    body: [
      ["Tiada akaun, tiada iklan", "Tiga Negara tidak memerlukan pendaftaran, tidak memaparkan iklan dan tidak menjual data. Anda boleh bermain tanpa memberikan sebarang maklumat peribadi."],
      ["Apa yang kekal dalam peranti anda", "Simpanan permainan, tetapan bahasa, bunyi dan grafik, serta tip bantuan yang telah anda lihat disimpan dalam storan tempatan pelayar anda. Satu kuki kecil (tn_lang) mengingati bahasa anda supaya halaman utama laman dibuka dalam bahasa itu. Untuk bermain tanpa internet, pelayar juga menyimpan salinan fail permainan. Mengosongkan data laman dalam pelayar akan memadamkan kesemuanya, termasuk simpanan permainan anda."],
      ["Apa yang direkodkan pelayan", "Laman ini berjalan di Cloudflare. Seperti mana-mana pelayan web, ia mengendalikan alamat IP anda untuk menghantar halaman, dan Cloudflare mungkin menyimpan log keselamatan. Apabila halaman yang tidak wujud diminta, pelayan mencatat nota ringkas (alamat yang diminta, jenis pelayar, halaman perujuk dan negara) supaya pautan rosak dapat dibaiki."],
      ["Bilangan pemain", "Semasa pilihan raya dimainkan, permainan memberitahu pelayan kami bahawa ada seseorang sedang bermain, menggunakan nombor rawak yang berubah setiap hari. Ia hanya mengira bilangan pemain: ia tidak tahu siapa anda dan tidak boleh mengikuti anda dari sehari ke sehari. Nombor itu dibuang dalam beberapa hari dan hanya jumlah harian disimpan."],
    ],
    webAnalytics: "Untuk melihat halaman yang digunakan, lawatan dikira dengan Cloudflare Web Analytics, yang tidak menggunakan kuki atau menjejak anda merentas laman.",
    events: "Permainan ini juga mengira peristiwa permainan tanpa nama (contohnya permainan dimulakan atau pilihan raya dipilih), tanpa sebarang nama, alamat atau pengenal.",
    contact: "Soalan tentang privasi boleh dihantar kepada hubungan di halaman Tentang.",
  },

  disclaimer: {
    h1: "Penafian",
    body: [
      "Tiga Negara ialah karya rekaan: sebuah game strategi berdasarkan data pilihan raya bersejarah. Setiap permainan bermula dengan keputusan sebenar sesuatu pilihan raya lalu; segala yang berlaku selepas itu, termasuk peristiwa, lompat parti, kempen, kenyataan dan keputusan, disimulasikan oleh program dan tidak pernah berlaku.",
      "Permainan ini tidak bergabung dengan, disokong oleh, atau berkaitan dengan mana-mana parti politik, gabungan, calon, Suruhanjaya Pilihan Raya Malaysia (SPR) atau badan kerajaan. Nama parti, gabungan dan individu digunakan semata-mata untuk menggambarkan rekod sejarah. Tiada apa-apa dalam permainan ini merupakan ramalan mana-mana pilihan raya akan datang, atau kenyataan sokongan atau tentangan terhadap mana-mana parti atau individu.",
      "Potret ialah kartun lukisan komputer, bukan rupa yang diambil daripada gambar foto, dan lambang parti ialah lukisan semula yang dipermudah untuk tujuan pengenalan. Biografi ialah ringkasan pendek daripada sumber awam, dengan pautan dalam permainan.",
      "Data pilihan raya diambil daripada set data awam dan mungkin mengandungi kesilapan. Jika anda menemuinya, sila maklumkan kepada kami (lihat halaman Tentang) dan ia akan dibetulkan.",
    ],
  },
};
