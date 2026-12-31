import assert from "node:assert/strict";
import { test } from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import { registerBundledFonts } from "../text-overlay/fonts.js";
import { freeBands, placeHook } from "./coverPlacement.js";
import { HOOK_POSITIONS, HOOK_STYLE_PRESETS } from "./hookStylePresets.js";

registerBundledFonts();
const ctx = createCanvas(1, 1).getContext("2d");
const HEIGHT = 1280;
const TEXT = "Why does scrolling ruin your sleep?";
const face = (top, bottom) => ({ left: 0.3, right: 0.7, top, bottom });
const place = (preset, position, faces) => placeHook({ ctx, text: TEXT, hookLine: preset, width: 720, height: HEIGHT, position, faces });
// The part of the picture's height the placed block covers.
const covered = (block) => ({ top: (block.y - block.blockHeight / 2) / HEIGHT, bottom: (block.y + block.blockHeight / 2) / HEIGHT });

test("the free stretches are those no face is in, away from the edges", () => {
  assert.deepEqual(freeBands([]), [{ top: 0.11, bottom: 0.84 }]);
  const [above, below] = freeBands([face(0.3, 0.5)]);
  assert.ok(above.top === 0.11 && above.bottom < 0.3 && below.top > 0.5 && below.bottom === 0.84);
  assert.equal(freeBands([face(0.12, 0.45), face(0.62, 0.95)]).length, 1); // two boxes: between the two faces
  assert.equal(freeBands([face(0.3, 0.33)]).length, 1); // a tiny face does not count
});

test("the hook never covers a face, in any look and at any wanted place", () => {
  const scenes = [[face(0.2, 0.5)], [face(0.35, 0.65)], [face(0.5, 0.72)], [face(0.1, 0.34), face(0.6, 0.82)], []];
  for (const preset of HOOK_STYLE_PRESETS) {
    for (const { id: position } of HOOK_POSITIONS) {
      for (const faces of scenes) {
        const block = place(preset, position, faces);
        const { top, bottom } = covered(block);
        const where = `${preset.id} ${position} ${faces.map((f) => `${f.top}-${f.bottom}`)}: ${top.toFixed(2)}-${bottom.toFixed(2)}`;
        for (const one of faces) assert.ok(bottom <= one.top + 1e-6 || top >= one.bottom - 1e-6, where);
        assert.ok(top >= 0.11 - 1e-6 && bottom <= 0.84 + 1e-6, where);
        assert.ok(block.fontSize >= 0.03 * HEIGHT, `${where}: big enough to read`);
      }
    }
  }
});

test("top, middle and bottom are honoured when there is room", () => {
  const preset = HOOK_STYLE_PRESETS[0];
  assert.ok(Math.abs(covered(place(preset, "top", [])).top - 0.11) < 0.001);
  assert.ok(Math.abs(covered(place(preset, "bottom", [])).bottom - 0.84) < 0.001);
  assert.ok(Math.abs(place(preset, "middle", []).y / HEIGHT - 0.5) < 0.001);
  // a face low in the picture leaves the top free, a face high up does not: then the text goes below it
  assert.ok(covered(place(preset, "top", [face(0.55, 0.8)])).bottom < 0.55);
  assert.ok(covered(place(preset, "top", [face(0.15, 0.45)])).top > 0.45);
});

test("a face filling the whole picture still gets a readable hook, low down", () => {
  const block = place(HOOK_STYLE_PRESETS[0], "top", [face(0.05, 0.95)]);
  assert.ok(covered(block).top >= 0.63);
  assert.ok(block.fontSize >= 0.03 * HEIGHT);
});
