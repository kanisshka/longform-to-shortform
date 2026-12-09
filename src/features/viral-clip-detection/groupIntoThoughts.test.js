// Automatic tests for Step 4. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { groupSegmentsIntoThoughts } from "./groupIntoThoughts.js";

test("joins lines until one ends with a full stop", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 28.1, end: 31.5, text: "In today's episode, we're talking about how educating yourself" },
    { start: 31.5, end: 36.4, text: "can completely change the way you think, speak, and move through life." },
  ]);
  assert.deepEqual(thoughts, [
    {
      start: 28.1,
      end: 36.4,
      text: "In today's episode, we're talking about how educating yourself can completely change the way you think, speak, and move through life.",
    },
  ]);
});

test("a question mark or exclamation mark also ends a thought", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 2, text: "Who already lives that life?" },
    { start: 2, end: 4, text: "Start learning from people like that!" },
    { start: 4, end: 6, text: "Read about them." },
  ]);
  assert.equal(thoughts.length, 3);
});

test("a full stop before closing quotes still ends a thought", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 2, text: 'She said, "I\'m done."' },
    { start: 2, end: 4, text: "Then she left." },
  ]);
  assert.equal(thoughts.length, 2);
});

test('a line ending in "..." is unfinished', () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 2, text: "So I was thinking..." },
    { start: 2, end: 4, text: "maybe we should go." },
  ]);
  assert.deepEqual(thoughts, [{ start: 0, end: 4, text: "So I was thinking... maybe we should go." }]);
});

test("a pause of 1 second or more ends a thought, even without a full stop", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 2, text: "and that was the first part" },
    { start: 3, end: 5, text: "then the second part began." },
  ]);
  assert.equal(thoughts.length, 2);
});

test("a shorter pause does not end a thought", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 2, text: "and that was the first part" },
    { start: 2.5, end: 5, text: "then the second part began." },
  ]);
  assert.equal(thoughts.length, 1);
});

test("after 30 seconds without a full stop, a thought ends at the end of the current line", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 10, text: "one" },
    { start: 10, end: 20, text: "two" },
    { start: 20, end: 30, text: "three" },
    { start: 30, end: 40, text: "four" },
    { start: 40, end: 50, text: "five." },
  ]);
  assert.deepEqual(
    thoughts.map(({ start, end }) => [start, end]),
    [
      [0, 40],
      [40, 50],
    ],
  );
});

test("the last lines become a thought even without a full stop", () => {
  const thoughts = groupSegmentsIntoThoughts([
    { start: 0, end: 2, text: "Thank you for watching." },
    { start: 2, end: 4, text: "and see you" },
  ]);
  assert.deepEqual(thoughts.at(-1), { start: 2, end: 4, text: "and see you" });
});

test("an empty transcript gives no thoughts", () => {
  assert.deepEqual(groupSegmentsIntoThoughts([]), []);
});
