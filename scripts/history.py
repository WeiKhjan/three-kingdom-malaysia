"""Hand-written historical context that the raw election tables do not carry.

Everything here is editorial: short scenario notes, who actually formed each government
where the seat arithmetic alone does not say (hung assemblies, a Menteri Besar from a
smaller partner, a mid-term change of government), and electoral pacts between blocs.
"""

SCENARIO_NOTES = {
    "GE-00": {"title": "1955 · The Road to Merdeka",
              "blurb": "The first Federal Legislative Council election. The Alliance of UMNO, MCA and MIC sweeps 51 of 52 seats on a promise of independence; PAS takes the last one in Krian. Tunku Abdul Rahman becomes Chief Minister and Merdeka follows in 1957."},
    "GE-01": {"title": "1959 · A Young Federation",
              "blurb": "The first Parliament of independent Malaya. The Alliance wins 74 of 104 seats, but PAS captures Kelantan and Terengganu, and the Socialist Front and the PPP dig into the towns of the west coast."},
    "GE-02": {"title": "1964 · Under Konfrontasi",
              "blurb": "Malaysia is seven months old and Indonesia's Konfrontasi overshadows the campaign. The Alliance wins 89 of 104 peninsular seats. Singapore's PAP contests in Malaya and wins only Bangsar."},
    "GE-03": {"title": "1969 · The Alliance Shaken",
              "blurb": "The Alliance keeps power but loses its two-thirds majority and less than half the peninsular vote. Gerakan takes Penang, DAP and PPP surge in the towns, PAS holds Kelantan, and Perak and Selangor are left hung. Parliament is suspended after the 13 May violence and only reconvenes in 1971."},
    "GE-04": {"title": "1974 · Barisan Nasional Is Born",
              "blurb": "Tun Abdul Razak folds PAS, Gerakan and the PPP into a new, wider coalition: Barisan Nasional. It wins 104 of 114 peninsular seats, leaving DAP and Pekemas as the opposition. Kuala Lumpur has just become a Federal Territory."},
    "GE-05": {"title": "1978 · PAS Walks Out",
              "blurb": "After the Kelantan emergency of 1977, PAS is out of Barisan Nasional and loses its home state to UMNO and Berjasa. Hussein Onn's BN wins comfortably while DAP rebuilds in the cities."},
    "GE-06": {"title": "1982 · The Mahathir Era Begins",
              "blurb": "Dr Mahathir Mohamad's first election as Prime Minister, with Musa Hitam as deputy. Barisan Nasional wins a landslide, MCA recovers Chinese support, and Anwar Ibrahim enters Parliament for UMNO in Permatang Pauh."},
    "GE-07": {"title": "1986 · Rocket in the Cities",
              "blurb": "BN wins easily on new, larger boundaries, but DAP has its best result so far with 19 peninsular seats. PAS is reduced to a single seat, Pengkalan Chepa."},
    "GE-08": {"title": "1990 · UMNO Splits",
              "blurb": "Tengku Razaleigh's Semangat 46, born from the UMNO split of 1987, builds two fronts: Angkatan Perpaduan Ummah with PAS, and Gagasan Rakyat with DAP. They sweep Kelantan, yet BN keeps its two-thirds majority."},
    "GE-09": {"title": "1995 · Boom-Time Landslide",
              "blurb": "With the economy growing at nine percent a year, Barisan Nasional wins 65 percent of the vote, its best ever. DAP falls to eight peninsular seats; PAS and Semangat 46 hold on to Kelantan."},
    "GE-10": {"title": "1999 · Reformasi",
              "blurb": "A year after Anwar Ibrahim's sacking and arrest, PAS, DAP, Keadilan and PRM unite as Barisan Alternatif. The Malay vote splits: PAS wins 27 seats and takes Terengganu, but BN holds its two-thirds majority and DAP's Lim Kit Siang and Karpal Singh lose their seats."},
    "GE-11": {"title": "2004 · The Pak Lah Landslide",
              "blurb": "Abdullah Ahmad Badawi's first election brings BN ninety percent of Parliament. Terengganu returns to BN, PAS shrinks to seven seats and Keadilan survives with only Permatang Pauh."},
    "GE-12": {"title": "2008 · The Political Tsunami",
              "blurb": "Barisan Nasional loses its two-thirds majority for the first time since 1969. PKR, DAP and PAS win 80 peninsular seats and five states (Kelantan, Kedah, Penang, Perak and Selangor), then form Pakatan Rakyat."},
    "GE-13": {"title": "2013 · Ini Kalilah",
              "blurb": "Pakatan Rakyat wins the popular vote but BN keeps power with 133 of 222 seats. DAP and PKR dominate the cities while UMNO holds the rural heartland; Kedah returns to BN."},
    "GE-14": {"title": "2018 · Malaysia Baru",
              "blurb": "After sixty-one years, Barisan Nasional loses federal power. Pakatan Harapan (PKR, DAP, Amanah and Bersatu), led by the 92-year-old Dr Mahathir, wins amid the 1MDB scandal, while PAS sweeps the east coast on its own."},
    "GE-15": {"title": "2022 · The Hung Parliament",
              "blurb": "Automatic registration and Undi18 swell the roll to 21 million. No coalition wins a majority: Pakatan Harapan leads, Perikatan Nasional rides a 'green wave' that makes PAS the largest single party, and BN collapses to 30. Anwar Ibrahim forms a unity government, and the new anti-hopping law stops MPs changing party."},
}

