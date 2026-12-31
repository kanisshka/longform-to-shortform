// Automatic tests for Step 5. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCandidates } from "./findCandidates.js";

// The start and end rules are tried with small numbers: clips of 20 to 60 seconds. The real lengths have their own test.
const build = (thoughts) => buildCandidates(thoughts, { minSeconds: 20, maxSeconds: 60 });

// Eight thoughts of 10 seconds each, back to back: 0-10, 10-20, ... 70-80.
const TEN_SECOND_THOUGHTS = Array.from({ length: 8 }, (_, index) => ({
  start: index * 10,
  end: index * 10 + 10,
  text: `Thought ${index}.`,
}));

function timesOf(candidates) {
  return candidates.map(({ start, end }) => [start, end]);
}

test("from each start, makes a clip for every place it can end between 20 s and 60 s", () => {
  assert.deepEqual(timesOf(build(TEN_SECOND_THOUGHTS)), [
    [0, 20], [0, 30], [0, 40], [0, 50], [0, 60],
    [10, 30], [10, 40], [10, 50], [10, 60], [10, 70],
    [20, 40], [20, 50], [20, 60], [20, 70], [20, 80],
    [30, 50], [30, 60], [30, 70], [30, 80], // the video ends before 60 s are reached
    [40, 60], [40, 70], [40, 80],
    [50, 70], [50, 80],
    [60, 80],
    // The last thought can't start a clip: only 10 s are left.
  ]);
});

