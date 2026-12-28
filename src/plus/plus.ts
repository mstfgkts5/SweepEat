// ==========================================
// Kaydırak Plus: turns the ad cards off and unlocks undo and Group Table.
//
// Play Console must have two products:
//   1. Subscription "kaydirak_plus" with three auto-renewing base plans:
//        "aylik"     every 1 month
//        "uc-aylik"  every 3 months (Play allows no "_" in base plan IDs)
//        "yillik"    every 12 months
//   2. One-time (in-app) product "kaydirak_plus_omur_boyu": lifetime, never expires.
// Prices are set in Play Console; the app shows whatever Play returns, in the user's
// currency, and works out the "save %" badges from those prices.
//
// App Store Connect (iPhone) has no base plans: each plan is its own product, all four
// "Kaydırak Plus" subscriptions in one subscription group so a user can only have one:
//   kaydirak_plus_aylik (1 month), kaydirak_plus_uc_aylik (3 months),
//   kaydirak_plus_yillik (1 year), plus the non-consumable "kaydirak_plus_omur_boyu".
// See IOS_PRODUCT_ID below.
//
// Purchases are checked on the device with Google Play / the App Store (no server of our own).
// The last known state is remembered so the app starts ad-free while offline.
// ==========================================
import { Capacitor } from "@capacitor/core";

export const PLUS_PRODUCT_ID = "kaydirak_plus";
export const PLUS_LIFETIME_ID = "kaydirak_plus_omur_boyu";

export const PLUS_PLANS = ["aylik", "uc_aylik", "yillik", "omur_boyu"] as const;
export type PlusPlanId = (typeof PLUS_PLANS)[number];
const SUB_PLANS: PlusPlanId[] = ["aylik", "uc_aylik", "yillik"];

// Base plan ID in Play Console for each subscription plan.
export const BASE_PLAN_ID: Record<Exclude<PlusPlanId, "omur_boyu">, string> = {
  aylik: "aylik",
  uc_aylik: "uc-aylik",
  yillik: "yillik"
};

// How many months one payment covers; null for lifetime.
export const PLAN_MONTHS: Record<PlusPlanId, number | null> = {
  aylik: 1,
  uc_aylik: 3,
  yillik: 12,
  omur_boyu: null
};

// App Store product ID for each plan (iPhone). Apple has no base plans: every plan is a
// product of its own, the three subscriptions share the "Kaydırak Plus" subscription group.
export const IOS_PRODUCT_ID: Record<PlusPlanId, string> = {
  aylik: "kaydirak_plus_aylik",
  uc_aylik: "kaydirak_plus_uc_aylik",
  yillik: "kaydirak_plus_yillik",
  omur_boyu: PLUS_LIFETIME_ID
};

const PLUS_KEY = "kaydirak_plus_v1";

const isIos = (): boolean => Capacitor.getPlatform() === "ios";

// iPhone sales are off until the App Store's Paid Apps agreement (bank and tax details) is
// active. Until then every Plus feature is free on iPhone: no ads, undo and Group Table open,
// and no Plus screen, trial, gift or invite offers. Set to true in the release that sends the
// four Plus products to App Store review, and put NSUserTrackingUsageDescription back in
// ios/App/App/Info.plist (ads come back for users who are not early iPhone users).
export const IOS_STORE_OPEN = false;

// Everyone who opens the iPhone app while it is free is marked as an early user on this
// phone, and keeps Plus for free for good once sales start (promised in the store text).
// Kept on the phone only: deleting the app drops it.
export const IOS_EARLY_KEY = "kaydirak_ios_early_v1";
const isEarlyIosUser = (): boolean => {
  try {
    if (!IOS_STORE_OPEN) localStorage.setItem(IOS_EARLY_KEY, "1");
    return localStorage.getItem(IOS_EARLY_KEY) === "1";
  } catch {
    return !IOS_STORE_OPEN;
  }
};
// isEarlyIosUser runs first on purpose: while sales are off it is what writes the mark.
export const plusFree = (): boolean => isIos() && isEarlyIosUser();
// The store code itself works on both phones (kept tested on iPhone while sales are off);
// plusSupported is what the screens use to offer Plus at all.
export const hasStore = (): boolean => Capacitor.getPlatform() === "android" || isIos();
export const plusSupported = (): boolean => hasStore() && !plusFree();