# Lead party of the federal government formed after each election, and the Prime Minister.
FEDERAL = {
    "GE-00": {"lead": "UMNO", "pm": "Tunku Abdul Rahman (Chief Minister)"},
    "GE-01": {"lead": "UMNO", "pm": "Tunku Abdul Rahman"},
    "GE-02": {"lead": "UMNO", "pm": "Tunku Abdul Rahman"},
    "GE-03": {"lead": "UMNO", "pm": "Tunku Abdul Rahman, then Abdul Razak Hussein (1970)"},
    "GE-04": {"lead": "UMNO", "pm": "Abdul Razak Hussein"},
    "GE-05": {"lead": "UMNO", "pm": "Hussein Onn"},
    "GE-06": {"lead": "UMNO", "pm": "Mahathir Mohamad"},
    "GE-07": {"lead": "UMNO", "pm": "Mahathir Mohamad"},
    "GE-08": {"lead": "UMNO", "pm": "Mahathir Mohamad"},
    "GE-09": {"lead": "UMNO", "pm": "Mahathir Mohamad"},
    "GE-10": {"lead": "UMNO", "pm": "Mahathir Mohamad"},
    "GE-11": {"lead": "UMNO", "pm": "Abdullah Ahmad Badawi"},
    "GE-12": {"lead": "UMNO", "pm": "Abdullah Ahmad Badawi, then Najib Razak (2009)"},
    "GE-13": {"lead": "UMNO", "pm": "Najib Razak"},
    "GE-14": {"lead": "BERSATU", "pm": "Mahathir Mohamad"},
    "GE-15": {"lead": "PKR", "pm": "Anwar Ibrahim"},
}

# Pacts: blocs (coalition codes or party codes) that do not attack each other and may govern together.
PACTS = {
    "GE-03": [["DAP", "GERAKAN"], ["DAP", "PPP"], ["GERAKAN", "PPP"]],
    "GE-08": [["APU", "GR"]],
    "GE-15": [["PH", "BN"]],
}

ALL_STATES = ["Perlis", "Kedah", "Kelantan", "Terengganu", "Pulau Pinang", "Perak", "Pahang", "Selangor",
              "Negeri Sembilan", "Melaka", "Johor"]


def _penang_gerakan(note="Gerakan held the Chief Minister's post within Barisan Nasional."):
    return {"Pulau Pinang": {"lead": "GERAKAN", "partnersAdd": ["UMNO", "MCA", "MIC"], "note": note}}


