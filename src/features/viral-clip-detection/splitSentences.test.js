// Automatic tests for cutting Whisper's lines at sentence endings. No audio and no AI needed.
import assert from "node:assert/strict";
import { test } from "node:test";
import { splitAtSentenceEnds } from "./splitSentences.js";

// Words for a text, half a second each, starting at `from`.
const wordsFor = (text, from = 0) => text.split(" ").map((word, i) => ({ start: from + i / 2, end: from + i / 2 + 0.4, text: word }));
const line = (start, end, text) => ({ start, end, text });
const texts = (lines) => lines.map(({ text }) => text);

test("cuts a line where a sentence ends inside it, with times from the words", () => {
  const segments = [line(0, 3, "Just start. Do it now? Yes")];
  assert.deepEqual(splitAtSentenceEnds(segments, wordsFor(segments[0].text)), [
    { start: 0, end: 1, text: "Just start." }, // ends with the next word, which starts 0.1 s after "start."
    { start: 1, end: 2.5, text: "Do it now?", notBefore: 0.9 },
    { start: 2.5, end: 3, text: "Yes", notBefore: 2.4 },
  ]);
});

test("keeps a short tail after the last word when a pause follows", () => {
  const segments = [line(0, 5, "Stop. Go")];
  const words = [{ start: 0, end: 0.5, text: "Stop." }, { start: 4, end: 4.5, text: "Go" }];
  assert.equal(splitAtSentenceEnds(segments, words)[0].end, 0.7);
});

test("does not cut after a short form, before a small letter, or at a trailing '...'", () => {
  for (const text of ["I met Dr. Smith today", "in the U.S. we do that", "I was thinking... Maybe not", "it costs 3.5 dollars"]) {
    const segments = [line(0, 10, text)];
    assert.deepEqual(splitAtSentenceEnds(segments, wordsFor(text)), segments);
  }
});

test("a quote after the full stop still ends the sentence", () => {
  const segments = [line(0, 3, 'He said "stop." Then he left.')];
  assert.deepEqual(texts(splitAtSentenceEnds(segments, wordsFor(segments[0].text))), ['He said "stop."', "Then he left."]);
});

test("leaves a line whole when its words cannot be found, and carries on with the next line", () => {
  const segments = [line(0, 2, "One thing. Another thing"), line(10, 12, "Three now. Four")];
  const words = wordsFor("Three now. Four", 10);
  assert.deepEqual(texts(splitAtSentenceEnds(segments, words)), ["One thing. Another thing", "Three now.", "Four"]);
  assert.deepEqual(splitAtSentenceEnds(segments, []), segments);
});

test("finds the words when a line's first word is timed just before the line", () => {
  const segments = [line(5, 7, "Good morning. Sit down")];
  const words = [{ start: 4.6, end: 5.1, text: "Good" }, ...wordsFor("morning. Sit down", 5.2)];
  assert.deepEqual(texts(splitAtSentenceEnds(segments, words)), ["Good morning.", "Sit down"]);
});
