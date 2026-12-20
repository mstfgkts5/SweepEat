import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const load = async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    return (await server.ssrLoadModule("/src/plus/gift.ts")) as typeof import("../src/plus/gift");
  } finally {
    await server.close();
  }
};

test("the gift month counts as Plus until its end date, then stops by itself", async () => {
  const { giftActive, giftEndText } = await load();
  const gift = { userId: "u", endsAt: "2027-01-19T12:00:00Z" };
  assert.equal(giftActive(gift, Date.parse("2027-01-19T11:59:00Z")), true);
  assert.equal(giftActive(gift, Date.parse("2027-01-19T12:00:00Z")), false);
  assert.equal(giftActive(null, 0), false);
  assert.equal(giftActive({ userId: "u", endsAt: "bozuk" }, 0), false);
  assert.equal(giftEndText(gift, "tr"), "19 Ocak 2027");
});

test("only the server's yes gives a gift", async () => {
  const { giftFromAnswer } = await load();
  const ends_at = "2027-01-19T12:00:00Z";
  assert.deepEqual(giftFromAnswer({ status: "active", ends_at }, "u"), { userId: "u", endsAt: ends_at });
  assert.deepEqual(giftFromAnswer({ status: "ended", ends_at }, "u"), { userId: "u", endsAt: ends_at });
  for (const answer of [{ status: "full" }, { status: "not_eligible" }, { status: "active" }, { status: "active", ends_at: "x" }, null])
    assert.equal(giftFromAnswer(answer, "u"), null);
});
