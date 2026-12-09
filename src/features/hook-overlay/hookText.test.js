// Automatic tests for the hook text helpers. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanHook, cleanHooks, getClipText, wrapHook } from "./hookText.js";

test("getClipText keeps the pieces that overlap the clip, in order", () => {
  const segments = [
    { start: 0, end: 5, text: "Before." },
    { start: 5, end: 12, text: " Inside one. " },
    { start: 12, end: 20, text: "Inside two." },
    { start: 20, end: 30, text: "After." },
  ];
  assert.equal(getClipText(segments, 6, 20), "Inside one. Inside two.");
  assert.equal(getClipText(segments, 4, 6), "Before. Inside one.");
});

test("cleanHook removes emoji, hashtags, quotes and extra spaces", () => {
  assert.equal(cleanHook('  "Why   fear wins 🔥"  #motivation '), "Why fear wins");
  assert.equal(cleanHook("What if you are wrong?"), "What if you are wrong?");
});

test("cleanHook gives nothing for an empty or too-long line", () => {
  assert.equal(cleanHook(""), "");
  assert.equal(cleanHook(undefined), "");
  assert.equal(cleanHook("word ".repeat(30)), "");
});

test("cleanHooks drops duplicates and unusable lines and keeps at most 3, in order", () => {
  const result = cleanHooks(["Why fear wins", "why fear wins", "", "🔥", "Do this daily", "Stop quitting early", "A fourth one here"]);
  assert.deepEqual(result, ["Why fear wins", "Do this daily", "Stop quitting early"]);
  assert.deepEqual(cleanHooks("not a list"), []);
});

test("wrapHook breaks at spaces and keeps a very long word whole", () => {
  assert.equal(wrapHook("Most people let fear define them", 20), "Most people let fear\ndefine them");
  assert.equal(wrapHook("Short one", 20), "Short one");
  assert.equal(wrapHook("Supercalifragilisticexpialidocious yes", 10), "Supercalifragilisticexpialidocious\nyes");
});
