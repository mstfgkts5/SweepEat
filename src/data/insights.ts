import type { MenuItem, Persona } from "./mockFood";
import { everydaySourceOf, dishKeyOf } from "./allFood";
import { stripPrices } from "./noPrice";
import { VEGAN_FACTS, NOT_VEGAN_TEXT } from "./dishFacts";

// The AI comment shown for a dish in the given mode.
export const getPersonaInsight = (item: MenuItem, persona: Persona, language: "tr" | "en"): string => {
  // No prices on screen: older texts were written around an amount (see noPrice.ts).
  if (persona === "everyday") return stripPrices(item.aiInsights[language][everydaySourceOf(item)]);
  // Vegan: only hand-checked texts (dishFacts.ts); the generated ones could be wrong.
  if (persona === "vegan") {
    const fact = VEGAN_FACTS[dishKeyOf(item)];
    if (fact) return fact[language];
    if (!item.isVegan) return NOT_VEGAN_TEXT[language];
  }
  return stripPrices(item.aiInsights[language][persona]);
};
