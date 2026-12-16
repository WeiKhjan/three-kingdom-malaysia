// Bonds between real politicians, used in history mode (js/game/history.js).
// Rows: [person id, person id, kind, note, from year, to year]; kind is kin | mentor | ally | rival.
// Only well-documented ties: family, long partnerships, and open contests for the same post.
export const REL = [
  ["ZAT99", "4XZBA", "mentor", "", 1982, 1998], // mahathir / anwar
  ["ZAT99", "4XZBA", "rival", "", 1998, 2016], // mahathir / anwar
  ["ZAT99", "4XZBA", "ally", "", 2016, 2020], // mahathir / anwar
  ["ZAT99", "4XZBA", "rival", "", 2020, 0], // mahathir / anwar
  ["ZAT99", "Z1HZG", "kin", "", 0, 0], // mahathir / mukhriz
  ["4XZBA", "2EWWY", "kin", "", 0, 0], // anwar / wanazizah
  ["4XZBA", "5TW3P", "kin", "", 0, 0], // anwar / nurul
  ["2EWWY", "5TW3P", "kin", "", 0, 0], // wanazizah / nurul
  ["YQJ5S", "31SVK", "kin", "", 0, 0], // lks / lge
  ["KX9VT", "NV73R", "kin", "", 0, 0], // karpal / gobind
  ["KX9VT", "S2C9M", "kin", "", 0, 0], // karpal / ramkarpal
  ["NV73R", "S2C9M", "kin", "", 0, 0], // gobind / ramkarpal
  ["5T56W", "A1MW6", "kin", "", 0, 0], // razak / najib
  ["17NS4", "B9H3E", "kin", "", 0, 0], // onn / hussein
  ["B9H3E", "HWAMS", "kin", "", 0, 0], // hussein / hisham
  ["5T56W", "B9H3E", "kin", "", 0, 0], // razak / hussein
  ["A1MW6", "HWAMS", "kin", "", 0, 0], // najib / hisham
  ["PSEP4", "FHC75", "kin", "", 0, 0], // nikaziz / nikabduh
  ["VDMZD", "YZ4T9", "kin", "", 0, 0], // yusofrawa / mujahid
  ["T2NWC", "KHMCT", "kin", "", 0, 0], // badawi / khairy
  ["6ZMJF", "VCYZ9", "kin", "", 0, 0], // drs / sps
  ["WG22B", "AFD88", "kin", "", 0, 0], // nga / ngeh
  ["CMVBA", "5T56W", "ally", "", 0, 0], // tunku / razak
  ["CMVBA", "KGXG0", "ally", "", 0, 0], // tunku / ismail
  ["5T56W", "KGXG0", "ally", "", 0, 0], // razak / ismail
  ["CMVBA", "AE0MW", "ally", "", 0, 0], // tunku / tansiewsin
  ["CMVBA", "DV0Q1", "ally", "", 0, 0], // tunku / sambanthan
  ["CMVBA", "X0HJ7", "rival", "", 1959, 1969], // tunku / limce
  ["CMVBA", "ZAT99", "rival", "", 1969, 1990], // tunku / mahathir
  ["ZAT99", "S09CJ", "ally", "", 1981, 1986], // mahathir / musa
  ["ZAT99", "S09CJ", "rival", "", 1986, 1990], // mahathir / musa
  ["S09CJ", "PJJMW", "rival", "", 1981, 1986], // musa / kuli
  ["S09CJ", "PJJMW", "ally", "", 1987, 1989], // musa / kuli
  ["ZAT99", "PJJMW", "rival", "", 1987, 1996], // mahathir / kuli
  ["PJJMW", "2P3FX", "ally", "", 1987, 1996], // kuli / rais
  ["ZAT99", "8CBDQ", "ally", "", 0, 0], // mahathir / daim
  ["ZAT99", "Y6C2N", "ally", "", 1981, 1998], // mahathir / sanusi
  ["ZAT99", "21FC5", "ally", "", 0, 0], // mahathir / rafidah
  ["ZAT99", "H9CSE", "ally", "", 1986, 1993], // mahathir / ghafar
  ["H9CSE", "4XZBA", "rival", "", 1993, 1998], // ghafar / anwar
  ["4XZBA", "YGBJT", "ally", "", 1993, 1998], // anwar / zahid
  ["4XZBA", "YGBJT", "ally", "", 2022, 0], // anwar / zahid
  ["ZAT99", "T2NWC", "rival", "", 2006, 2009], // mahathir / badawi
  ["ZAT99", "A1MW6", "rival", "", 2015, 0], // mahathir / najib
  ["A1MW6", "20SC1", "ally", "", 2009, 2015], // najib / muhyiddin
  ["A1MW6", "20SC1", "rival", "", 2015, 0], // najib / muhyiddin
  ["A1MW6", "YGBJT", "ally", "", 2009, 0], // najib / zahid
  ["ZAT99", "20SC1", "ally", "", 2016, 2020], // mahathir / muhyiddin
  ["ZAT99", "20SC1", "rival", "", 2020, 0], // mahathir / muhyiddin
  ["20SC1", "Z1HZG", "ally", "", 2016, 2020], // muhyiddin / mukhriz
  ["20SC1", "Z1HZG", "rival", "", 2020, 0], // muhyiddin / mukhriz
  ["ZAT99", "8SS82", "mentor", "", 2016, 0], // mahathir / saddiq
  ["4XZBA", "39C6H", "mentor", "", 1987, 2018], // anwar / azmin
  ["4XZBA", "39C6H", "rival", "", 2019, 0], // anwar / azmin
  ["39C6H", "EZTZ6", "ally", "", 0, 0], // azmin / zuraida
  ["39C6H", "YAVVC", "rival", "", 2018, 0], // azmin / rafizi
  ["4XZBA", "YAVVC", "ally", "", 2010, 0], // anwar / rafizi
  ["20SC1", "39C6H", "ally", "", 2020, 0], // muhyiddin / azmin
  ["20SC1", "S9K65", "ally", "", 2020, 0], // muhyiddin / hamzah
  ["YGBJT", "XB7C2", "rival", "", 2021, 0], // zahid / sabri
  ["YGBJT", "KHMCT", "rival", "", 2022, 0], // zahid / khairy
  ["YGBJT", "HWAMS", "rival", "", 2022, 0], // zahid / hisham
  ["4XZBA", "YQJ5S", "ally", "", 1999, 0], // anwar / lks
  ["YQJ5S", "KX9VT", "ally", "", 0, 0], // lks / karpal
  ["YQJ5S", "3A1KH", "ally", "", 0, 0], // lks / chen
  ["YQJ5S", "ZAT99", "rival", "", 1981, 2016], // lks / mahathir
  ["YQJ5S", "ZAT99", "ally", "", 2016, 2020], // lks / mahathir
  ["31SVK", "VVDYK", "ally", "", 0, 0], // lge / loke
  ["31SVK", "049AK", "ally", "", 0, 0], // lge / pua
  ["4XZBA", "NBCDR", "ally", "", 2008, 2015], // anwar / hadi
  ["4XZBA", "NBCDR", "rival", "", 2015, 0], // anwar / hadi
  ["NBCDR", "Q7726", "rival", "", 2015, 0], // hadi / matsabu
  ["NBCDR", "YQJ5S", "rival", "", 2001, 0], // hadi / lks
  ["NBCDR", "EQXRZ", "ally", "", 0, 0], // hadi / tuanibrahim
  ["NBCDR", "PW79R", "ally", "", 0, 0], // hadi / takiyuddin
  ["Q7726", "0TZ55", "ally", "", 0, 0], // matsabu / khalid
  ["Q7726", "YZ4T9", "ally", "", 0, 0], // matsabu / mujahid
  ["Q7726", "WPY3K", "ally", "", 0, 0], // matsabu / hatta
  ["BG1ZV", "PSEP4", "rival", "", 1982, 1992], // asri / nikaziz
  ["X0HJ7", "Y3YXE", "ally", "", 1968, 1971], // limce / tanck
  ["X0HJ7", "Y3YXE", "rival", "", 1971, 0], // limce / tanck
  ["65VJJ", "CPXYT", "mentor", "", 0, 0], // ling / okt
  ["85THA", "JNRSD", "rival", "", 2008, 2010], // otk / csl
  ["XVQF2", "JNRSD", "rival", "", 2010, 2013], // liow / csl
  ["XVQF2", "PEF78", "ally", "", 0, 0], // liow / wee
  ["HK14R", "E3Z27", "rival", "", 1979, 2006], // samy / subra
  ["HK14R", "XWRAF", "mentor", "", 1990, 2010], // samy / palanivel
  // from the researched biographies (research/rel_candidates.txt), reviewed by hand
  ["17NS4", "HWAMS", "kin", "", 0, 0],
  ["KGXG0", "XSZPV", "kin", "", 0, 0],
  ["J5Y3D", "R4SH4", "kin", "", 0, 0],
  ["Y3YXE", "PFG2N", "kin", "", 0, 0],
  ["PSEP4", "EQXRZ", "kin", "", 0, 0],
  ["J4X80", "W520B", "kin", "", 0, 0],
  ["6ESM6", "6Z9Q6", "kin", "", 0, 0],
  ["ZS8NF", "4PQVN", "kin", "", 0, 0],
  ["14K6X", "H9CSE", "kin", "", 0, 0],
  ["YQJ5S", "HJQ65", "kin", "", 0, 0],
  ["31SVK", "HJQ65", "kin", "", 0, 0],
  ["KT701", "2B34B", "kin", "", 0, 0],
  ["CPXYT", "53TH5", "kin", "", 0, 0],
  ["49P2V", "0TZ55", "kin", "", 0, 0],
  ["JNRSD", "18CNY", "kin", "", 0, 0],
  ["03Y5R", "KHMCT", "kin", "", 0, 0],
  ["85FP1", "W6E0K", "kin", "", 0, 0],
  ["EJDED", "YW11T", "kin", "", 0, 0],
  ["PC2BK", "5SF6R", "kin", "", 0, 0],
  ["EQXRZ", "FHC75", "kin", "", 0, 0],
  ["FKRS8", "KGXG0", "kin", "", 0, 0],
  ["CMVBA", "17NS4", "rival", "", 1951, 1962],
  ["DV0Q1", "MG6TF", "rival", "", 1971, 1973],
  ["BAHYV", "787RT", "rival", "", 1977, 1981],
  ["WYTPP", "RX6GS", "rival", "", 1983, 1985],
  ["65VJJ", "PZ9VZ", "rival", "", 2001, 2003],
  ["E3Z27", "XWRAF", "rival", "", 2006, 2010],
  ["21FC5", "468BS", "rival", "", 2009, 2010],
  ["1X0G4", "CPXYT", "rival", "", 2005, 2008],
  ["1X0G4", "85THA", "rival", "", 2008, 2009],
  ["CPXYT", "JNRSD", "rival", "", 2010, 2010],
  ["Q7726", "R6GP7", "rival", "", 2011, 2015],
  ["QK8JQ", "XWRAF", "rival", "", 2013, 2015],
  ["G6B66", "39C6H", "rival", "", 2014, 0],
  ["5TW3P", "YAVVC", "rival", "", 2025, 0],
  ["8SRBC", "AE0MW", "rival", "", 1973, 1974],
  ["6ESM6", "4XZBA", "rival", "", 1982, 1998],
  ["S9K65", "4XZBA", "rival", "", 2022, 0],
  ["X0HJ7", "YQJ5S", "rival", "", 1986, 1990],
  ["F71J5", "YQJ5S", "rival", "", 1986, 1990],
  ["F71J5", "X0HJ7", "mentor", "", 0, 0],
  ["0F8SF", "5T56W", "mentor", "", 0, 0],
  ["Q6H22", "ZAT99", "mentor", "", 0, 0],
  ["4ZPGD", "YQJ5S", "mentor", "", 0, 0],
  ["49P2V", "S09CJ", "mentor", "", 0, 0],
  ["49P2V", "5VHT8", "mentor", "", 0, 0],
  ["85THA", "5AP8V", "mentor", "", 0, 0],
  ["HYCN5", "YQJ5S", "mentor", "", 0, 0],
  ["QKYJV", "ZAT99", "mentor", "", 0, 0],
  ["PC2BK", "31SVK", "mentor", "", 0, 0],
  ["9324Z", "4XZBA", "mentor", "", 0, 0],
  ["QR2X5", "Z1HZG", "mentor", "", 0, 0],
  ["FVP91", "39C6H", "mentor", "", 0, 2020],
  ["FVP91", "39C6H", "rival", "", 2020, 0],
  ["865P5", "PSEP4", "mentor", "", 0, 0],
  ["XCY7K", "H9CSE", "mentor", "", 0, 0],
  ["8SRBC", "F71J5", "mentor", "", 0, 0],
  ["B9H3E", "ZAT99", "ally", "", 1976, 1981],
  ["SHFFP", "CPJGD", "ally", "", 0, 0],
  ["RX6GS", "5AP8V", "ally", "", 0, 0],
  ["RX6GS", "65VJJ", "ally", "", 0, 0],
  ["5AP8V", "65VJJ", "ally", "", 0, 0],
  ["FT9NN", "NBCDR", "ally", "", 0, 0],
  ["FT9NN", "PSEP4", "ally", "", 0, 0],
  ["FT9NN", "4XZBA", "ally", "", 1998, 2002],
  ["NBCDR", "PSEP4", "ally", "", 0, 2015],
  ["WQYZ0", "4XZBA", "ally", "", 2003, 0],
  ["WQYZ0", "2EWWY", "ally", "", 2003, 0],
  ["6ESM6", "PJJMW", "ally", "", 1989, 1996],
  ["KT701", "PJJMW", "ally", "", 1989, 1996],
  ["PKZ88", "Q7726", "ally", "", 2015, 0],
  ["YZTTD", "Q7726", "ally", "", 2015, 0],
  ["D621J", "Q7726", "ally", "", 2015, 0],
  ["KX9VT", "4XZBA", "ally", "", 1998, 0],
  ["MP2KE", "4XZBA", "ally", "", 1999, 2022],
  ["G6B66", "4XZBA", "ally", "", 1999, 0],
  ["Q00F7", "39C6H", "ally", "", 2020, 0],
  ["P455C", "YGBJT", "ally", "", 2018, 0],
  ["R3DTE", "YGBJT", "ally", "", 2020, 0],
  ["XCY7K", "4XZBA", "ally", "", 0, 0],
  ["6W6HV", "BBXZ3", "ally", "", 0, 0],
  ["QYJWW", "BBXZ3", "ally", "", 0, 0],
  ["Y3YXE", "BBXZ3", "ally", "", 0, 0],
  ["GAEXC", "8SRBC", "ally", "", 0, 0],
  ["DX3AH", "65VJJ", "ally", "", 0, 0],
  ["WYTPP", "798XS", "ally", "", 0, 0],
];
