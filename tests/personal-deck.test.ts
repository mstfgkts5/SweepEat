// Unit tests for the personal swipe deck order (src/data/personalDeck.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  personalDeck, recordSwipe, emptyDeckMemory, seededRandom, tasteOf, freshnessOf, EXPLORE_EVERY, FORGET_DAYS
} from "../src/data/personalDeck.ts";
import type { DeckItem, DeckMemory } from "../src/data/personalDeck.ts";
import type { DishType } from "../src/data/dishTypes.ts";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 22, 12);

const make = (type: DishType, n: number): DeckItem[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${type}-${i + 1}`, dishType: type }));
// Popularity order with types interleaved.
const DECK: DeckItem[] = [...make("et", 8), ...make("tavuk", 8), ...make("balik", 8), ...make("sebze", 8)]
  .sort((a, b) => Number(a.id.split("-")[1]) - Number(b.id.split("-")[1]));

const ids = (items: DeckItem[]) => items.map((x) => x.id);
const swipeMany = (memory: DeckMemory, items: DeckItem[], direction: "left" | "right", at: number) =>
  items.reduce((m, item) => recordSwipe(m, item, direction, at), memory);

test("keeps every dish exactly once", () => {
  const result = personalDeck(DECK, emptyDeckMemory(), seededRandom(1), NOW);
  assert.equal(result.length, DECK.length);
  assert.deepEqual([...ids(result)].sort(), [...ids(DECK)].sort());
});

test("same seed gives the same order, another seed a different one", () => {
  const a = personalDeck(DECK, emptyDeckMemory(), seededRandom(7), NOW);
  const b = personalDeck(DECK, emptyDeckMemory(), seededRandom(7), NOW);
  const c = personalDeck(DECK, emptyDeckMemory(), seededRandom(8), NOW);
  assert.deepEqual(ids(a), ids(b));
  assert.notDeepEqual(ids(a), ids(c));
});

test("a new user still starts mostly with popular dishes", () => {
  const result = personalDeck(DECK, emptyDeckMemory(), seededRandom(3), NOW);
  const firstTen = result.slice(0, 10).map((x) => DECK.indexOf(x));
  const average = firstTen.reduce((s, i) => s + i, 0) / firstTen.length;
  assert.ok(average < DECK.length / 2, `average popularity index ${average}`);
});

test("liked types come forward, skipped types move back", () => {
  let memory = swipeMany(emptyDeckMemory(), make("balik", 4), "right", NOW - 10 * DAY);
  memory = swipeMany(memory, make("et", 4), "left", NOW - 10 * DAY);
  assert.ok(tasteOf(memory, "balik") > 0);
  assert.ok(tasteOf(memory, "et") < 0);
  const result = personalDeck(DECK, memory, seededRandom(5), NOW);
  const top = result.slice(0, 12);
  const count = (t: DishType) => top.filter((x) => x.dishType === t).length;
  assert.ok(count("balik") > count("et"), `balık ${count("balik")} vs et ${count("et")}`);
});

test("dishes seen just now move to the back, old swipes do not matter", () => {
  const justSeen = DECK.slice(0, 4);
  const memory = swipeMany(emptyDeckMemory(), justSeen, "left", NOW - 60 * 1000);
  // left swipes on mixed types: only freshness should push these back
  const result = personalDeck(DECK, memory, seededRandom(2), NOW);
  for (const item of justSeen) assert.ok(result.indexOf(item) >= 8, `${item.id} at ${result.indexOf(item)}`);
  assert.ok(freshnessOf(memory, DECK[0].id, NOW + 4 * DAY) === 0);
});

test("every 5th card is a type the user has not liked", () => {
  const memory = swipeMany(emptyDeckMemory(), [...make("et", 5), ...make("tavuk", 5)], "right", NOW - 10 * DAY);
  const result = personalDeck(DECK, memory, seededRandom(9), NOW);
  for (let i = EXPLORE_EVERY - 1; i < 20; i += EXPLORE_EVERY) {
    assert.ok(["balik", "sebze"].includes(result[i].dishType as string), `card ${i + 1} is ${result[i].dishType}`);
  }
});

test("old swipes are forgotten from the seen list", () => {
  const memory = recordSwipe(emptyDeckMemory(), DECK[0], "right", NOW - (FORGET_DAYS + 1) * DAY);
  const next = recordSwipe(memory, DECK[1], "left", NOW);
  assert.equal(next.seen[DECK[0].id], undefined);
  assert.equal(next.seen[DECK[1].id], NOW);
});
