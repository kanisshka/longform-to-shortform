// Automatic tests for how clips are drawn. Run them with:  node --test
import assert from "node:assert/strict";
import { test } from "node:test";
import { getBandPosition, getScoreColor } from "./clipDisplay.js";

test("a clip's band starts and ends where the clip does, as shares of the video", () => {
  // A 120 second video: the clip from 30 s to 60 s starts a quarter of the way in and is a quarter long.
  assert.deepEqual(getBandPosition({ start: 30, end: 60 }, 120), { "--start": "25%", "--length": "25%" });
  assert.deepEqual(getBandPosition({ start: 10.4, end: 36.4 }, 306), { "--start": "3.4%", "--length": "8.5%" });
});

test("a clip at the very start or end of the video reaches the edge", () => {
  assert.deepEqual(getBandPosition({ start: 0, end: 30 }, 120), { "--start": "0%", "--length": "25%" });
  assert.deepEqual(getBandPosition({ start: 90, end: 120 }, 120), { "--start": "75%", "--length": "25%" });
});

test("scores go from red (weak) through yellow to green (strong)", () => {
  assert.equal(getScoreColor(5), "hsl(0 65% 62%)");
  assert.equal(getScoreColor(7.5), "hsl(60 65% 62%)");
  assert.equal(getScoreColor(10), "hsl(120 65% 62%)");
});

test("scores outside 5 to 10 get the nearest end colour", () => {
  assert.equal(getScoreColor(2), getScoreColor(5));
  assert.equal(getScoreColor(11), getScoreColor(10));
});

test("a viral score of 0 to 100 uses the same colours, so 50 is red and 100 is green", async () => {
  const { getViralColor } = await import("./clipDisplay.js");
  assert.equal(getViralColor(50), getScoreColor(5));
  assert.equal(getViralColor(75), getScoreColor(7.5));
  assert.equal(getViralColor(100), getScoreColor(10));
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
