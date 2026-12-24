// ==========================================
// KEŞFET DESTESİ — personal order of the swipe deck
//
// Pure functions only (no React, no localStorage), tested in tests/personal-deck.test.ts.
// Everything is computed on the phone; nothing is sent to a server.
//
// Each dish gets a score:
//   popularity  the mode's own order (most popular first), so a new user starts with
//               the best-known dishes
//   taste       how much the user liked (right swipe) or skipped (left swipe) dishes of
//               the same type (et, tavuk, balık, ...)
//   freshness   a dish seen in the last few days moves back, so every opening starts
//               with different cards
//   chance      a small random part, so the order is never exactly the same
// Then every 5th card is a type the user has not liked yet ("keşif"), so the deck does
// not get stuck on one kind of food.
// The order is fixed for one opening of the app (same seed and time), so cards do not
// jump around while the user swipes.
// ==========================================
import type { DishType } from "./dishTypes";

export interface DeckItem {
  id: string;
  dishType?: DishType;
}

export interface TypeTaste {
  like: number;
  skip: number;
}

export interface DeckMemory {
  types: Partial<Record<DishType, TypeTaste>>;
  seen: Record<string, number>; // dish id -> last time it was swiped (ms)
}

export const emptyDeckMemory = (): DeckMemory => ({ types: {}, seen: {} });

const DAY = 24 * 60 * 60 * 1000;
// A dish swiped within this time is pushed back (less the older the swipe).
export const FRESH_DAYS = 3;
// Swipes older than this are forgotten (keeps the stored data small).
export const FORGET_DAYS = 30;
// Every EXPLORE_EVERY-th card is a type the user has not liked yet.
export const EXPLORE_EVERY = 5;
// Old taste counts weigh less: each new swipe multiplies the old ones by this.
const TASTE_DECAY = 0.98;

const W_POPULAR = 0.5;
const W_TASTE = 0.9;
const W_FRESH = 0.7;
const W_CHANCE = 0.35;

// Small seeded random generator (mulberry32): same seed, same numbers.
export const seededRandom = (seed: number): (() => number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

// Remember one swipe: the dish was seen now, and its type was liked or skipped.
export const recordSwipe = (memory: DeckMemory, item: DeckItem, direction: "left" | "right", now: number): DeckMemory => {
  const types: DeckMemory["types"] = {};
  for (const [type, taste] of Object.entries(memory.types) as [DishType, TypeTaste][]) {
    types[type] = { like: taste.like * TASTE_DECAY, skip: taste.skip * TASTE_DECAY };
  }
  if (item.dishType) {
    const t = types[item.dishType] ?? { like: 0, skip: 0 };
    types[item.dishType] = direction === "right" ? { ...t, like: t.like + 1 } : { ...t, skip: t.skip + 1 };
  }
  const seen: Record<string, number> = {};
  for (const [id, at] of Object.entries(memory.seen)) if (now - at < FORGET_DAYS * DAY) seen[id] = at;
  seen[item.id] = now;
  return { types, seen };
};

// -0.5 (always skipped) .. ~1 (always liked); 0 when the type was never swiped.
export const tasteOf = (memory: DeckMemory, type: DishType | undefined): number => {
  const t = type ? memory.types[type] : undefined;
  if (!t) return 0;
  return (t.like - 0.5 * t.skip) / (t.like + t.skip + 2);
};

// 0 for a dish not seen lately, down to -1 for one swiped just now.
export const freshnessOf = (memory: DeckMemory, id: string, now: number): number => {
  const at = memory.seen[id];
  if (at === undefined) return 0;
  const age = now - at;
  return age >= FRESH_DAYS * DAY ? 0 : -(1 - age / (FRESH_DAYS * DAY));
};

const likedType = (memory: DeckMemory, type: DishType | undefined): boolean =>
  !!type && (memory.types[type]?.like ?? 0) >= 0.5;

/**
 * The deck in personal order.
 * @param ranked  dishes of the mode, most popular first
 * @param memory  the user's past swipes
 * @param random  random numbers in [0, 1) (use seededRandom for a stable order)
 * @param now     current time in ms
 */
export const personalDeck = <T extends DeckItem>(ranked: T[], memory: DeckMemory, random: () => number, now: number): T[] => {
  const n = ranked.length;
  if (n === 0) return [];
  const scored = ranked.map((item, index) => ({
    item,
    score:
      W_POPULAR * (1 - index / n) +
      W_TASTE * tasteOf(memory, item.dishType) +
      W_FRESH * freshnessOf(memory, item.id, now) +
      W_CHANCE * random()
  }));
  scored.sort((a, b) => b.score - a.score);
  const order = scored.map((s) => s.item);

  // Without any likes there is nothing to explore away from.
  const hasLikes = Object.values(memory.types).some((t) => (t?.like ?? 0) >= 0.5);
  if (!hasLikes) return order;

  const result: T[] = [];
  const rest = [...order];
  while (rest.length > 0) {
    if ((result.length + 1) % EXPLORE_EVERY === 0) {
      const i = rest.findIndex((x) => !likedType(memory, x.dishType));
      if (i >= 0) {
        result.push(rest.splice(i, 1)[0]);
        continue;
      }
    }
    result.push(rest.shift() as T);
  }
  return result;
};
