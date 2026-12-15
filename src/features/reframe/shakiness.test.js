// Automatic tests for measuring how shaky a camera path is. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { measureShakiness } from "./shakiness.js";

const path = (xs, fps = 10) => xs.map((x, i) => ({ t: i / fps, x, y: 0 }));

test("a window that never moves has no travel and no turns", () => {
  const result = measureShakiness(path(Array(50).fill(100)), 270);
  assert.equal(result.travelX, 0);
  assert.equal(result.turnsX, 0);
});

test("a steady glide in one direction has travel but no turns", () => {
  const result = measureShakiness(path(Array.from({ length: 51 }, (_, i) => i * 2)), 270); // 20 px a second for 5 s
  assert.ok(Math.abs(result.travelX - 20 / 270) < 0.001);
  assert.equal(result.turnsX, 0);
});

test("a window that twitches back and forth has many turns", () => {
  const result = measureShakiness(path(Array.from({ length: 51 }, (_, i) => (i % 2 ? 100 : 106))), 270);
  assert.equal(result.turnsX, 49 * 12); // 49 turns in 5 seconds, per minute
  assert.ok(result.travelX > 0.1);
});

test("a swing smaller than half a percent of the window is not counted as a turn", () => {
  const result = measureShakiness(path(Array.from({ length: 51 }, (_, i) => (i % 2 ? 100 : 100.5))), 270);
  assert.equal(result.turnsX, 0);
});

test("a cut to another shot is not counted as movement or as a turn", () => {
  const result = measureShakiness(path([100, 100, 100, 400, 400, 400]), 270); // a 300 px jump is more than 20% of the window
  assert.equal(result.travelX, 0);
  assert.equal(result.turnsX, 0);
});

test("a path that is too short to measure gives zeros", () => {
  assert.deepEqual(measureShakiness([{ t: 0, x: 5, y: 5 }], 270), { seconds: 0, travelX: 0, travelY: 0, turnsX: 0, turnsY: 0 });
});
