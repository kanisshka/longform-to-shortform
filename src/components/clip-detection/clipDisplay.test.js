// Automatic tests for how clips are drawn. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { getBandPosition } from "./clipDisplay.js";

test("a clip's band starts and ends where the clip does, as shares of the video", () => {
  // A 120 second video: the clip from 30 s to 60 s starts a quarter of the way in and is a quarter long.
  assert.deepEqual(getBandPosition({ start: 30, end: 60 }, 120), { "--start": "25%", "--length": "25%" });
  assert.deepEqual(getBandPosition({ start: 10.4, end: 36.4 }, 306), { "--start": "3.4%", "--length": "8.5%" });
});

test("a clip at the very start or end of the video reaches the edge", () => {
  assert.deepEqual(getBandPosition({ start: 0, end: 30 }, 120), { "--start": "0%", "--length": "25%" });
  assert.deepEqual(getBandPosition({ start: 90, end: 120 }, 120), { "--start": "75%", "--length": "25%" });
});

test("a viral score has one colour per label, from green (excellent) to red (low)", async () => {
  const { getViralColor } = await import("./clipDisplay.js");
  const { getScoreLabel } = await import("../../features/viral-score/combine.js");
  assert.equal(getScoreLabel(90), "Excellent");
  assert.equal(getViralColor(90), "#34d399");
  assert.equal(getViralColor(75), "#a3e635");
  assert.equal(getViralColor(69), "#fbbf24");
  assert.equal(getViralColor(50), "#fb923c");
  assert.equal(getViralColor(30), "#f87171");
  // every score with the same label has the same colour
  for (const [low, high] of [[88, 100], [75, 87], [60, 74], [45, 59], [0, 44]]) assert.equal(getViralColor(low), getViralColor(high));
});

test("clips are shown best viral score first, ties keep their clip detection order, and each gets a position", async () => {
  const { sortByViralScore } = await import("./clipDisplay.js");
  const clips = [
    { rank: 1, viral: { score: 80 } },
    { rank: 2, viral: { score: 85 } },
    { rank: 3, viral: { score: 80 } },
  ];
  const sorted = sortByViralScore(clips);
  assert.deepEqual(sorted.map((clip) => [clip.rank, clip.position]), [[2, 1], [1, 2], [3, 3]]);
  assert.deepEqual(clips.map((clip) => clip.rank), [1, 2, 3]); // the original list is not changed
});
