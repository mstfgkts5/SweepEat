import type { MenuItem, Persona } from "./mockFood";
import { everydaySourceOf } from "./allFood";
import { stripPrices } from "./noPrice";

// The AI comment shown for a dish in the given mode.
export const getPersonaInsight = (item: MenuItem, persona: Persona, language: "tr" | "en"): string => {
  // No prices on screen: older texts were written around an amount (see noPrice.ts).
  if (persona === "everyday") return stripPrices(item.aiInsights[language][everydaySourceOf(item)]);
  return stripPrices(item.aiInsights[language][persona]);
};
