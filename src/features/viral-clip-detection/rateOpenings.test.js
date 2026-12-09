// Automatic tests for the quick round's list of openings. Run them with:  node --test
// (Judging the openings needs the AI, so that part is tested by running scripts/rate-openings.mjs.)
import assert from "node:assert/strict";
import { test } from "node:test";
import { listOpenings } from "./rateOpenings.js";

test("lists each start once, in time order, with its opening", () => {
  const candidates = [
    { start: 0, end: 25, opening: "One.", text: "One. Two." },
    { start: 0, end: 40, opening: "One.", text: "One. Two. Three." },
    { start: 12, end: 40, opening: "Two.", text: "Two. Three." },
  ];
  assert.deepEqual(listOpenings(candidates), [
    { start: 0, opening: "One." },
    { start: 12, opening: "Two." },
  ]);
});

test("no clips means no openings", () => {
  assert.deepEqual(listOpenings([]), []);
});