STATE_GOV_OVERRIDES = {
    "GE-00": {s: {"lead": "UMNO", "partners": ["MCA", "MIC"], "seats": {}, "total": 0, "election": None,
                  "note": "Before Merdeka there were no fully elected state assemblies; the Alliance dominated the state and settlement councils."}
              for s in ALL_STATES},
    "GE-01": {"Pulau Pinang": {"lead": "MCA", "note": "Chief Minister Wong Pow Nee (MCA) led the Alliance government."}},
    "GE-02": {"Pulau Pinang": {"lead": "MCA", "note": "Chief Minister Wong Pow Nee (MCA) led the Alliance government."}},
    "GE-03": {"Perak": {"lead": "UMNO", "partners": ["MCA", "MIC"], "note": "Hung assembly (Alliance 19 of 40). The Alliance stayed in office after the emergency."},
              "Selangor": {"lead": "UMNO", "partners": ["MCA", "MIC"], "note": "Hung assembly (Alliance 14 of 28). The Alliance stayed in office under Harun Idris."}},
    "GE-04": _penang_gerakan(),
    "GE-05": _penang_gerakan(),
    "GE-06": _penang_gerakan(),
    "GE-07": _penang_gerakan(),
    "GE-08": _penang_gerakan(),
    "GE-09": _penang_gerakan(),
    "GE-10": _penang_gerakan(),
    "GE-11": _penang_gerakan(),
    "GE-12": {"Perak": {"lead": "PAS", "partners": ["DAP", "PKR"], "note": "Pakatan Rakyat governed with Mohammad Nizar Jamaluddin (PAS) as Menteri Besar until the 2009 defections."}},
    "GE-13": {"Selangor": {"lead": "PKR", "partners": ["DAP", "PAS"], "note": "Khalid Ibrahim (PKR) remained Menteri Besar."}},
    "GE-14": {"Negeri Sembilan": {"lead": "PKR", "partners": ["DAP", "AMANAH", "BERSATU"], "note": "Aminuddin Harun (PKR) became Menteri Besar."},
              "Melaka": {"lead": "AMANAH", "partners": ["DAP", "PKR", "BERSATU"], "note": "Adly Zahari (Amanah) became Chief Minister."},
              "Johor": {"lead": "BERSATU", "partners": ["DAP", "AMANAH", "PKR"], "note": "Osman Sapian (Bersatu) became Menteri Besar."},
              "Kedah": {"lead": "BERSATU", "partners": ["PKR", "AMANAH", "DAP"], "note": "Pakatan Harapan held exactly half the seats; Mukhriz Mahathir (Bersatu) formed the government."},
              "Perak": {"lead": "BERSATU", "partners": ["DAP", "PKR", "AMANAH"], "note": "Hung assembly; Pakatan Harapan governed with two crossovers under Ahmad Faizal Azumu (Bersatu)."}},
    "GE-15": {"Kedah": {"lead": "PAS", "partners": ["BERSATU"], "note": "Perikatan Nasional has governed since the 2020 change of government; Muhammad Sanusi Md Nor (PAS) is Menteri Besar."},
              "Kelantan": {"lead": "PAS", "partners": ["BERSATU"], "note": "PAS government, now within Perikatan Nasional."},
              "Terengganu": {"lead": "PAS", "partners": ["BERSATU"], "note": "PAS government, now within Perikatan Nasional."},
              "Perak": {"lead": "UMNO", "partners": ["DAP", "PKR", "AMANAH", "MCA", "MIC"], "note": "Hung assembly; BN and Pakatan Harapan formed a unity government under Saarani Mohamad (UMNO)."},
              "Pahang": {"lead": "UMNO", "partners": ["DAP", "PKR", "AMANAH", "MCA", "MIC"], "note": "Hung assembly; BN and Pakatan Harapan formed a unity government under Wan Rosdy Wan Ismail (UMNO)."},
              "Negeri Sembilan": {"lead": "PKR", "partners": ["DAP", "AMANAH"], "note": "Aminuddin Harun (PKR) is Menteri Besar (2018 assembly)."},
              "Selangor": {"lead": "PKR", "partners": ["DAP", "AMANAH"], "note": "Amirudin Shari (PKR) is Menteri Besar (2018 assembly)."},
              "Pulau Pinang": {"lead": "DAP", "partners": ["PKR", "AMANAH"], "note": "Chow Kon Yeow (DAP) is Chief Minister (2018 assembly)."}},
}


# Who led each party on polling day. Each entry is (pattern matched against the candidate's
# name, title). A leader who did not stand for a peninsular seat is simply left out, and the
# game falls back to the party's most senior MP.
def _l(pattern, title="President"):
    return (pattern, title)


