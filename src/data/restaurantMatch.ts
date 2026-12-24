// ==========================================
// RESTAURANT SUGGESTIONS for a chosen dish in a city (at most 5 per dish).
//
// Only places whose menu was seen to have this very dish (checked December 2026):
//  - the restaurant's own Migros Yemek branch menu, matched by the dish's exact name
//    (spelling and portion size may differ; "Bulgur Pilavı" does not count for
//    "Domatesli Bulgur Pilavı"),
//  - or a published guide / review naming the dish at that place.
// The data is in verifiedDishPlaces.json: per city a place list and, per dish key, the
// places that serve it. A dish with no such place in a city is not shown in that city at
// all (hasVerifiedPlaces). Nothing is filled up with "similar" places.
// Tested by tests/restaurants.test.ts.
// ==========================================
import type { DishType } from "./dishTypes";
import { getVerifiedRestaurant } from "./verifiedRestaurants";
import { hasTrustedRating } from "./ranking";
import { isPlaceClosed } from "./checkedDishes";
import { restaurantCityFor, distanceKm } from "./provinces";
import placeCoords from "./placeCoords.json";
import verifiedDishPlaces from "./verifiedDishPlaces.json";

export const SUGGESTION_COUNT = 5;
export const DISH_PLACES_CHECKED_AT = "Aralık 2026";

// How well a suggested place fits the dish. Every suggestion is now "dish": the dish was
// seen on the place's menu. ("kind" is kept for older saved data and the UI.)
export type MatchLevel = "dish" | "kind";

export interface MockRestaurant {
  id: string;
  name: string;
  rating: number | null; // Google rating checked by hand; null = not checked
  reviewCount: number | null;
  area: string;
  comment: string;
  isFoodAvailable: boolean;
  match: MatchLevel;
  address?: string;
  mapsUri?: string;
  // Gündelik: straight-line distance from the user, when both positions are known.
  distanceKm?: number;
}

export interface DishQuery {
  key: string;          // menu key (photo file name)
  names: string[];      // shown name first, then older names (restaurantLookupNames)
  nameEn: string;
  dishType?: DishType;
  category: string;
  isVegan?: boolean;
}

export interface Place {
  name: string;
  district: string;
  address: string; // neighbourhood or street, as the source gives it
  rating?: number;
  reviews?: number;
}

export interface Suggestion {
  place: Place;
  match: MatchLevel;
}

interface VerifiedCity {
  p: [string, string, string][]; // name, district, address
  d: Record<string, number[]>;   // dish key -> indexes into p, best first
}
const VERIFIED = verifiedDishPlaces as unknown as Record<string, VerifiedCity>;

// The places in `city` (one of the restaurant cities) whose menu has the dish.
const placesFor = (key: string, city: string): Place[] => {
  const data = VERIFIED[city];
  if (!data) return [];
  return (data.d[key] ?? [])
    .map((i) => data.p[i])
    .filter(([name]) => !isPlaceClosed(city, name))
    .map(([name, district, address]) => {
      const v = getVerifiedRestaurant(city, name);
      return { name, district, address, rating: v?.rating, reviews: v?.reviews };
    });
};

// True when the user's city (or the nearest city with data) has a place for the dish.
export const hasVerifiedPlaces = (key: string, userCity: string): boolean =>
  placesFor(key, restaurantCityFor(userCity)).length > 0;

// The places to suggest for a dish in a city (no UI text): at most `count`, best first.
export const suggestPlaces = (q: DishQuery, city: string, count: number = SUGGESTION_COUNT): Suggestion[] =>
  placesFor(q.key, city).slice(0, count).map((place) => ({ place, match: "dish" as const }));

// ---------- Near the user (Gündelik mode) ----------

// Map positions of the places, from OpenStreetMap (tools/geocode-places.mts).
const COORDS = placeCoords as unknown as Record<string, [number, number, string]>;
export const placePosition = (city: string, name: string): { lat: number; lon: number } | null => {
  const c = COORDS[`${city}|${name}`];
  return c ? { lat: c[0], lon: c[1] } : null;
};

// Search circles around the user, smallest first. The first circle with enough places that
// serve the dish is used, so suggestions stay as close as possible.
export const NEAR_RADII_KM = [1, 2, 3, 5, 8, 12, 20];

export interface NearSuggestion extends Suggestion {
  distanceKm: number;
}

// Places that serve the dish, closest first, inside the smallest circle that has `count`
// of them. Empty when no such place has a known position near the user (then the normal
// city-wide list is used).
export const suggestNearby = (
  q: DishQuery,
  city: string,
  pos: { lat: number; lon: number },
  count: number = SUGGESTION_COUNT
): NearSuggestion[] => {
  const candidates = placesFor(q.key, city)
    .map((place) => {
      const p = placePosition(city, place.name);
      const near: NearSuggestion | null = p ? { place, match: "dish", distanceKm: distanceKm(pos.lat, pos.lon, p.lat, p.lon) } : null;
      return near;
    })
    .filter((s): s is NearSuggestion => s !== null)
    .sort((a, b) => a.distanceKm - b.distanceKm);
  const radius = NEAR_RADII_KM.find((r) => candidates.filter((c) => c.distanceKm <= r).length >= count);
  const inside = candidates.filter((c) => c.distanceKm <= (radius ?? NEAR_RADII_KM[NEAR_RADII_KM.length - 1]));
  return inside.slice(0, count);
};

export const generateTopRestaurants = (
  q: DishQuery,
  userCity: string,
  _language: "tr" | "en",
  near: { lat: number; lon: number } | null = null
): MockRestaurant[] => {
  const city = restaurantCityFor(userCity);
  const nearby = near ? suggestNearby(q, city, near) : [];
  const list: (Suggestion & { distanceKm?: number })[] = nearby.length > 0 ? nearby : suggestPlaces(q, city);
  return list.map(({ place, match, distanceKm: km }, index) => {
    const trusted = hasTrustedRating(place.rating, place.reviews);
    return {
      id: `${index + 1}`,
      name: place.name,
      rating: trusted ? (place.rating as number) : null,
      reviewCount: trusted ? (place.reviews as number) : null,
      area: place.district,
      address: place.address,
      mapsUri: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address || place.district} ${city}`)}`,
      comment: "",
      isFoodAvailable: true,
      match,
      ...(km !== undefined ? { distanceKm: Math.round(km * 10) / 10 } : {})
    };
  });
};
