// Automatic tests for correcting sentence starts. Loudness is given as made-up numbers, so no audio is needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { correctSentenceStarts, findSpeechStart } from "./sentenceStarts.js";

const QUIET = -50;
const LOUD = -15;

// One value for every 10 ms from `from` to `to`: quiet, except in the given [start, end] stretches of speech.
function levelsBetween(from, to, speech) {
  return Array.from({ length: Math.round((to - from) * 100) }, (_, index) => {
    const time = from + index / 100 + 0.005;
    return speech.some(([start, end]) => time >= start && time < end) ? LOUD : QUIET;
  });
}
const reader = (speech) => async (from, to) => levelsBetween(from, to, speech);

test("finds where the sound begins, a little before it, even when the sentence time is late", () => {
  assert.equal(findSpeechStart(levelsBetween(9.2, 10.6, [[9.8, 12]]), 9.2, 10), 9.72);
});

test("a short dip inside a word is not taken for the pause", () => {
  // Speech from 9.7, with a 50 ms gap at 9.9 (as before a "t").
  assert.equal(findSpeechStart(levelsBetween(9.2, 10.6, [[9.7, 9.9], [9.95, 12]]), 9.2, 10), 9.62);
});

test("skips the end of the sentence before when the pause comes just after the sentence time", () => {
  assert.equal(findSpeechStart(levelsBetween(9.2, 10.6, [[9, 10.05], [10.3, 12]]), 9.2, 10), 10.22);
});

test("says nothing when there is no pause to be heard", () => {
  assert.equal(findSpeechStart(levelsBetween(9.2, 10.6, [[9, 12]]), 9.2, 10), null);
  assert.equal(findSpeechStart(levelsBetween(9.2, 10.6, []), 9.2, 10), null);
  assert.equal(findSpeechStart([], 9.2, 10), null);
});

test("moves the sentence and its first word to the same start, and leaves the rest alone", async () => {
  const segments = [{ start: 5, end: 9, text: "Do the math." }, { start: 10.3, end: 12, text: '"If you can."' }];
  const words = [
    { start: 8.6, end: 9, text: "math." },
    { start: 9, end: 10.4, text: "If" }, // Groq counted the pause as part of the word
    { start: 10.4, end: 10.6, text: "you" },
  ];
  const result = await correctSentenceStarts(segments, words, reader([[5, 9], [9.8, 12]]));

  assert.equal(result.segments[1].start, 9.72);
  assert.deepEqual(result.words[1], { start: 9.72, end: 10.4, text: "If" });
  assert.deepEqual(result.words[2], words[2]);
  assert.equal(words[1].start, 9); // what was passed in is not changed
});

test("leaves the times as they were when the first word cannot be found", async () => {
  const segments = [{ start: 10, end: 12, text: "Hello there." }];
  const result = await correctSentenceStarts(segments, [{ start: 10, end: 10.5, text: "Goodbye" }], reader([[9.8, 12]]));
  assert.deepEqual(result.segments, segments);
});

test("with no pause, a first word timed inside the sentence before is moved into its own sentence", async () => {
  const segments = [{ start: 8, end: 10, text: "I agree." }, { start: 10, end: 12, text: "Nobody judges." }];
  const words = [
    { start: 8, end: 8.2, text: "I" },
    { start: 9.7, end: 10.3, text: "agree." },
    { start: 9.5, end: 9.6, text: "Nobody" }, // said after "agree.", but timed before it ends
    { start: 10.6, end: 11, text: "judges." },
  ];
  const result = await correctSentenceStarts(segments, words, reader([[8, 12]]));

  assert.equal(result.segments[1].start, 10);
  assert.equal(result.words[1].end, 10);
  assert.equal(result.words[2].start, 10);
  assert.deepEqual(result.words[3], words[3]);
});

test("a sentence cut out of a line never takes back the word before it", async () => {
  // "goals." ends at 10 and "And" follows with no pause. The only gap to be heard is before "goals.".
  const speech = [[8, 9.4], [9.5, 12]];
  const segments = [{ start: 8, end: 10, text: "Set goals." }, { start: 10, end: 12, text: "And go." }];
  const words = [{ start: 9.5, end: 10, text: "goals." }, { start: 10, end: 10.4, text: "And" }];
  const cut = [segments[0], { ...segments[1], notBefore: 10 }];
  const result = await correctSentenceStarts(cut, words, reader(speech));

  assert.equal(result.segments[1].start, 10);
  assert.equal(result.words[0].end, 10);
  assert.deepEqual(Object.keys(result.segments[1]), ["start", "end", "text"]); // notBefore is not saved
  // Without it the start would jump back into "goals.".
  assert.ok((await correctSentenceStarts(segments, words, reader(speech))).segments[1].start < 10);
});
