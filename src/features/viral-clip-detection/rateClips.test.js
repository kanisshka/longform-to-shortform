// Automatic tests for combining a clip's scores. Run them with:  node --test
// (Rating a clip needs the AI, so that part is tested by running scripts/rate-clips.mjs.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { combineScores } from "./rateClips.js";

test("the combined score is the average of the four scores, to one decimal", () => {
  assert.equal(combineScores({ hook: 8, standalone: 9, value: 9, ending: 9 }), 8.8); // 8.75
  assert.equal(combineScores({ hook: 8, standalone: 6, value: 9, ending: 7 }), 7.5);
  assert.equal(combineScores({ hook: 1, standalone: 1, value: 1, ending: 2 }), 1.3); // 1.25
});

test("four 10s give 10 and four 1s give 1", () => {
  assert.equal(combineScores({ hook: 10, standalone: 10, value: 10, ending: 10 }), 10);
  assert.equal(combineScores({ hook: 1, standalone: 1, value: 1, ending: 1 }), 1);
});
