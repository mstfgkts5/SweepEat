// Writes every dish × restaurant city → suggested places as JSON (for the hand-check Excel).
// Run: node tools/export-restaurant-table.mts <out.json>
import { createServer } from "vite";
import { writeFileSync } from "node:fs";

const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
try {
  const food = await server.ssrLoadModule("/src/data/allFood.ts");
  const match = await server.ssrLoadModule("/src/data/restaurantMatch.ts");
  const prov = await server.ssrLoadModule("/src/data/provinces.ts");
  const rows: unknown[] = [];
  for (const city of prov.RESTAURANT_CITIES as string[]) {
    for (const item of food.allFoodItems) {
      const q = { key: food.dishKeyOf(item), names: food.restaurantLookupNames(item), nameEn: item.nameEn, dishType: item.dishType, category: item.category };
      const list = match.suggestPlaces(q, city);
      list.forEach((s: any, i: number) =>
        rows.push({
          city, dish: item.nameTr, key: q.key, course: food.isDessert(item) ? "Tatlı" : "Ana yemek",
          modes: item.modes.join(", "), rank: i + 1, match: s.match, name: s.place.name,
          district: s.place.district, address: s.place.address,
          rating: s.place.rating ?? null, reviews: s.place.reviews ?? null
        })
      );
      if (list.length === 0) rows.push({ city, dish: item.nameTr, key: q.key, course: food.isDessert(item) ? "Tatlı" : "Ana yemek", modes: item.modes.join(", "), rank: 0, match: "none", name: "", district: "", address: "", rating: null, reviews: null });
    }
  }
  writeFileSync(process.argv[2], JSON.stringify(rows));
  console.log(rows.length, "rows");
} finally {
  await server.close();
}