test("a clip joins the text of its thoughts, and its opening is its first thought", () => {
  const candidates = build([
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

  const candidates = build(thoughts);

  assert.ok(candidates.length > 0);
  for (const { start, end } of candidates) {
    assert.ok(thoughts.some((thought) => thought.start === start), `${start} is not the start of a thought`);
    assert.ok(thoughts.some((thought) => thought.end === end), `${end} is not the end of a thought`);
    assert.ok(end - start >= 20 && end - start <= 60, `${start}-${end} is not 20-60 s long`);
  }
});

test("a clip never ends on a thought that stops in the middle of a sentence", () => {
  // The second thought stops after "and" (the speaker paused), and the sentence goes on in the third.
  const candidates = build([
    { start: 0, end: 12, text: "One." },
    { start: 12, end: 25, text: "Two and" },
    { start: 25, end: 40, text: "three." },
    { start: 40, end: 55, text: "Four." },
  ]);

  // From 0 the clip that would end at 25 ("Two and") is skipped: the shortest finished one ends at 40.
  // (A clip from 25 would start in the middle of the sentence "Two and three.", so there is none.)
  assert.deepEqual(timesOf(candidates), [[0, 40], [0, 55], [12, 40], [12, 55]]);
  for (const { text } of candidates) assert.match(text, /[.?!]$/);
});

test("a full stop followed by a small letter is not trusted: no clip ends or starts there", () => {
  // Whisper put a full stop in the middle of "...were unbelievably good being able to recall...".
  const candidates = build([
    { start: 0, end: 10, text: "Servers were amazing." },
    { start: 10, end: 25, text: "They were unbelievably good." },
    { start: 25, end: 40, text: "being able to recall an order." },
    { start: 40, end: 55, text: "Then it was gone." },
  ]);

  // Nothing ends at 25 and nothing starts there.
  assert.deepEqual(timesOf(candidates), [[0, 40], [0, 55], [10, 40], [10, 55]]);
});

test("a transcript that never uses capital letters still ends its clips on sentences", () => {
  const candidates = build(
    ["one.", "two.", "three", "four."].map((text, index) => ({ start: index * 10, end: index * 10 + 10, text })),
  );
  assert.deepEqual(timesOf(candidates), [[0, 20], [0, 40], [10, 40], [20, 40]]);
});

test("a thought that trails off with ... does not end a clip", () => {
  const candidates = build([
    { start: 0, end: 15, text: "I was thinking..." },
    { start: 15, end: 30, text: "maybe we should go." },
  ]);
  assert.deepEqual(timesOf(candidates), [[0, 30]]);
});

test("a clip never starts right after a thought that stopped in the middle of a sentence", () => {
  // The first thought stops after "and", and the sentence goes on in the second.
  const candidates = build([
    { start: 0, end: 12, text: "One and" },
    { start: 12, end: 25, text: "Two." },
    { start: 25, end: 40, text: "Three." },
    { start: 40, end: 55, text: "Four." },
  ]);

  // The start at 12 is the end of the sentence "One and Two." and a viewer would join it halfway.
  assert.deepEqual(timesOf(candidates), [[0, 25], [0, 40], [0, 55], [25, 55]]);
});

test("the first thought of the video can start a clip", () => {
  const candidates = build([
    { start: 0, end: 12, text: "Welcome." },
    { start: 12, end: 25, text: "Two." },
  ]);
  assert.deepEqual(timesOf(candidates), [[0, 25]]);
});

test("a clip never opens on And, But, So, Because or Or, however it is written", () => {
  const texts = [
    "And that is why it matters.", // 0: not a start
    "Some other thing matters.", // 1
    "But there is more.", // 2: not a start
    "Sorry about that.", // 3: starts with the letters "So", but "Sorry" is another word
    "because it is true.", // 4: not a start (lower case)
    "Android is a system.", // 5: starts with the letters "And", but it is another word
    '"Or maybe not."', // 6: not a start, even after the quote mark
    "SO we go on.", // 7: not a start (capitals)
    "Finally done.", // 8
  ];
  const thoughts = texts.map((text, index) => ({ start: index * 10, end: index * 10 + 10, text }));

  const candidates = build(thoughts);

  assert.deepEqual([...new Set(candidates.map(({ start }) => start))], [10, 30, 50]);
});

test("a thought that starts with the word before a comma, like 'So, ...', is also not a start", () => {
  const candidates = build([
    { start: 0, end: 10, text: "Hello there." },
    { start: 10, end: 20, text: "So, what happens next?" },
    { start: 20, end: 30, text: "Nobody knows." },
    { start: 30, end: 40, text: "We shall see." },
  ]);
  assert.deepEqual([...new Set(candidates.map(({ start }) => start))], [0, 20]);
});

test("if no thought can start a clip cleanly, any start is used, and the clips still end on a sentence", () => {
  // Every thought opens on "And", so the clean-start rule would leave nothing.
  const candidates = build([
    { start: 0, end: 10, text: "And one." },
    { start: 10, end: 20, text: "And two." },
    { start: 20, end: 30, text: "And three" }, // stops mid-sentence, so no clip may end here
    { start: 30, end: 40, text: "And four." },
  ]);
  assert.deepEqual(timesOf(candidates), [[0, 20], [0, 40], [10, 40], [20, 40]]);
});

test("a transcript with no full stops at all still gives clips, ending on any thought", () => {
  const candidates = build(
    Array.from({ length: 4 }, (_, index) => ({ start: index * 10, end: index * 10 + 10, text: `thought ${index}` })),
  );
  assert.deepEqual(timesOf(candidates), [[0, 20], [0, 30], [0, 40], [10, 30], [10, 40], [20, 40]]);
});

test("a single thought of 20 s or more can be a clip on its own", () => {
  const candidates = build([{ start: 0, end: 25, text: "A long one." }]);
  assert.deepEqual(timesOf(candidates), [[0, 25]]);
});

test("a thought longer than 60 s can't be part of a clip", () => {
  assert.deepEqual(build([{ start: 0, end: 61, text: "Far too long." }]), []);
});

test("exactly 20 s and exactly 60 s are allowed, even where decimals add up slightly wrong", () => {
  // In plain arithmetic 32.05 - 12.05 is 19.999999999999996 and 64.01 - 4.01 is 60.00000000000001.
  assert.equal(build([{ start: 12.05, end: 32.05, text: "Exactly 20 s." }]).length, 1);
  assert.equal(build([{ start: 4.01, end: 64.01, text: "Exactly 60 s." }]).length, 1);
});

test("less than 20 s of speech gives no clips", () => {
  const candidates = build([
    { start: 0, end: 5, text: "Hello there." },
    { start: 6, end: 12, text: "That is all." },
  ]);
  assert.deepEqual(candidates, []);
});

test("an empty list of thoughts gives no clips", () => {
  assert.deepEqual(build([]), []);
});

test("real clips are 15 to 60 seconds long", () => {
  const thoughts = Array.from({ length: 12 }, (_, index) => ({ start: index * 10, end: index * 10 + 10, text: `Thought ${index}.` }));
  const lengths = buildCandidates(thoughts).map(({ start, end }) => end - start);
  assert.equal(Math.min(...lengths), 20); // the first sentence end that is 15 seconds or more away
  assert.equal(Math.max(...lengths), 60);
});

test("every sentence ending between the two lengths is offered, not only the shortest and the longest", () => {
  const thoughts = Array.from({ length: 5 }, (_, index) => ({ start: index * 10, end: index * 10 + 10, text: `Thought ${index}.` }));
  const ends = buildCandidates(thoughts).filter(({ start }) => start === 0).map(({ end }) => end);
  assert.deepEqual(ends, [20, 30, 40, 50]);
});

test("the shortest length is counted after the silences that will be trimmed away", () => {
  const thoughts = Array.from({ length: 6 }, (_, index) => ({ start: index * 10, end: index * 10 + 10, text: `Thought ${index}.` }));
  // Every stretch loses 2 seconds, so 20 seconds of video makes 18 of short, and 10 would make only 8.
  const lengths = buildCandidates(thoughts, { removedSeconds: () => 2 }).map(({ start, end }) => end - start);
  assert.equal(Math.min(...lengths), 20);
  const trimmedMore = buildCandidates(thoughts, { removedSeconds: () => 6 }).map(({ start, end }) => end - start);
  assert.equal(Math.min(...trimmedMore), 30); // 20 seconds would now leave only 14
});

test("the longest length is also counted after trimming, but silence cannot stretch a clip without end", () => {
  const thoughts = Array.from({ length: 12 }, (_, index) => ({ start: index * 10, end: index * 10 + 10, text: `Thought ${index}.` }));
  const longest = (removed) => Math.max(...buildCandidates(thoughts, { removedSeconds: () => removed }).map(({ start, end }) => end - start));
  assert.equal(longest(12), 70); // 70 seconds of video make 58 seconds of short
  assert.equal(longest(45), 90); // never more than 90 seconds of video, however much of it is silence
});
