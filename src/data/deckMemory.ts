// The user's swipe memory for the personal deck (see personalDeck.ts).
// Kept only in this phone's localStorage; never sent anywhere.
import { emptyDeckMemory, recordSwipe, type DeckItem, type DeckMemory } from "./personalDeck";

const DECK_KEY = "kaydirak_deck_memory_v1";

export const loadDeckMemory = (): DeckMemory => {
  try {
    const raw = localStorage.getItem(DECK_KEY);
    if (!raw) return emptyDeckMemory();
    const parsed = JSON.parse(raw) as Partial<DeckMemory> | null;
    if (!parsed || typeof parsed !== "object") return emptyDeckMemory();
    return {
      types: parsed.types && typeof parsed.types === "object" ? parsed.types : {},
      seen: parsed.seen && typeof parsed.seen === "object" ? parsed.seen : {}
    };
  } catch {
    return emptyDeckMemory();
  }
};

// Record one swipe and save it.
export const rememberSwipe = (item: DeckItem, direction: "left" | "right", now: number = Date.now()) => {
  try {
    localStorage.setItem(DECK_KEY, JSON.stringify(recordSwipe(loadDeckMemory(), item, direction, now)));
  } catch {
    // storage unavailable (private mode): the deck simply stays less personal
  }
};
