import { test } from "node:test";
import assert from "node:assert/strict";
import { isBackSwipe } from "../src/nav/edgeSwipe.ts";

test("a swipe from the left edge to the right goes back", () => {
  assert.equal(isBackSwipe({ x: 5, y: 400 }, { x: 140, y: 420 }), true);
});

test("swipes that do not start at the edge, are short or mostly vertical do not", () => {
  assert.equal(isBackSwipe({ x: 80, y: 400 }, { x: 260, y: 400 }), false); // card swipe in the middle
  assert.equal(isBackSwipe({ x: 5, y: 400 }, { x: 50, y: 400 }), false); // too short
  assert.equal(isBackSwipe({ x: 5, y: 400 }, { x: 100, y: 600 }), false); // scrolling down
  assert.equal(isBackSwipe({ x: 5, y: 400 }, { x: -60, y: 400 }), false); // to the left
});
