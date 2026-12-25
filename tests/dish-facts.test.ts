// Trust week (25 Dec 2026): vegan texts, calories and dish ratings are checked by hand.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type ViteDevServer } from "vite";

let server: ViteDevServer;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let food: any, insights: any, facts: any;

before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  food = await server.ssrLoadModule("/src/data/allFood.ts");
  insights = await server.ssrLoadModule("/src/data/insights.ts");
  facts = await server.ssrLoadModule("/src/data/dishFacts.ts");
});
after(async () => server.close());

test("every dish in the Vegan mode is vegan and has a hand-checked status", () => {
  const vegan = food.allFoodItems.filter((x: { modes: string[] }) => x.modes.includes("vegan"));
  assert.equal(vegan.length, 50);
  for (const item of vegan) {
    assert.ok(item.isVegan, item.nameTr);
    assert.ok(facts.VEGAN_FACTS[food.dishKeyOf(item)], `no vegan check for ${item.nameTr}`);
  }
  for (const key of Object.keys(facts.VEGAN_FACTS)) {
    assert.ok(vegan.some((x: unknown) => food.dishKeyOf(x) === key), `${key} is not in the Vegan mode`);
  }
});

test("a non-vegan dish never claims to be vegan", () => {
  for (const item of food.allFoodItems.filter((x: { isVegan: boolean }) => !x.isVegan)) {
    for (const lang of ["tr", "en"]) {
      const text: string = insights.getPersonaInsight(item, "vegan", lang);
      assert.equal(text, facts.NOT_VEGAN_TEXT[lang], item.nameTr);
    }
  }
});

test("'ask' dishes tell the user to ask the restaurant", () => {
  for (const [key, fact] of Object.entries(facts.VEGAN_FACTS) as [string, { status: string; tr: string; en: string }][]) {
    if (fact.status === "ask") {
      assert.match(fact.tr, /[Rr]estoran|iste/, key);
      assert.match(fact.en, /[Aa]sk/, key);
    }
  }
});

test("calories fit protein, carbs and fat within 15%", () => {
  for (const x of food.allFoodItems) {
    const calc = x.protein * 4 + x.carbs * 4 + x.fat * 9;
    assert.ok(Math.abs(x.calories - calc) / x.calories <= 0.15, `${x.nameTr}: ${x.calories} vs ${calc}`);
  }
});

test("Bolonez has the nutrition of a meat sauce, not plain tomato pasta", () => {
  const b = food.allFoodItems.find((x: { nameTr: string }) => x.nameTr === "Bolonez Soslu Makarna");
  assert.ok(b.protein >= 20 && b.calories >= 500, `${b.calories} kcal, ${b.protein} g protein`);
  assert.doesNotMatch(insights.getPersonaInsight(b, "vegan", "tr"), /%100 vegan/);
});
