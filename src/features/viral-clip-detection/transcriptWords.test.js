// Automatic tests for the word timestamps helpers. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanWordTimes, getClipWords, readWords } from "./transcriptWords.js";

const w = (start, end, text) => ({ start, end, text });

test("readWords moves the times, renames word to text, and skips empty words", () => {
  const reply = { words: [{ word: " Hi", start: 0.1, end: 0.4 }, { word: "  ", start: 0.4, end: 0.5 }] };
  assert.deepEqual(readWords(reply, 0.2, [w(0, 5, "Hi")]), [w(0.3, 0.6, "Hi")]);
});

test("readWords keeps words only where a kept segment is", () => {
  const reply = { words: [{ word: "in", start: 1, end: 1.5 }, { word: "out", start: 20, end: 20.5 }] };
  assert.deepEqual(readWords(reply, 0, [w(0, 5, "x")]), [w(1, 1.5, "in")]);
});

test("readWords gives an empty list when there are no words, and reports a broken word", () => {
  assert.deepEqual(readWords({ segments: [] }, 0, []), []);
  assert.throws(() => readWords({ words: [{ word: "x", start: "a", end: 1 }] }, 0, []), /could not read/);
});

test("cleanWordTimes sorts the words and trims overlaps", () => {
  const cleaned = cleanWordTimes([w(2, 3, "c"), w(0, 1.05, "a"), w(1, 2.02, "b")]);
  assert.deepEqual(cleaned, [w(0, 1, "a"), w(1, 2, "b"), w(2, 3, "c")]);
});

test("cleanWordTimes never makes a word go backwards, and leaves its input alone", () => {
  const input = [w(1, 2, "a"), w(1, 1.5, "b")];
  const cleaned = cleanWordTimes(input);
  for (const word of cleaned) assert.ok(word.end >= word.start);
  assert.deepEqual(input, [w(1, 2, "a"), w(1, 1.5, "b")]);
});

test("cleaned words never overlap, on a lot of random words", () => {
  let seed = 7;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const words = Array.from({ length: 500 }, (_, i) => w(i * 0.3 + random() * 0.1, i * 0.3 + 0.1 + random() * 0.4, "x"));
  const cleaned = cleanWordTimes(words);
  for (let i = 1; i < cleaned.length; i++) {
    assert.ok(cleaned[i - 1].end <= cleaned[i].start + 1e-9);
    assert.ok(cleaned[i].end >= cleaned[i].start);
  }
});

test("getClipWords keeps the words inside the clip, with times counted from the clip start", () => {
  const words = [w(9, 9.5, "before"), w(10.2, 10.6, "one"), w(10.6, 11, "two"), w(19.7, 20.2, "edge"), w(21, 22, "after")];
  assert.deepEqual(getClipWords(words, 10, 20), [w(0.2, 0.6, "one"), w(0.6, 1, "two"), w(9.7, 10, "edge")]);
});

test("getClipWords gives an empty list when nobody speaks in the clip", () => {
  assert.deepEqual(getClipWords([w(1, 2, "a")], 10, 20), []);
});
