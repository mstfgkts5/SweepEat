import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const load = async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    return (await server.ssrLoadModule("/src/plus/invite.ts")) as typeof import("../src/plus/invite");
  } finally {
    await server.close();
  }
};

test("an invite code is read however it is typed", async () => {
  const { normalizeInviteCode } = await load();
  assert.equal(normalizeInviteCode(" kbx-7m2 "), "KBX7M2");
  assert.equal(normalizeInviteCode("KBX7M2999"), "KBX7M2");
});

test("the server's answer becomes the invite card, and the message carries code and link", async () => {
  const { inviteFromAnswer, inviteMessage, PLAY_URL } = await load();
  const invite = inviteFromAnswer({ invite: { code: "KBX7M2", friends: 2, max: 10, days: 30, friend_days: 7, can_use_code: false } });
  assert.deepEqual(invite, { code: "KBX7M2", friends: 2, max: 10, days: 30, friendDays: 7, canUseCode: false });
  assert.equal(inviteFromAnswer({ status: "not_eligible" }), null);
  assert.equal(inviteFromAnswer({ invite: null }), null);
  for (const lang of ["tr", "en"] as const) {
    const text = inviteMessage(invite!, lang);
    assert.ok(text.includes("KBX7M2") && text.includes(PLAY_URL));
  }
});

test("every refusal says why", async () => {
  const { inviteResultText } = await load();
  const results = ["ok", "bad_code", "own_code", "not_new", "phone_used", "off", "error"] as const;
  for (const lang of ["tr", "en"] as const)
    assert.equal(new Set(results.map((r) => inviteResultText(r, lang))).size, results.length);
});
