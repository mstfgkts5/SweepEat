import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Runs plus.ts against Capacitor's real plugin proxy, as on an iPhone. Only the native side
// (the App Store's answers) is a stand-in. Apple has no base plans: each plan is a product.
const calls: { method: string; options: Record<string, unknown> }[] = [];
const product = (identifier: string, price: number) => ({ identifier, price, priceString: `₺${price}`, currencyCode: "TRY" });
let entitlements: { productIdentifier: string; revocationDate?: string }[] = [];
// A phone's storage: the early-user mark is written here.
const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
    removeItem: (k: string) => void storage.delete(k)
  }
});
Object.assign(globalThis, {
  webkit: { messageHandlers: { bridge: {} } },
  Capacitor: {
    PluginHeaders: [
      {
        name: "NativePurchases",
        methods: ["getProducts", "getPurchases", "purchaseProduct", "restorePurchases"].map((name) => ({ name, rtype: "promise" }))
      },
      { name: "Device", methods: [{ name: "getId", rtype: "promise" }] }
    ],
    nativePromise: async (_plugin: string, method: string, options: Record<string, unknown>) => {
      calls.push({ method, options });
      if (method === "getId") return { identifier: "IPHONE-VENDOR-ID" };
      if (method === "getProducts") {
        const all = [
          product("kaydirak_plus_aylik", 39.99),
          product("kaydirak_plus_uc_aylik", 99.99),
          product("kaydirak_plus_yillik", 299.99),
          product("kaydirak_plus_omur_boyu", 599.99)
        ];
        const ids = options.productIdentifiers as string[];
        return { products: all.filter((p) => ids.includes(p.identifier)) };
      }
      if (method === "getPurchases") return { purchases: entitlements };
      if (method === "purchaseProduct") entitlements = [{ productIdentifier: options.productIdentifier as string }];
      return {};
    }
  }
});

test("on iPhone Plus is sold and checked with the App Store product IDs", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    const plus = await server.ssrLoadModule("/src/plus/plus.ts");
    // Sales wait for the App Store's Paid Apps agreement: until then Plus is free on iPhone
    // and no screen offers it, while the store code below keeps working.
    assert.equal(plus.plusSupported(), plus.IOS_STORE_OPEN);
    assert.equal(plus.plusFree(), !plus.IOS_STORE_OPEN);
    if (!plus.IOS_STORE_OPEN) assert.equal(storage.get(plus.IOS_EARLY_KEY), "1", "free-period user marked for later");
    assert.equal(plus.storeName(), "App Store");

    const plans = (await plus.loadPlusPlans()) as { planId: string; amount: number }[];
    assert.deepEqual(
      plans.map((p) => [p.planId, p.amount]),
      [["aylik", 39.99], ["uc_aylik", 99.99], ["yillik", 299.99], ["omur_boyu", 599.99]]
    );

    assert.equal(await plus.checkPlus(), false);
    const check = calls.find((c) => c.method === "getPurchases");
    assert.equal(check?.options.onlyCurrentEntitlements, true, "only what this Apple ID owns now");

    assert.equal(await plus.buyPlus(plans[2]), true);
    const buy = calls.find((c) => c.method === "purchaseProduct");
    assert.equal(buy?.options.productIdentifier, "kaydirak_plus_yillik");
    assert.equal(buy?.options.planIdentifier, undefined, "no Android base plan on iOS");

    entitlements = [];
    assert.equal(await plus.buyPlus(plans[3]), true, "lifetime");
    assert.equal(calls.filter((c) => c.method === "purchaseProduct")[1]?.options.productIdentifier, "kaydirak_plus_omur_boyu");

    entitlements = [{ productIdentifier: "kaydirak_plus_aylik", revocationDate: "2027-01-01T00:00:00Z" }];
    assert.equal(await plus.restorePlus(), false, "a refunded purchase is not Plus");
    assert.ok(calls.some((c) => c.method === "restorePurchases"));
  } finally {
    await server.close();
  }
});

test("on iPhone the free week asks the server with the phone's hashed ID", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    const trial = await server.ssrLoadModule("/src/plus/trial.ts");
    const hash = await trial.deviceHash();
    assert.match(hash ?? "", /^[0-9a-f]{64}$/, "trial and gift are no longer Android only");
  } finally {
    await server.close();
  }
});
