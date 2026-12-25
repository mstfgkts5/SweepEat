// ==========================================
// DISH FACTS: hand-checked corrections on top of the generated dish data
// (mockFood.ts / moreFood.ts / popularFood.ts). Checked 25 December 2026.
//
// 1) Vegan status of every dish in the Vegan mode.
//    "vegan": the usual Turkish recipe has no animal product.
//    "ask":   commonly made with butter, yogurt, cheese, mayonnaise, meat stock, etc.
//             depending on the place, so the app says "Restorana sor" and why.
//    A dish that is not vegan (isVegan false) gets a fixed "not vegan" text instead of
//    its generated vegan comment (one of them used to say "%100 vegan" for Bolonez).
// 2) Nutrition fixes where the generated values did not fit the dish.
//    Rule used: kcal ≈ P×4 + C×4 + F×9 within 15%; plausibility vs. a normal
//    restaurant portion.
// ==========================================

export type VeganStatus = "vegan" | "ask";

interface VeganFact {
  status: VeganStatus;
  tr: string;
  en: string;
}

const V = (tr: string, en: string): VeganFact => ({ status: "vegan", tr, en });
const ASK = (tr: string, en: string): VeganFact => ({ status: "ask", tr, en });

export const VEGAN_FACTS: Record<string, VeganFact> = {
  // Plant-based in the usual recipe
  "izgara-sebze": V("Izgarada zeytinyağıyla pişen sebzeler; hayvansal ürün yok.", "Vegetables grilled with olive oil; no animal products."),
  "acili-ezme": V("Domates, biber, soğan, nar ekşisi ve zeytinyağı; hayvansal ürün yok.", "Tomato, pepper, onion, pomegranate molasses and olive oil; no animal products."),
  "enginar": V("Zeytinyağlı enginar; geleneksel tarifte hayvansal ürün yok.", "Artichoke cooked in olive oil; the traditional recipe has no animal products."),
  "taze-fasulye": V("Fasulye, domates, soğan ve zeytinyağı; hayvansal ürün yok.", "Green beans, tomato, onion and olive oil; no animal products."),
  "kisir": V("Bulgur, salça, yeşillik ve nar ekşisi; hayvansal ürün yok.", "Bulgur, pepper paste, greens and pomegranate molasses; no animal products."),
  "barbunya-pilaki": V("Barbunya, sebze ve zeytinyağı; hayvansal ürün yok.", "Borlotti beans, vegetables and olive oil; no animal products."),
  "humus": V("Nohut, tahin, limon, sarımsak ve zeytinyağı; hayvansal ürün yok.", "Chickpeas, tahini, lemon, garlic and olive oil; no animal products."),
  "muhammara-acuka": V("Biber salçası, ceviz, galeta ve zeytinyağı; hayvansal ürün yok. Ceviz içerir.", "Pepper paste, walnuts, breadcrumbs and olive oil; no animal products. Contains walnuts."),
  "biber-dolmasi": V("Zeytinyağlı, pirinç içli dolma; hayvansal ürün yok.", "Olive-oil dolma with a rice filling; no animal products."),
  "lahana-sarmasi": V("Zeytinyağlı, pirinç içli sarma; hayvansal ürün yok.", "Olive-oil cabbage rolls with rice; no animal products."),
  "coban-salata": V("Domates, salatalık, biber, soğan, zeytinyağı ve limon; hayvansal ürün yok.", "Tomato, cucumber, pepper, onion, olive oil and lemon; no animal products."),
  "fava": V("Kuru bakla, zeytinyağı ve dereotu; hayvansal ürün yok.", "Broad bean purée with olive oil and dill; no animal products."),
  "bezelye": V("Zeytinyağlı bezelye; hayvansal ürün yok.", "Peas cooked in olive oil; no animal products."),
  "gavurdagi-salatasi": V("Domates, ceviz, nar ekşisi ve zeytinyağı; hayvansal ürün yok. Ceviz içerir.", "Tomato, walnuts, pomegranate molasses and olive oil; no animal products. Contains walnuts."),
  "meyve-tabagi": V("Sadece mevsim meyveleri.", "Seasonal fruit only."),
  "tahin-helvasi": V("Tahin, şeker ve kök boya otu; hayvansal ürün yok. Susam içerir.", "Tahini, sugar and soapwort; no animal products. Contains sesame."),
  "cig-kofte-vegan": V("Türkiye'de satılan çiğ köfte etsizdir: bulgur, isot, salça ve baharat.", "Çiğ köfte sold in Türkiye is meat-free: bulgur, pepper flakes, paste and spices."),
  "imam-bayildi": V("Patlıcan, soğan, domates ve bol zeytinyağı; hayvansal ürün yok.", "Aubergine, onion, tomato and plenty of olive oil; no animal products."),
  "mercimek-koftesi": V("Kırmızı mercimek, bulgur, soğan ve yeşillik; hayvansal ürün yok.", "Red lentils, bulgur, onion and greens; no animal products."),
  "karnabahar": V("Baharat ve zeytinyağıyla fırınlanmış karnabahar; hayvansal ürün yok.", "Cauliflower roasted with spices and olive oil; no animal products."),
  "firinda-baharatli-patates-dilimleri": V("Zeytinyağı ve baharatla fırınlanmış patates; hayvansal ürün yok.", "Potatoes roasted with olive oil and spices; no animal products."),
  "asure": V("Buğday, kuru baklagil, kuru meyve ve kuruyemiş; geleneksel tarifte hayvansal ürün yok.", "Wheat, pulses, dried fruit and nuts; the traditional recipe has no animal products."),
  "simit": V("Un, su, maya, pekmez ve susam; hayvansal ürün yok. Susam içerir.", "Flour, water, yeast, molasses and sesame; no animal products. Contains sesame."),
  "boyoz": V("Un, su, ayçiçek yağı ve tahin; hayvansal ürün yok.", "Flour, water, sunflower oil and tahini; no animal products."),
  "lokma": V("Mayalı hamur, kızartma yağı ve şerbet; hayvansal ürün yok.", "Yeast dough, frying oil and syrup; no animal products."),

  // Recipe changes from place to place: ask the restaurant
  "patates-kizartmasi": ASK("Patates bitkiseldir ama aynı yağda tavuk ya da balık kızartılıyor olabilir. Restorana sor.", "Potatoes are plant-based, but the same oil may fry chicken or fish. Ask the restaurant."),
  "bulgur-pilavi": ASK("Bazı yerlerde tereyağıyla pişirilir. Restorana sor.", "Some places cook it with butter. Ask the restaurant."),
  "yesil-mercimekli-bulgur-pilavi": ASK("Bazı yerlerde tereyağıyla pişirilir. Restorana sor.", "Some places cook it with butter. Ask the restaurant."),
  "patatesli-gozleme": ASK("Hamura ya da üstüne tereyağı sürülebilir, içine peynir eklenebilir. Restorana sor.", "Butter may be brushed on, and cheese added to the filling. Ask the restaurant."),
  "babagannus": ASK("Bazı yerlerde yoğurtla yapılır. Restorana sor.", "Some places make it with yogurt. Ask the restaurant."),
  "patlican-salatasi": ASK("Yoğurtlu da yapılır. Yoğurtsuz olanı iste, restorana sor.", "It is also made with yogurt. Ask for it without yogurt."),
  "saksuka": ASK("Çoğu yerde yoğurtla servis edilir. Yoğurtsuz iste, restorana sor.", "Often served with yogurt. Ask for it without."),
  "vegan-burger": ASK("Köfte bitkisel ama ekmek ve sos (mayonez) yumurta ya da süt içerebilir. Restorana sor.", "The patty is plant-based but the bun and sauce (mayonnaise) may contain egg or milk. Ask the restaurant."),
  "sebze-corbasi": ASK("Tereyağı ya da tavuk suyuyla yapılabilir. Restorana sor.", "May be made with butter or chicken stock. Ask the restaurant."),
  "sebzeli-makarna": ASK("Tereyağı ya da parmesan eklenebilir. Restorana sor.", "Butter or parmesan may be added. Ask the restaurant."),
  "kuru-fasulye-pilav-eco": ASK("Lokantalarda kuru fasulye çoğunlukla etli ya da tereyağlı, pilav tereyağlı pişer. Restorana sor.", "In most restaurants the beans are cooked with meat or butter, and the rice with butter. Ask the restaurant."),
  "kuru-patlican-dolmasi": ASK("Zeytinyağlı olanı vegandır, Antep usulü kıymalıdır. Restorana sor.", "The olive-oil version is vegan; the Antep version has minced meat. Ask the restaurant."),
  "yaprak-sarmasi": ASK("Zeytinyağlı sarma vegandır ama yoğurtla servis edilebilir. Restorana sor.", "Olive-oil sarma is vegan but may come with yogurt. Ask the restaurant."),
  "mercimek-corbasi-vegan": ASK("Çoğu lokantada tereyağı, bazen tavuk suyu katılır. Restorana sor.", "Most places add butter, some use chicken stock. Ask the restaurant."),
  "ezogelin-corbasi": ASK("Çoğu yerde tereyağıyla yapılır. Restorana sor.", "Most places make it with butter. Ask the restaurant."),
  "domates-corbasi": ASK("Süt ve rendelenmiş kaşar eklenebilir. Restorana sor.", "Milk and grated cheese may be added. Ask the restaurant."),
  "falafel-durum": ASK("Falafel bitkisel ama sos yoğurtlu olabilir. Tahin sosla iste, restorana sor.", "Falafel is plant-based but the sauce may contain yogurt. Ask for tahini sauce."),
  "akdeniz-salatasi": ASK("Bazı yerlerde beyaz peynir eklenir. Peynirsiz iste, restorana sor.", "Some places add white cheese. Ask for it without."),
  "mantarli-sote": ASK("Tereyağıyla sotelenebilir. Restorana sor.", "May be sautéed in butter. Ask the restaurant."),
  "nohut-yemegi": ASK("Etsiz olsa da tereyağıyla pişirilebilir. Restorana sor.", "Even without meat it may be cooked with butter. Ask the restaurant."),
  "sebzeli-guvec": ASK("Üstüne kaşar eklenebilir. Restorana sor.", "Cheese may be melted on top. Ask the restaurant."),
  "patates-salatasi": ASK("Mayonezli (yumurtalı) yapılabilir. Zeytinyağlı olanı iste, restorana sor.", "May be made with mayonnaise (egg). Ask for the olive-oil version."),
  "misir": ASK("Tereyağı sürülebilir. Restorana sor.", "Butter may be brushed on. Ask the restaurant."),
  "kabak-tatlisi": ASK("Tatlı bitkiseldir ama kaymakla servis edilebilir. Tahinli ya da cevizli iste.", "The dessert is plant-based but may come with clotted cream. Ask for tahini or walnuts instead."),
  "turk-lokumu": ASK("Sade lokum bitkiseldir; kaymaklı ya da sütlü çeşitleri vegan değildir. Restorana sor.", "Plain lokum is plant-based; the cream or milk kinds are not vegan. Ask the shop.")
};

