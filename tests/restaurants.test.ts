// Checks the restaurant suggestions for every dish in every city of the app.
// Run with: npm test   (loads the app modules through Vite, no extra packages)
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import type { ViteDevServer } from "vite";

const CITIES = ["İstanbul", "Ankara", "İzmir", "Mersin", "Gaziantep", "Eskişehir", "Adana", "Diyarbakır", "Kahramanmaraş", "Bursa", "Antalya", "Konya", "Şanlıurfa", "Kocaeli", "Hatay", "Manisa", "Kayseri", "Samsun", "Trabzon"];

let server: ViteDevServer;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let food: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let match: any;

before(async () => {
  server = await createServer({ configFile: "./vite.config.ts", server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
  food = await server.ssrLoadModule("/src/data/allFood.ts");
  match = await server.ssrLoadModule("/src/data/restaurantMatch.ts");
});

after(async () => {
  await server.close();
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const queryOf = (item: any) => ({
  key: food.dishKeyOf(item),
  names: food.restaurantLookupNames(item),
  nameEn: item.nameEn,
  dishType: item.dishType,
  category: item.category,
  isVegan: item.isVegan
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const findDish = (key: string) => food.allFoodItems.find((i: any) => food.dishKeyOf(i) === key);

test("a dish gets at most 5 different real places, each with an address", () => {
  for (const city of CITIES) {
    for (const item of food.allFoodItems) {
      const list = match.generateTopRestaurants(queryOf(item), city, "tr");
      const names = new Set(list.map((r: { name: string }) => r.name));
      assert.ok(list.length <= 5 && names.size === list.length, `${city} / ${item.nameTr}: ${list.length}`);
      for (const r of list) {
        assert.ok(r.address && r.address.length > 3, `${city} / ${r.name} has no address`);
        assert.ok(["dish", "kind"].includes(r.match));
      }
    }
  }
});

test("places that do not fit a dish are never suggested (21 Dec 2026 clean-up)", () => {
  const names = (key: string, city: string): string[] =>
    match.suggestPlaces(queryOf(findDish(key)), city, 100).map((s: { place: { name: string } }) => s.place.name);
  const wrong: [string, string, RegExp][] = [
    ["kelle-paca", "İstanbul", /Bi Nevi Deli|Vegan/],
    ["beyran", "İstanbul", /Bi Nevi Deli|Vegan/],
    ["cig-kofte-vegan", "İstanbul", /Balık/],
    ["kumpir", "İstanbul", /Balık/],
    ["tantuni", "İstanbul", /Balık|Döner/],
    ["karniyarik", "İstanbul", /Döner|Balık/],
    ["perde-pilavi", "İstanbul", /Döner|Pide/],
    ["kelle-paca", "Konya", /Somatı/],
    ["simit", "Gaziantep", /Kebap/],
    ["baklava", "Mersin", /Kiremithane/],
    ["karniyarik", "Trabzon", /Pilav/],
    ["su-boregi", "İstanbul", /Çi Börek/],
    ["kiymali-pide", "Ankara", /Kır Pidesi/],
    ["adana-kebap", "İstanbul", /Cağ/]
  ];
  for (const [key, city, re] of wrong) assert.ok(!names(key, city).some((n) => re.test(n)), `${key} in ${city}: ${names(key, city)}`);
});

test("popular dishes that had no place now have one from a published guide (20 Dec 2026)", () => {
  const cases: [string, string][] = [
    ["kunefe", "İstanbul"], ["katmer", "İstanbul"], ["tantuni", "İstanbul"], ["su-boregi", "İstanbul"], ["cig-borek", "İstanbul"],
    ["kelle-paca", "İstanbul"], ["islak-hamburger", "İstanbul"], ["cag-kebabi", "İstanbul"], ["waffle", "Ankara"], ["kelle-paca", "Ankara"],
    ["kunefe", "İzmir"], ["et-doner", "İzmir"], ["kumpir", "İzmir"], ["izgara-levrek", "Antalya"], ["izgara-kofte", "Antalya"]
  ];
  for (const [key, city] of cases) assert.equal(match.suggestPlaces(queryOf(findDish(key)), city)[0]?.match, "dish", `${key} in ${city}`);
});

test("vegan places only get vegan dishes", () => {
  for (const item of food.allFoodItems) {
    if (item.isVegan) continue;
    const list = match.suggestPlaces(queryOf(item), "İstanbul", 100).map((s: { place: { name: string } }) => s.place.name);
    assert.ok(!list.some((n: string) => /Bi Nevi Deli|Vegan/.test(n)), `${item.nameTr}: ${list}`);
  }
});

test("well-covered dishes still have suggestions in the big cities", () => {
  for (const key of ["adana-kebap", "lahmacun", "izgara-levrek", "menemen", "karniyarik", "mercimek-corbasi-vegan", "pizza", "manti"]) {
    for (const city of ["İstanbul", "Ankara", "İzmir"]) {
      assert.ok(match.suggestPlaces(queryOf(findDish(key)), city).length > 0, `${key} in ${city}`);
    }
  }
});

test("places known for the dish come before the others", () => {
  for (const city of CITIES) {
    for (const item of food.allFoodItems) {
      const levels = match.suggestPlaces(queryOf(item), city).map((s: { match: string }) => s.match);
      const rank = { dish: 0, kind: 1 } as Record<string, number>;
      for (let i = 1; i < levels.length; i++) assert.ok(rank[levels[i - 1]] <= rank[levels[i]], `${city} / ${item.nameTr}: ${levels}`);
    }
  }
});

test("renamed dishes still find their curated places (Gaziantep katmer)", () => {
  const katmer = findDish("katmer");
  assert.ok(katmer, "katmer is on the menu");
  const list = match.generateTopRestaurants(queryOf(katmer), "Gaziantep", "tr");
  assert.equal(list[0].match, "dish");
  assert.ok(list.some((r: { name: string }) => /katmer/i.test(r.name)), list.map((r: { name: string }) => r.name).join(", "));
});

test("well-known local matches", () => {
  const cases: [string, string, RegExp][] = [
    ["kaburga-dolmasi", "Diyarbakır", /Selim Amca|Beroş|Kemikli|Hancı/],
    ["maras-dondurmasi", "Kahramanmaraş", /Yaşar|Gaymak/],
    ["balik-ekmek", "İstanbul", /Balık|Aterina|Sabahattin/],
    ["tantuni", "Mersin", /Tantuni/],
    ["kokorec", "Eskişehir", /Kokoreç/],
    ["boyoz", "İzmir", /Dostlar Fırını|Gevrek/]
  ];
  for (const [key, city, re] of cases) {
    const item = findDish(key);
    assert.ok(item, `${key} is on the menu`);
    const list = match.generateTopRestaurants(queryOf(item), city, "tr");
    assert.equal(list[0].match, "dish", `${key} in ${city}: ${list[0].name}`);
    assert.match(list[0].name, re, `${key} in ${city}: ${list.map((r: { name: string }) => r.name).join(", ")}`);
  }
});

test("a fish dish never gets a sweet shop, a dessert never gets a kebab house as a fitting place", () => {
  const levrek = findDish("izgara-levrek");
  const baklava = findDish("baklava");
  for (const city of CITIES) {
    for (const s of match.suggestPlaces(queryOf(levrek), city)) {
      assert.ok(s.place.kinds.has("balik") || s.place.kinds.has("meze"), `${city} levrek: ${s.place.name}`);
    }
    for (const s of match.suggestPlaces(queryOf(baklava), city)) {
      assert.ok(s.place.kinds.has("tatli") || s.place.kinds.has("kahvalti"), `${city} baklava: ${s.place.name}`);
    }
  }
});

test("a province without restaurant data uses the nearest city that has it", async () => {
  const prov = await server.ssrLoadModule("/src/data/provinces.ts");
  assert.equal(prov.restaurantCityFor("Gaziantep"), "Gaziantep");
  assert.equal(prov.restaurantCityFor("Kilis"), "Gaziantep");
  assert.equal(prov.restaurantCityFor("Batman"), "Diyarbakır");
  assert.equal(prov.restaurantCityFor("Osmaniye"), "Hatay");
  assert.equal(prov.restaurantCityFor("Kocaeli"), "Kocaeli");
  assert.equal(prov.restaurantCityFor("Sakarya"), "Kocaeli");
  assert.equal(prov.restaurantCityFor("Manisa"), "Manisa");
  assert.equal(prov.restaurantCityFor("Rize"), "Trabzon");
  assert.equal(prov.restaurantCityFor("Kırıkkale"), "Ankara");
});
