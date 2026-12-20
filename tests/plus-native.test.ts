import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

// Runs plus.ts against Capacitor's real plugin proxy, as on an Android phone. Only the
// native side (Google Play's answers) is a stand-in. Capacitor turns every property of a
// plugin into a native call, "then" included, so returning the plugin from an async
// function never finishes: the Plus screen then waits for prices for ever.
const calls: string[] = [];
const product = (identifier: string, price: number) => ({
  identifier, price, priceString: `₺${price}`, currencyCode: "TRY", offerToken: `token-${identifier}`
});
Object.assign(globalThis, {
  androidBridge: {},
  Capacitor: {
    PluginHeaders: [
      {
        name: "NativePurchases",
        methods: ["getProducts", "getPurchases", "purchaseProduct", "restorePurchases"].map((name) => ({ name, rtype: "promise" }))
      }
    ],
    nativePromise: async (_plugin: string, method: string, options: { productType?: string }) => {
      calls.push(method);
      if (method === "getProducts")
        return {
          products:
            options.productType === "subs"
              ? [product("aylik", 9.99), product("uc-aylik", 24.99), product("yillik", 99.99)]
              : [product("kaydirak_plus_omur_boyu", 299.99)]
        };
      if (method === "getPurchases") return { purchases: [] };
      return {};
    }
  }
});

const within = <T>(p: Promise<T>): Promise<T> => {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("no answer from the purchase plugin")), 3000);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
};

test("on Android the Plus prices and the purchase check get an answer", async () => {
  const stray = (): void => undefined; // the old code also left an unhandled rejection behind
  process.on("unhandledRejection", stray);
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    const plus = await server.ssrLoadModule("/src/plus/plus.ts");
    assert.equal(plus.plusSupported(), true);
    const plans = (await within(plus.loadPlusPlans())) as { planId: string; amount: number }[];
    assert.deepEqual(
      plans.map((p) => [p.planId, p.amount]),
      [["aylik", 9.99], ["uc_aylik", 24.99], ["yillik", 99.99], ["omur_boyu", 299.99]]
    );
    assert.equal(await within(plus.checkPlus()), false);
    assert.equal(await within(plus.restorePlus()), false);
    assert.ok(calls.includes("restorePurchases"));
    assert.equal(await within(plus.buyPlus(plans[0])), false);
    assert.ok(calls.includes("purchaseProduct"));
  } finally {
    process.off("unhandledRejection", stray);
    await server.close();
  }
});
