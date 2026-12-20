// ==========================================
// WHICH KIND OF PLACE REALLY SERVES A DISH (21 Dec 2026)
//
// Before this, a place was suggested for every dish of a broad group: a döner shop for
// karnıyarık, a fish restaurant for çiğ köfte, a vegan café for kelle paça. Now a place
// has narrow specialties (read from its name and its own description) and each dish lists
// the specialties that normally serve it. A dish that is in no list here is only suggested
// at places that are known or listed for that very dish.
// Fewer than 5 places (or none: the app offers a Maps search) is better than a wrong one.
// ==========================================

export type Specialty =
  | "kebap" | "ocakbasi" | "et" | "doner" | "kofte" | "ciger" | "tavuk" | "pilav"
  | "balik" | "meze" | "ev" | "corba" | "paca"
  | "pide" | "lahmacun" | "borek" | "firin"
  | "kahvalti" | "tost" | "burger"
  | "italyan" | "manti"
  | "baklava" | "kunefe" | "sutlu" | "pastane" | "dondurma" | "lokum" | "helva"
  | "salata" | "vegan";

// Words (normalised, matched at the start of a word) that show a specialty. A word with @
// counts only in the place's name: a description often mentions a single dish.
export const SPECIALTY_WORDS: Record<Specialty, string[]> = {
  kebap: ["kebap", "kebab"],
  ocakbasi: ["ocakbasi", "ocak basi", "mangal"],
  et: ["steak", "kasap", "et lokanta", "et restoran", "etci", "bonfile", "antrikot"],
  doner: ["doner", "iskender"],
  kofte: ["@kofte", "kofteci", "izgara kofte", "kofte cesit"],
  ciger: ["ciger"],
  tavuk: ["@tavuk", "@pilic", "tavukcu", "izgara tavuk", "tavuk izgara", "@chicken"],
  pilav: ["pilavci", "nohutlu pilav"],
  balik: ["@balik", "balikci", "balik restoran", "deniz urun", "seafood"],
  meze: ["meze", "meyhane"],
  ev: ["ev yemek", "esnaf", "lokanta", "tencere", "sulu yemek", "zeytinyagli yemek", "zeytinyaglilar"],
  corba: ["@corba", "corbaci", "corba cesit", "corbalar"],
  paca: ["kelle paca", "@paca", "iskembe"],
  pide: ["pide"],
  lahmacun: ["lahmacun"],
  borek: ["borek"],
  firin: ["firini", "simit", "pogaca", "gevrek"],
  kahvalti: ["kahvalti", "breakfast"],
  tost: ["tost", "bufe", "sandvic", "kumru"],
  burger: ["burger", "hamburger"],
  italyan: ["pizza", "pizzeria", "italyan", "makarna"],
  manti: ["manti"],
  baklava: ["baklava"],
  kunefe: ["kunefe"],
  sutlu: ["muhallebi", "sutlu tatli", "kazandibi"],
  pastane: ["pastane", "patisserie"],
  dondurma: ["dondurma"],
  lokum: ["@lokum", "lokumcu", "sekerci", "sekerleme"],
  helva: ["@helva", "helvaci"],
  salata: ["salata", "salad", "bowl", "saglikli"],
  vegan: ["vegan", "vejetaryen"]
};

// Phrases that contain a specialty word but mean another food.
export const NOT_A_SPECIALTY: [Specialty, string[]][] = [
  ["kofte", ["cig kofte", "cigkofte", "mercimek kofte", "icli kofte"]],
  ["tavuk", ["tavuk gogsu tatli", "tavukgogsu"]],
  ["doner", ["tavuk doner"]],
  ["ev", ["et lokanta", "kebap lokanta", "balik lokanta", "kofte lokanta"]],
  ["corba", ["balik corba"]],
  ["firin", ["simit kebab"]],
  ["kebap", ["cag kebab", "cag kebap"]],
  ["baklava", ["baklava boreg"]],
  ["dondurma", ["dondurmali", "tulumba ve dondurma", "tulumba tatlisi dondurma"]],
  ["borek", ["ci borek", "cig borek"]],
  ["pide", ["kir pide"]],
  ["balik", ["balikesir"]]
];