export const NOT_VEGAN_TEXT = {
  tr: "Bu yemek hayvansal ürün içerir, vegan değildir.",
  en: "This dish contains animal products; it is not vegan."
};

export const veganStatusOf = (key: string): VeganStatus | null => VEGAN_FACTS[key]?.status ?? null;

// Fields replaced on a dish after the generated data is loaded.
export interface DishFix {
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  matchTagTr?: string;
  matchTagEn?: string;
  insights?: Partial<Record<"fit" | "cheat_day" | "economic" | "gourmet" | "tourist", { tr: string; en: string }>>;
}

export const DISH_FIXES: Record<string, DishFix> = {
  // Was a plain tomato-sauce pasta (420 kcal, 10 g protein, 5 g fat) renamed to Bolonez.
  // A restaurant portion of spaghetti bolognese (~350 g, minced beef sauce):
  // ≈ 590 kcal, 28 g protein, 72 g carbs, 21 g fat (28×4 + 72×4 + 21×9 = 589).
  "soslu-makarna": {
    calories: 590, protein: 28, carbs: 72, fat: 21,
    matchTagTr: "KIYMALI DOMATES SOSU", matchTagEn: "MINCED BEEF TOMATO SAUCE",
    insights: {
      fit: { tr: "Kıymadan gelen proteini var ama karbonhidratı yüksek; antrenman günü için daha uygun.", en: "Has protein from the mince but is high in carbs; better on a training day." },
      cheat_day: { tr: "Kıymalı domates sosuyla doyurucu bir makarna; üstüne parmesan iyi gider.", en: "A filling pasta with minced-beef tomato sauce; parmesan on top works well." },
      economic: { tr: "Çoğu yerde uygun fiyatlı ve doyurucu bir tabak.", en: "Affordable and filling in most places." },
      gourmet: { tr: "Kıyma, domates, soğan, havuç ve kerevizle uzun pişen İtalyan usulü ragu sos.", en: "Italian-style ragù slow-cooked with mince, tomato, onion, carrot and celery." },
      tourist: { tr: "Türk mutfağına ait değil; İtalyan mutfağının klasiği.", en: "Not a Turkish dish; a classic of Italian cooking." }
    }
  },
  // 480 kcal did not fit 38 g protein + 22 g fat (≈ 358). A 200 g grilled salmon fillet:
  // ≈ 400 kcal, 40 g protein, 26 g fat.
  "izgara-somon": { calories: 400, protein: 40, carbs: 2, fat: 26 }
};
