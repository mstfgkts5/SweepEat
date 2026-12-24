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

test("a dish gets at most 5 different places, each seen with this dish on its menu", () => {
  for (const city of CITIES) {
    for (const item of food.allFoodItems) {
      const list = match.generateTopRestaurants(queryOf(item), city, "tr");
      const names = new Set(list.map((r: { name: string }) => r.name));
      assert.ok(list.length <= 5 && names.size === list.length, `${city} / ${item.nameTr}: ${list.length}`);
      for (const r of list) {
        assert.ok((r.address ?? "").length + r.area.length > 0, `${city} / ${r.name} has no place`);
        assert.equal(r.match, "dish", `${city} / ${item.nameTr}: no "similar kind" suggestions`);
      }
    }
  }
});

test("a dish without a checked place is hidden in that city, and only then", () => {
  let hidden = 0;
  for (const city of CITIES) {
    for (const item of food.allFoodItems) {
      const key = food.dishKeyOf(item);
      const has = match.suggestPlaces(queryOf(item), city).length > 0;
      assert.equal(match.hasVerifiedPlaces(key, city), has, `${key} in ${city}`);
      if (!has) hidden++;
    }
  }
  assert.ok(hidden > 0 && hidden < CITIES.length * food.allFoodItems.length / 2, `${hidden} hidden`);
  // A province without its own data uses the nearest covered city (Kilis -> Gaziantep).
  assert.equal(match.hasVerifiedPlaces("katmer", "Kilis"), match.hasVerifiedPlaces("katmer", "Gaziantep"));
});

test("every city still has enough dishes in every mode", () => {
  for (const city of CITIES) {
    for (const mode of ["everyday", "fit", "vegan", "tourist"]) {
      const n = food.allFoodItems.filter((i: { modes: string[] }) => i.modes.includes(mode) && match.hasVerifiedPlaces(food.dishKeyOf(i), city)).length;
      assert.ok(n >= 15, `${city} / ${mode}: ${n}`);
    }
  }
});

test("near-matches do not count: the dish name must be the same", () => {
  const names = (key: string, city: string): string[] =>
    match.suggestPlaces(queryOf(findDish(key)), city, 100).map((s: { place: { name: string } }) => s.place.name);
  // Vegan places never get meat dishes, fish places never get desserts.
  for (const item of food.allFoodItems) {
    if (item.isVegan) continue;
    assert.ok(!names(food.dishKeyOf(item), "İstanbul").some((n: string) => /Bi Nevi Deli/.test(n)), item.nameTr);
  }
  assert.ok(!names("adana-kebap", "İstanbul").some((n) => /Cağ/.test(n)));
  assert.ok(!names("baklava", "İstanbul").some((n) => /Balık/.test(n)));
});

test("well-covered dishes still have suggestions in the big cities", () => {
  for (const key of ["adana-kebap", "lahmacun", "menemen", "karniyarik", "mercimek-corbasi-vegan", "pizza", "manti", "baklava"]) {
    for (const city of ["İstanbul", "Ankara", "İzmir"]) {
      assert.ok(match.suggestPlaces(queryOf(findDish(key)), city).length > 0, `${key} in ${city}`);
    }
  }
});

test("well-known local matches", () => {
  const cases: [string, string, RegExp][] = [
    ["kaburga-dolmasi", "Diyarbakır", /Beroş|Kemikli|Hancı|Selim Amca/],
    ["maras-dondurmasi", "Kahramanmaraş", /Gaymak|Yaşar|Alaybeyoğlu/],
    ["balik-ekmek", "İstanbul", /Balık/],
    ["tantuni", "Mersin", /Tantuni/],
    ["kokorec", "Eskişehir", /Kokoreç/],
    ["katmer", "Gaziantep", /Katmer/],
    ["boyoz", "İzmir", /Acarlar|Dostlar|Gevrek/]
  ];
  for (const [key, city, re] of cases) {
    const list = match.generateTopRestaurants(queryOf(findDish(key)), city, "tr");
    assert.ok(list.some((r: { name: string }) => re.test(r.name)), `${key} in ${city}: ${list.map((r: { name: string }) => r.name).join(", ")}`);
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
