// Automatic tests for choosing the top clips. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { chooseTopClips } from "./pickTopClips.js";

// A rated clip. Only the fields the ranking looks at matter here.
function clip(start, end, score, hook = 8) {
  return { start, end, score, hook, title: `Clip at ${start}`, reason: "A reason." };
}

function startsOf(clips) {
  return clips.map(({ start }) => start);
}

test("puts the best score first and numbers the clips from 1", () => {
  const top = chooseTopClips([clip(0, 25, 7.5), clip(30, 55, 9), clip(60, 85, 8)]);
  assert.deepEqual(startsOf(top), [30, 60, 0]);
  assert.deepEqual(top.map(({ rank }) => rank), [1, 2, 3]);
});

test("keeps the rating's other fields", () => {
  const [first] = chooseTopClips([clip(0, 25, 9)]);
  assert.deepEqual(first, { rank: 1, start: 0, end: 25, score: 9, hook: 8, title: "Clip at 0", reason: "A reason." });
});

test("drops a clip that overlaps a better one", () => {
  // The 0-23 clip is best. The 15-38 clip overlaps it, and 0-49 contains it, so both go.
  const top = chooseTopClips([clip(0, 23, 9), clip(0, 49, 8.9), clip(15, 38, 8.8), clip(26, 49, 8.7)]);
  assert.deepEqual(startsOf(top), [0, 26]);
});

test("keeps a clip that only touches a better one", () => {
  const top = chooseTopClips([clip(0, 25, 9), clip(25, 50, 8)]);
  assert.deepEqual(startsOf(top), [0, 25]);
});

test("a worse clip is kept when the better one it overlapped was itself dropped", () => {
  // B overlaps A (the best), so B is dropped. C overlaps only B, so C stays.
  const top = chooseTopClips([clip(0, 30, 9), clip(20, 50, 8.5), clip(40, 70, 8)]);
  assert.deepEqual(startsOf(top), [0, 40]);
});

test("keeps at most 5 clips", () => {
  const sevenClips = Array.from({ length: 7 }, (_, index) => clip(index * 30, index * 30 + 25, 9 - index * 0.1));
  assert.equal(chooseTopClips(sevenClips).length, 5);
  assert.equal(chooseTopClips(sevenClips, 2).length, 2);
});

test("gives fewer than 5 when not enough clips fit without overlapping", () => {
  const top = chooseTopClips([clip(0, 25, 9), clip(10, 35, 8.9), clip(20, 45, 8.8)]);
  assert.deepEqual(startsOf(top), [0]);
});

test("on equal scores, the better opening goes first", () => {
  const top = chooseTopClips([clip(0, 25, 9, 7), clip(30, 55, 9, 10), clip(60, 85, 9, 8)]);
  assert.deepEqual(startsOf(top), [30, 60, 0]);
});

test("on equal scores and openings, the earlier clip goes first, and then the shorter one", () => {
  const top = chooseTopClips([clip(60, 85, 9), clip(0, 25, 9), clip(30, 90, 9), clip(30, 55, 9)]);
  assert.deepEqual(startsOf(top), [0, 30, 60]);
  assert.equal(top[1].end, 55); // the short version of the clip that starts at 30
});

test("does not change the list it is given", () => {
  const ratings = [clip(30, 55, 7), clip(0, 25, 9)];
  chooseTopClips(ratings);
  assert.deepEqual(startsOf(ratings), [30, 0]);
});

test("no clips means no top clips", () => {
  assert.deepEqual(chooseTopClips([]), []);
});