// The store's name for the texts on screen.
export const storeName = (): string => (isIos() ? "App Store" : "Google Play");

export interface PlusPlan {
  planId: PlusPlanId;
  price: string; // formatted by Play, e.g. "₺79,99"
  amount: number; // the same price as a number, e.g. 79.99
  currency: string; // e.g. "TRY"
  offerToken?: string;
}

// Minimal shape of a Play purchase, so the check can be unit tested without the plugin.
export interface PurchaseLike {
  productIdentifier: string;
  purchaseState?: string;
  isActive?: boolean;
  subscriptionState?: string;
  revocationDate?: string;
}

// Does this list of purchases contain an active Kaydırak Plus? Android reports
// purchaseState "1" (PURCHASED) for an owned product; iOS uses isActive.
// The lifetime product never expires.
export const hasActivePlus = (purchases: PurchaseLike[]): boolean =>
  purchases.some((p) => {
    const owned = p.purchaseState === "1" || p.isActive === true;
    if (p.productIdentifier === PLUS_LIFETIME_ID) return owned;
    return (
      p.productIdentifier === PLUS_PRODUCT_ID &&
      p.subscriptionState !== "expired" &&
      p.subscriptionState !== "revoked" &&
      owned
    );
  });

// iPhone: the App Store's current entitlements (Transaction.currentEntitlements), which only
// hold what this Apple ID owns now, a subscription in its grace period included. A lifetime
// purchase has no isActive on iOS, so ownership is simply being in the list; refunds are out.
export const hasActivePlusIos = (purchases: PurchaseLike[]): boolean => {
  const ids = Object.values(IOS_PRODUCT_ID);
  return purchases.some(
    (p) =>
      ids.includes(p.productIdentifier) &&
      !p.revocationDate &&
      p.subscriptionState !== "expired" &&
      p.subscriptionState !== "revoked"
  );
};

// "Save X%" against paying monthly for the same time. Null for monthly, lifetime,
// a missing monthly price, or a saving under 5%.
export const savingsPercent = (plan: PlusPlan, monthly: PlusPlan | undefined): number | null => {
  const months = PLAN_MONTHS[plan.planId];
  if (!monthly || months === null || months <= 1 || monthly.amount <= 0) return null;
  const pct = Math.round((1 - plan.amount / (monthly.amount * months)) * 100);
  return pct >= 5 ? pct : null;
};

// The price per month of a multi-month plan, formatted, e.g. "₺6,67". Null for monthly and lifetime.
export const perMonthPrice = (plan: PlusPlan, locale: string): string | null => {
  const months = PLAN_MONTHS[plan.planId];
  if (months === null || months <= 1) return null;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: plan.currency }).format(plan.amount / months);
  } catch {
    return null;
  }
};

export const loadSavedPlus = (): boolean => {
  try {
    return localStorage.getItem(PLUS_KEY) === "1";
  } catch {
    return false;
  }
};

const savePlus = (on: boolean) => {
  try {
    if (on) localStorage.setItem(PLUS_KEY, "1");
    else localStorage.removeItem(PLUS_KEY);
  } catch {
    // storage unavailable: the state is kept in memory only
  }
};

type PurchaseType = import("@capgo/native-purchases").PURCHASE_TYPE;
// Resolves to the module, never to NativePurchases itself: Capacitor turns every property of
// a plugin into a native call, "then" included, so a promise of the plugin never settles.
const plugin = () => import("@capgo/native-purchases");
const SUBS = "subs" as PurchaseType;
const INAPP = "inapp" as PurchaseType;

// Ask Google Play whether this account has Plus (a subscription or lifetime). Returns
// null when Play cannot be reached (offline), so the caller keeps the remembered state.
export const checkPlus = async (): Promise<boolean | null> => {
  if (!hasStore()) return false;
  try {
    const { NativePurchases: np } = await plugin();
    if (isIos()) {
      const { purchases } = await np.getPurchases({ onlyCurrentEntitlements: true });
      const on = hasActivePlusIos(purchases);
      savePlus(on);
      return on;
    }
    // One after the other: the plugin keeps a single Play connection, and a second call
    // started before the first one answers closes the first one's connection.
    const subs = await np.getPurchases({ productType: SUBS });
    const once = await np.getPurchases({ productType: INAPP });
    const on = hasActivePlus([...subs.purchases, ...once.purchases]);
    savePlus(on);
    return on;
  } catch (err) {
    console.warn("Plus durumu alınamadı", err);
    return null;
  }
};

