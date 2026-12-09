// Automatic tests for choosing which starts get the full rating. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseBestStarts, howManyStartsToRate } from "./chooseStarts.js";

// One opening every 10 seconds, with the given scores: starts 0, 10, 20, ...
function openingsWith(scores) {
  return scores.map((score, index) => ({ start: index * 10, opening: `Opening ${index}.`, score }));
}

function startsOf(openings) {
  return openings.map(({ start }) => start);
}

test("the longer the video, the more starts, within a minimum and a maximum", () => {
  assert.equal(howManyStartsToRate(0), 3);
  assert.equal(howManyStartsToRate(60), 3); // 1 minute: 1.5 starts, but at least 3
  assert.equal(howManyStartsToRate(240), 6); // 4 minutes
  assert.equal(howManyStartsToRate(306), 8); // 5 minutes: 7.65 starts, rounded
  assert.equal(howManyStartsToRate(600), 10); // 10 minutes: 15 starts, but at most 10
  assert.equal(howManyStartsToRate(7200), 10);
});

test("takes the highest scores first, and returns the starts in time order", () => {
  const chosen = chooseBestStarts(openingsWith([5, 9, 7, 9, 3]), 3);
  assert.deepEqual(startsOf(chosen), [10, 20, 30]); // the two 9s, then the 7
});

test("when a group of equal scores doesn't fit, takes an even spread of it", () => {
  const chosen = chooseBestStarts(openingsWith([8, 8, 8, 8, 8, 8, 8, 8]), 3);
  assert.deepEqual(startsOf(chosen), [10, 40, 60]);
});

test("takes the better scores whole, then a spread of the group that doesn't fit", () => {
  // One 9 at start 10, and seven 8s. Room for 3: the 9, then 2 spread over the seven 8s.
  const chosen = chooseBestStarts(openingsWith([8, 9, 8, 8, 8, 8, 8, 8]), 3);
  assert.deepEqual(startsOf(chosen), [10, 20, 60]);
});

test("keeps every opening when there are fewer than asked for", () => {
  const chosen = chooseBestStarts(openingsWith([4, 9, 6]), 8);
  assert.deepEqual(startsOf(chosen), [0, 10, 20]);
});

test("gives the same result whatever order the openings come in", () => {
  const openings = openingsWith([5, 9, 7, 9, 3, 8, 8]);
  const shuffled = [openings[4], openings[1], openings[6], openings[0], openings[3], openings[5], openings[2]];
  assert.deepEqual(chooseBestStarts(shuffled, 4), chooseBestStarts(openings, 4));
});

test("no openings means no starts", () => {
  assert.deepEqual(chooseBestStarts([], 5), []);
});
