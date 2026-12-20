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

test("no Plus purchase outside the Android app", async () => {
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