_SG = "Secretary-General"
LEADERS = {
    "GE-00": {"UMNO": _l("tunku abdul rahman"), "MIC": _l("sambanthan"), "NEG": _l("onn bin jaafar")},
    "GE-01": {"UMNO": _l("tunku abdul rahman"), "MIC": _l("sambanthan"), "PAS": _l("burhanuddin"),
              "PPP": _l("dharma raja seenivasagam"), "PR": _l("boestamam"), "NEG": _l("onn bin jaafar"),
              "LPM": _l("ishak bin mohammad", "Chairman")},
    "GE-02": {"UMNO": _l("tunku abdul rahman"), "MCA": _l("tan siew sin"), "MIC": _l("sambanthan"),
              "PPP": _l("dharma raja seenivasagam"), "UDP": _l("lim chong eu", "Founder and leader"),
              "PAP": _l("devan nair", "Leader in Malaya")},
    "GE-03": {"UMNO": _l("tunku abdul rahman"), "MCA": _l("tan siew sin"), "MIC": _l("sambanthan"),
              "PAS": _l("asri bin muda", "Acting President"), "DAP": _l("goh hock guan", _SG),
              "PPP": _l("sri padhmaraja seenivasagam")},
    "GE-04": {"UMNO": _l("abdul razak bin hussein"), "MCA": _l("lee san choon", "Acting President"),
              "MIC": _l("manickavasagam"), "PAS": _l("asri bin muda"), "GERAKAN": _l("lim chong eu"),
              "DAP": _l("lim kit siang", _SG), "PEKEMAS": _l("tan chee khoon"),
              "PPP": _l("sri padhmaraja seenivasagam")},
    "GE-05": {"UMNO": _l("hussein bin onn"), "MCA": _l("lee san choon"), "MIC": _l("manickavasagam"),
              "PAS": _l("asri bin muda"), "DAP": _l("lim kit siang", _SG)},
    "GE-06": {"UMNO": _l("mahathir bin mohamad"), "MCA": _l("lee san choon"), "MIC": _l("samy vellu"),
              "PAS": _l("asri bin muda"), "DAP": _l("lim kit siang", _SG)},
    "GE-07": {"UMNO": _l("mahathir bin mohamad"), "MCA": _l("tan koon swan"), "MIC": _l("samy vellu"),
              "PAS": _l("yusof rawa"), "GERAKAN": _l("lim keng yaik"), "DAP": _l("lim kit siang", _SG)},
    "GE-08": {"UMNO": _l("mahathir bin mohamad"), "MCA": _l("ling liong sik"), "MIC": _l("samy vellu"),
              "PAS": _l("fadzil bin md"), "GERAKAN": _l("lim keng yaik"), "DAP": _l("lim kit siang", _SG),
              "S46": _l("razaleigh")},
    "GE-09": {"UMNO": _l("mahathir bin mohamad"), "MCA": _l("ling liong sik"), "MIC": _l("samy vellu"),
              "PAS": _l("fadzil bin md"), "GERAKAN": _l("lim keng yaik"), "DAP": _l("lim kit siang", _SG),
              "S46": _l("razaleigh")},
    "GE-10": {"UMNO": _l("mahathir bin mohamad"), "MCA": _l("ling liong sik"), "MIC": _l("samy vellu"),
              "PAS": _l("fadzil bin md"), "GERAKAN": _l("lim keng yaik"), "DAP": _l("lim kit siang", _SG),
              "PKN": _l("wan azizah"), "PRM": _l("syed husin bin ali")},
    "GE-11": {"UMNO": _l("abdullah bin ahmad badawi"), "MCA": _l("ong ka ting"), "MIC": _l("samy vellu"),
              "PAS": _l("abdul hadi bin awang"), "GERAKAN": _l("lim keng yaik"), "DAP": _l("kerk kim hock", _SG),
              "PKR": _l("wan azizah")},
    "GE-12": {"UMNO": _l("abdullah bin ahmad badawi"), "MCA": _l("ong ka ting"), "MIC": _l("samy vellu"),
              "PAS": _l("abdul hadi bin awang"), "GERAKAN": _l("koh tsu koon", "Acting President"),
              "DAP": _l("lim guan eng", _SG), "PKR": _l("wan azizah")},
    "GE-13": {"UMNO": _l("najib bin abdul razak"), "MIC": _l("palanivel"), "PAS": _l("abdul hadi bin awang"),
              "DAP": _l("lim guan eng", _SG), "PKR": _l("anwar bin ibrahim", "Ketua Umum (de facto leader)")},
    "GE-14": {"UMNO": _l("najib bin abdul razak"), "MCA": _l("liow tiong lai"), "MIC": _l("subramaniam a/l sathasivam"),
              "PAS": _l("abdul hadi bin awang"), "GERAKAN": _l("mah siew keong"), "DAP": _l("lim guan eng", _SG),
              "PKR": _l("wan azizah"), "BERSATU": _l("mahathir bin mohamad", "Chairman"), "AMANAH": _l("mohamad bin sabu")},
    "GE-15": {"UMNO": _l("ahmad zahid bin hamidi"), "MCA": _l("wee ka siong"), "MIC": _l("vigneswaran"),
              "PAS": _l("abdul hadi bin awang"), "BERSATU": _l("muhyiddin"), "DAP": _l("loke siew fook", _SG),
              "PKR": _l("anwar bin ibrahim"), "AMANAH": _l("mohamad bin sabu"), "MUDA": _l("syed saddiq"),
              "PEJUANG": _l("mukhriz")},
}
