import { test } from "node:test";
import assert from "node:assert/strict";
import { storeText } from "../src/plus/storeText.ts";

test("iPhone texts name the App Store and Apple ID, never Google Play", () => {
  for (const lang of ["tr", "en"] as const) {
    const t = storeText("ios", lang);
    for (const text of [t.nothing, t.legal, t.cancelNote]) assert.doesNotMatch(text, /Google/, text);
    assert.match(t.legal, lang === "tr" ? /24 saat/ : /24 hours/, "Apple's auto-renew notice");
    assert.match(t.cancelNote, /Apple/);
    assert.ok(t.terms && t.privacy, "Terms of Use and Privacy Policy links");
  }
});

test("Android keeps the Google Play texts and shows no Apple links", () => {
  for (const lang of ["tr", "en"] as const) {
    const t = storeText("android", lang);
    assert.match(t.legal, /Google Play/);
    assert.match(t.cancelNote, /Google Play/);
    assert.doesNotMatch(t.legal + t.nothing, /Apple|App Store/);
    assert.equal(t.terms, null);
  }
});

test("the web version points to both stores", () => {
  assert.match(storeText("web", "tr").webOnly, /Google Play.*App Store/);
  assert.match(storeText("web", "en").webOnly, /Google Play.*App Store/);
});