// Dish key -> specialties that normally serve it.
export const DISH_SPECIALTIES: Record<string, Specialty[]> = {
  // kebap, et, döner, köfte
  "adana-kebap": ["kebap", "ocakbasi"],
  "beyti-sarma": ["kebap", "ocakbasi"],
  "ali-nazik-kebabi": ["kebap"],
  "kuzu-sis": ["kebap", "ocakbasi"],
  "kuzu-pirzola": ["ocakbasi", "et", "kebap"],
  "izgara-bonfile": ["et"],
  "ciger-sis": ["ciger", "ocakbasi"],
  "et-doner": ["doner"],
  "pilav-ustu-doner": ["doner"],
  "tavuk-doner-durum-eco": ["doner"],
  "iskender": ["doner"],
  "izgara-kofte": ["kofte"],
  "cizbiz-kofte": ["kofte"],
  "ekmek-arasi-kofte-eco": ["kofte"],
  "kofte-piyaz": ["kofte"],
  "piyaz": ["kofte"],
  // tavuk
  "tavuk-sis": ["kebap", "ocakbasi", "tavuk"],
  "tavuk-kanat-cheat": ["ocakbasi", "kebap", "tavuk"],
  "tavuk-pirzola": ["ocakbasi", "tavuk"],
  "tavuk-gogsu": ["tavuk"],
  "firinda-tavuk": ["ev", "tavuk"],
  "tavuklu-nohutlu-pilav-eco": ["pilav"],
  // balık
  "izgara-levrek": ["balik"],
  "izgara-cipura": ["balik"],
  "izgara-somon": ["balik"],
  "hamsi-tava": ["balik"],
  "karides-guvec": ["balik"],
  "kalamar-tava": ["balik"],
  "midye-tava": ["balik"],
  // ev yemekleri, zeytinyağlılar, mezeler
  "turlu": ["ev"],
  "karniyarik": ["ev"],
  "patates-oturtma-eco": ["ev"],
  "taze-fasulye": ["ev"],
  "kuru-fasulye-pilav-eco": ["ev"],
  "nohut-yemegi": ["ev"],
  "bezelye": ["ev"],
  "sebzeli-guvec": ["ev"],
  "imam-bayildi": ["ev"],
  "biber-dolmasi": ["ev"],
  "lahana-sarmasi": ["ev"],
  "bulgur-pilavi": ["ev"],
  "mucver": ["ev"],
  "yaprak-sarmasi": ["ev", "meze"],
  "enginar": ["ev", "meze"],
  "barbunya-pilaki": ["ev", "meze"],
  "cacik": ["ev", "meze"],
  "humus": ["meze", "vegan"],
  "babagannus": ["meze"],
  "muhammara-acuka": ["meze"],
  "fava": ["meze"],
  "saksuka": ["meze"],
  "patlican-salatasi": ["meze", "ocakbasi"],
  "acili-ezme": ["kebap", "ocakbasi", "meze"],
  "gavurdagi-salatasi": ["kebap", "ocakbasi"],
  "coban-salata": ["kebap", "ocakbasi", "ev", "balik"],
  "akdeniz-salatasi": ["salata", "vegan", "balik"],
  "tavuklu-sezar-salata": ["salata"],
  "ton-balikli-salata": ["salata"],
  "hellim-salata": ["salata"],
  "vegan-burger": ["vegan"],
  "izgara-sebze": ["vegan"],
  // çorba
  "mercimek-corbasi-vegan": ["corba", "ev"],
  "ezogelin-corbasi": ["corba", "ev"],
  "tavuk-corbasi": ["corba", "ev"],
  "domates-corbasi": ["corba", "ev"],
  "yayla-corbasi": ["corba", "ev"],
  "tarhana-corbasi": ["corba", "ev"],
  "kelle-paca": ["paca"],
  // hamur işi
  "kiymali-pide": ["pide"],
  "sucuklu-pide": ["pide"],
  "kavurmali-pide": ["pide"],
  "lahmacun": ["lahmacun", "kebap"],
  "lahmacun-corba-eco": ["lahmacun"],
  "su-boregi": ["borek"],
  "simit": ["firin"],
  "pogaca": ["firin"],
  "manti": ["manti"],
  "pizza": ["italyan"],
  "soslu-makarna": ["italyan"],
  "sebzeli-makarna": ["italyan"],
  // kahvaltı, hızlı yemek
  "serpme-kahvalti": ["kahvalti"],
  "menemen": ["kahvalti"],
  "sahanda-yumurta": ["kahvalti"],
  "lor-omlet": ["kahvalti"],
  "sebzeli-omlet": ["kahvalti"],
  "yumurtali-ekmek": ["kahvalti"],
  "salcali-tost": ["tost"],
  "ayvalik-tostu": ["tost"],
  "sosisli-sandvic-eco": ["tost"],
  "hamburger": ["burger"],
  "patates-kizartmasi": ["burger"],
  // tatlı
  "baklava": ["baklava"],
  "sobiyet": ["baklava"],
  "fistikli-sarma": ["baklava"],
  "kunefe": ["kunefe"],
  "firinda-sutlac": ["sutlu"],
  "kazandibi": ["sutlu"],
  "tavuk-gogsu-tatlisi": ["sutlu"],
  "asure": ["sutlu"],
  "profiterol": ["pastane"],
  "tiramisu": ["pastane"],
  "san-sebastian": ["pastane"],
  "islak-kek": ["pastane"],
  "magnolia": ["pastane"],
  "trilece": ["pastane", "sutlu"],
  "maras-dondurmasi": ["dondurma"],
  "turk-lokumu": ["lokum"],
  "tahin-helvasi": ["helva"]
};
