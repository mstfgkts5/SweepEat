import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const load = async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    return (await server.ssrLoadModule("/src/plus/plus.ts")) as typeof import("../src/plus/plus");
  } finally {
    await server.close();
  }
};

test("an owned Kaydırak Plus subscription is recognised", async () => {
  const { hasActivePlus, PLUS_PRODUCT_ID } = await load();
  assert.equal(hasActivePlus([]), false);
  assert.equal(hasActivePlus([{ productIdentifier: PLUS_PRODUCT_ID, purchaseState: "1" }]), true, "Android: purchased");
  assert.equal(hasActivePlus([{ productIdentifier: PLUS_PRODUCT_ID, purchaseState: "2" }]), false, "Android: pending payment");
  assert.equal(hasActivePlus([{ productIdentifier: PLUS_PRODUCT_ID, isActive: true }]), true, "iOS: active");
  assert.equal(hasActivePlus([{ productIdentifier: PLUS_PRODUCT_ID, purchaseState: "1", subscriptionState: "expired" }]), false);
  assert.equal(hasActivePlus([{ productIdentifier: "baska_urun", purchaseState: "1" }]), false);
});

test("iPhone: only the App Store's current Kaydırak Plus entitlements count", async () => {
  const { hasActivePlusIos, IOS_PRODUCT_ID } = await load();
  assert.equal(hasActivePlusIos([]), false);
  for (const id of Object.values(IOS_PRODUCT_ID)) {
    assert.equal(hasActivePlusIos([{ productIdentifier: id }]), true, id);
  }
  assert.equal(hasActivePlusIos([{ productIdentifier: IOS_PRODUCT_ID.omur_boyu }]), true, "lifetime has no isActive on iOS");
  assert.equal(
    hasActivePlusIos([{ productIdentifier: IOS_PRODUCT_ID.yillik, isActive: false, subscriptionState: "inGracePeriod" }]),
    true,
    "grace period keeps Plus"
  );
  assert.equal(hasActivePlusIos([{ productIdentifier: IOS_PRODUCT_ID.aylik, revocationDate: "2027-01-02T00:00:00Z" }]), false, "refunded");
  assert.equal(hasActivePlusIos([{ productIdentifier: IOS_PRODUCT_ID.aylik, subscriptionState: "expired" }]), false);
  assert.equal(hasActivePlusIos([{ productIdentifier: "kaydirak_plus" }]), false, "Android's ID is not an App Store product");
});

test("every plan has its own App Store product ID; lifetime keeps the Play ID", async () => {
  const { IOS_PRODUCT_ID, PLUS_PLANS, PLUS_LIFETIME_ID } = await load();
  const ids = PLUS_PLANS.map((p) => IOS_PRODUCT_ID[p]);
  assert.equal(new Set(ids).size, PLUS_PLANS.length);
  assert.equal(IOS_PRODUCT_ID.omur_boyu, PLUS_LIFETIME_ID);
  for (const id of ids) assert.match(id, /^kaydirak_plus_[a-z_]+$/);
});

test("no Plus purchase outside the Android and iPhone apps", async () => {
  const { plusSupported, checkPlus } = await load();
  assert.equal(plusSupported(), false);
  assert.equal(await checkPlus(), false);
});

test("a lifetime purchase counts as Plus and never expires", async () => {
  const { hasActivePlus, PLUS_LIFETIME_ID } = await load();
  assert.equal(hasActivePlus([{ productIdentifier: PLUS_LIFETIME_ID, purchaseState: "1" }]), true);
  assert.equal(hasActivePlus([{ productIdentifier: PLUS_LIFETIME_ID, purchaseState: "2" }]), false, "pending payment");
  assert.equal(
    hasActivePlus([{ productIdentifier: PLUS_LIFETIME_ID, purchaseState: "1", subscriptionState: "expired" }]),
    true,
    "a one-time product has no expiry"
  );
});

test("savings badge compares a plan with paying monthly for the same time", async () => {
  const { savingsPercent, perMonthPrice } = await load();
  const plan = (planId: "aylik" | "uc_aylik" | "yillik" | "omur_boyu", amount: number) => ({
    planId,
    amount,
    price: "",
    currency: "TRY"
  });
  const monthly = plan("aylik", 29.99);
  assert.equal(savingsPercent(plan("uc_aylik", 79.99), monthly), 11);
  assert.equal(savingsPercent(plan("yillik", 249.99), monthly), 31);
  assert.equal(savingsPercent(monthly, monthly), null, "no badge on monthly");
  assert.equal(savingsPercent(plan("omur_boyu", 499.99), monthly), null, "no badge on lifetime");
  assert.equal(savingsPercent(plan("yillik", 249.99), undefined), null, "no monthly price to compare");
  assert.equal(savingsPercent(plan("uc_aylik", 88), monthly), null, "under 5% is not shown");
  assert.match(perMonthPrice(plan("yillik", 249.99), "tr-TR") ?? "", /20,83/);
  assert.equal(perMonthPrice(monthly, "tr-TR"), null);
});
