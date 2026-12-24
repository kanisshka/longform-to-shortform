// Automatic tests for measuring how far a patch moved. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { verticalShift } from "./mouthMovement.js";

const WIDTH = 32;
const HEIGHT = 24;
// A patch with soft horizontal and vertical bands, moved `down` pixels (which may be a fraction).
const patch = (down = 0) =>
  Float32Array.from({ length: WIDTH * HEIGHT }, (_, i) => 128 + 60 * Math.sin((Math.floor(i / WIDTH) - down) / 2) + 30 * Math.sin((i % WIDTH) / 3));

test("a patch that moved down or up is measured, to a fraction of a pixel", () => {
  assert.ok(Math.abs(verticalShift(patch(), patch())) < 0.05);
  assert.ok(Math.abs(verticalShift(patch(), patch(1)) - 1) < 0.1);
  assert.ok(Math.abs(verticalShift(patch(), patch(-2)) + 2) < 0.1);
  assert.ok(Math.abs(verticalShift(patch(), patch(0.5)) - 0.5) < 0.25);
});
