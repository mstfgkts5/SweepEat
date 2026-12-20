import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const load = async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "silent" });
  try {
    return (await server.ssrLoadModule("/src/plus/trial.ts")) as typeof import("../src/plus/trial");
  } finally {
    await server.close();
  }
};
const at = (s: string) => Date.parse(s);
const answer = { status: "active", starts_at: "2027-01-01T10:00:00Z", ends_at: "2027-01-08T10:00:00Z", now: "2027-01-01T10:00:00Z" };

test("the first 7 days are Plus, then it stops to the minute", async () => {
  const { trialFromAnswer, trialActive, trialDaysLeft } = await load();
  const trial = trialFromAnswer(answer)!;
  assert.equal(trial.days, 7);
  assert.equal(trialActive(trial, at("2027-01-08T09:59:00Z")), true);
  assert.equal(trialActive(trial, at("2027-01-08T10:00:00Z")), false);
  assert.equal(trialDaysLeft(trial, at("2027-01-01T10:00:00Z")), 7);
  assert.equal(trialDaysLeft(trial, at("2027-01-08T09:00:00Z")), 1);
  assert.equal(trialActive(trialFromAnswer({ status: "off" }), 0), false);
  assert.equal(trialFromAnswer(null), null);
});

test("changing the phone's clock does not lengthen or cut a free period", async () => {
  const { clockNow } = await load();
  const server = at("2027-01-05T00:00:00Z");
  const hour = 3_600_000;
  const clock = { server, device: server, seen: server + 5 * hour };
  assert.equal(clockNow(clock, server - 100 * hour), server + 5 * hour, "clock turned back: time does not go back");
  assert.equal(clockNow(clock, server + 8 * hour), server + 8 * hour, "normal use: time passes");
  const wrong = { server, device: server + 500 * hour, seen: server };
  assert.equal(clockNow(wrong, server + 501 * hour), server + hour, "a phone with a wrong date still counts right");
});

test("each trial note comes once, at the right time", async () => {
  const { trialFromAnswer, trialNote } = await load();
  const trial = trialFromAnswer(answer);
  assert.equal(trialNote(trial, at("2027-01-01T10:01:00Z"), []), "start");
  assert.equal(trialNote(trial, at("2027-01-03T10:00:00Z"), ["start"]), null);
  assert.equal(trialNote(trial, at("2027-01-07T12:00:00Z"), ["start"]), "last");
  assert.equal(trialNote(trial, at("2027-01-07T13:00:00Z"), ["start", "last"]), null);
  assert.equal(trialNote(trial, at("2027-01-09T10:00:00Z"), ["start", "last"]), "ended");
  assert.equal(trialNote(null, 0, []), null);
});
