// Automatic tests for narrowStarts.js. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { narrowStarts } from "./narrowStarts.js";

// A start with one clip. The measured scores are all `signal`, so a higher signal means a higher ceiling.
function makeStart(start, opening, signal = 50) {
  return { start, opening, clips: [{ start, end: start + 25, signalScores: [signal, signal, signal, signal, signal] }] };
}

const REAL = "Here is a real opening line.";

test("keeps only the start with the best measured score in each 30-second window", () => {
  const starts = [makeStart(0, REAL, 40), makeStart(10, REAL, 80), makeStart(20, REAL, 60), makeStart(35, REAL, 10), makeStart(65, REAL, 10)];
  assert.deepEqual(narrowStarts(starts).map(({ start }) => start), [10, 35, 65]);
});

test("a tie in a window goes to the earlier start", () => {
  const starts = [makeStart(20, REAL), makeStart(5, REAL), makeStart(12, REAL)];
  assert.deepEqual(narrowStarts(starts).map(({ start }) => start), [5]);
});

test("drops openings with fewer than 5 words and thank-yous or goodbyes", () => {
  const starts = [
    makeStart(0, "Yeah.", 99),
    makeStart(30, "Okay so right.", 99),
    makeStart(60, "Thank you all so much for watching.", 99),
    makeStart(90, "\"Goodbye and see you next time friends.\"", 99),
    makeStart(120, "Most people quit in week two.", 1),
  ];
  assert.deepEqual(narrowStarts(starts).map(({ start }) => start), [120]);
});

test("a junk opening does not take its window away from a real one", () => {
  const starts = [makeStart(0, "Yeah.", 99), makeStart(20, REAL, 10)];
  assert.deepEqual(narrowStarts(starts).map(({ start }) => start), [20]);
});

test("words like Thanksgiving or Heyday are not mistaken for a thank-you", () => {
  assert.deepEqual(narrowStarts([makeStart(0, "Thanksgiving is the biggest sales week of all.")]).length, 1);
});

test("when every opening is junk, the windows are still applied to all of them", () => {
  const starts = [makeStart(0, "Yeah.", 10), makeStart(10, "Right.", 20), makeStart(40, "Okay.", 5)];
  assert.deepEqual(narrowStarts(starts).map(({ start }) => start), [10, 40]);
});

test("gives back the starts in time order, and nothing for nothing", () => {
  const starts = [makeStart(95, REAL), makeStart(2, REAL), makeStart(40, REAL)];
  assert.deepEqual(narrowStarts(starts).map(({ start }) => start), [2, 40, 95]);
  assert.deepEqual(narrowStarts([]), []);
});