// All plans Play offers, in PLUS_PLANS order. A plan missing in Play Console is skipped.
export const loadPlusPlans = async (): Promise<PlusPlan[]> => {
  if (!hasStore()) return [];
  const { NativePurchases: np } = await plugin();
  if (isIos()) {
    // The App Store answers all four products in one call (product type is Android only).
    const { products } = await np.getProducts({ productIdentifiers: PLUS_PLANS.map((id) => IOS_PRODUCT_ID[id]) });
    return PLUS_PLANS.flatMap((planId) => {
      const p = products.find((x) => x.identifier === IOS_PRODUCT_ID[planId]);
      return p ? [{ planId, price: p.priceString, amount: p.price, currency: p.currencyCode }] : [];
    });
  }
  // One after the other (see checkPlus): asked at the same time, only the last answer
  // arrived, so the screen showed Lifetime alone (December 2026). One retry for the
  // subscriptions in case Play was slow to connect.
  const getSubs = () => np.getProducts({ productIdentifiers: [PLUS_PRODUCT_ID], productType: SUBS });
  const subs = await getSubs().catch(() => getSubs()).catch(() => ({ products: [] }));
  const once = await np.getProducts({ productIdentifiers: [PLUS_LIFETIME_ID], productType: INAPP }).catch(() => ({ products: [] }));
  const plans: PlusPlan[] = [];
  for (const id of SUB_PLANS) {
    // On Android a subscription's `identifier` is the base plan ID; one entry per offer.
    // Prefer the base offer (the plain recurring price).
    const offers = subs.products.filter((p) => p.identifier === BASE_PLAN_ID[id as keyof typeof BASE_PLAN_ID]);
    const base = offers.find((p) => !p.introductoryPrice) ?? offers[0];
    if (base)
      plans.push({
        planId: id,
        price: base.priceString,
        amount: base.price,
        currency: base.currencyCode,
        offerToken: base.offerToken
      });
  }
  const lifetime = once.products.find((p) => p.identifier === PLUS_LIFETIME_ID);
  if (lifetime)
    plans.push({ planId: "omur_boyu", price: lifetime.priceString, amount: lifetime.price, currency: lifetime.currencyCode });
  return plans;
};

// Opens Google Play's / the App Store's purchase sheet. Resolves true when Plus is active afterwards.
export const buyPlus = async (plan: PlusPlan): Promise<boolean> => {
  const { NativePurchases: np } = await plugin();
  if (isIos()) {
    await np.purchaseProduct({
      productIdentifier: IOS_PRODUCT_ID[plan.planId],
      productType: plan.planId === "omur_boyu" ? INAPP : SUBS,
      quantity: 1
    });
  } else if (plan.planId === "omur_boyu") {
    await np.purchaseProduct({ productIdentifier: PLUS_LIFETIME_ID, productType: INAPP, isConsumable: false });
  } else {
    await np.purchaseProduct({
      productIdentifier: PLUS_PRODUCT_ID,
      productType: SUBS,
      planIdentifier: BASE_PLAN_ID[plan.planId],
      ...(plan.offerToken ? { offerToken: plan.offerToken } : {})
    });
  }
  return (await checkPlus()) === true;
};

// "Satın alımları geri yükle": a new phone or a reinstall with the same Google account / Apple ID.
// Apple requires this button on iPhone; there it asks the App Store to sync.
export const restorePlus = async (): Promise<boolean> => {
  if (!hasStore()) return false;
  try {
    const { NativePurchases: np } = await plugin();
    await np.restorePurchases();
  } catch {
    // Android has nothing to restore separately; the check below is what counts
  }
  return (await checkPlus()) === true;
};

// Google Play's / the App Store's own page to cancel or change the subscription.
export const managePlus = async (): Promise<void> => {
  const { NativePurchases: np } = await plugin();
  await np.manageSubscriptions();
};
