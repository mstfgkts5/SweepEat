import { test } from "node:test";
import assert from "node:assert/strict";
import { initialsOf } from "../src/account/initials.ts";

test("first and last name give two letters", () => {
  assert.equal(initialsOf("Mustafa Göktaş"), "MG");
  assert.equal(initialsOf("mustafa göktaş"), "MG");
  assert.equal(initialsOf("Ali Rıza Yılmaz"), "AY");
});

test("Turkish letters are capitalised the Turkish way", () => {
  assert.equal(initialsOf("ismail ılgaz"), "İI");
  assert.equal(initialsOf("şule çelik"), "ŞÇ");
});

test("one word gives one letter, nothing gives K", () => {
  assert.equal(initialsOf("mstfgkts5"), "M");
  assert.equal(initialsOf("  "), "K");
  assert.equal(initialsOf(null), "K");
});
