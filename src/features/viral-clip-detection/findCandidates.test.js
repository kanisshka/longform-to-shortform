// Automatic tests for Step 5. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCandidates } from "./findCandidates.js";

// Eight thoughts of 10 seconds each, back to back: 0-10, 10-20, ... 70-80.
const TEN_SECOND_THOUGHTS = Array.from({ length: 8 }, (_, index) => ({
  start: index * 10,
  end: index * 10 + 10,
  text: `Thought ${index}.`,
}));

function timesOf(candidates) {
  return candidates.map(({ start, end }) => [start, end]);
}

test("from each start, makes the shortest clip that reaches 20 s and the longest within 60 s", () => {
  assert.deepEqual(timesOf(buildCandidates(TEN_SECOND_THOUGHTS)), [
    [0, 20], [0, 60],
    [10, 30], [10, 70],
    [20, 40], [20, 80],
    [30, 50], [30, 80], // the video ends before 60 s are reached
    [40, 60], [40, 80],
    [50, 70], [50, 80],
    [60, 80], // the shortest and the longest are the same clip, so only one
    // The last thought can't start a clip: only 10 s are left.
  ]);
});

test("a clip joins the text of its thoughts, and its opening is its first thought", () => {
  const candidates = buildCandidates([
    { start: 0, end: 12, text: "One." },
    { start: 12, end: 25, text: "Two." },
    { start: 25, end: 40, text: "Three." },
  ]);
  assert.deepEqual(candidates, [
    { start: 0, end: 25, opening: "One.", text: "One. Two." },
    { start: 0, end: 40, opening: "One.", text: "One. Two. Three." },
    { start: 12, end: 40, opening: "Two.", text: "Two. Three." },
  ]);
});

test("every clip starts where a thought starts, ends where a thought ends, and is 20-60 s long", () => {
  const thoughts = [
    [0, 7], [7, 12], [13, 21], [21, 30], [30.5, 38], [38, 47], [47, 52], [52.5, 61], [61, 70], [70, 74.5],
  ].map(([start, end], index) => ({ start, end, text: `Thought ${index}.` }));

  const candidates = buildCandidates(thoughts);

  assert.ok(candidates.length > 0);
  for (const { start, end } of candidates) {
    assert.ok(thoughts.some((thought) => thought.start === start), `${start} is not the start of a thought`);
    assert.ok(thoughts.some((thought) => thought.end === end), `${end} is not the end of a thought`);
    assert.ok(end - start >= 20 && end - start <= 60, `${start}-${end} is not 20-60 s long`);
  }
  const clipsPerStart = Object.values(Object.groupBy(candidates, ({ start }) => start));
  assert.ok(clipsPerStart.every((clips) => clips.length <= 2));
});

test("a single thought of 20 s or more can be a clip on its own", () => {
  const candidates = buildCandidates([{ start: 0, end: 25, text: "A long one." }]);
  assert.deepEqual(timesOf(candidates), [[0, 25]]);
});

test("a thought longer than 60 s can't be part of a clip", () => {
  assert.deepEqual(buildCandidates([{ start: 0, end: 61, text: "Far too long." }]), []);
});

test("exactly 20 s and exactly 60 s are allowed, even where decimals add up slightly wrong", () => {
  // In plain arithmetic 32.05 - 12.05 is 19.999999999999996 and 64.01 - 4.01 is 60.00000000000001.
  assert.equal(buildCandidates([{ start: 12.05, end: 32.05, text: "Exactly 20 s." }]).length, 1);
  assert.equal(buildCandidates([{ start: 4.01, end: 64.01, text: "Exactly 60 s." }]).length, 1);
});

test("less than 20 s of speech gives no clips", () => {
  const candidates = buildCandidates([
    { start: 0, end: 5, text: "Hello there." },
    { start: 6, end: 12, text: "That is all." },
  ]);
  assert.deepEqual(candidates, []);
});

test("an empty list of thoughts gives no clips", () => {
  assert.deepEqual(buildCandidates([]), []);
});
