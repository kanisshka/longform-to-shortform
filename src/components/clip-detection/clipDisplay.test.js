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

test("every score gets one recommendation, and dark text reads clearly on each colour", async () => {
  const { getRecommendation, SCORE_TIERS } = await import("../../features/viral-score/combine.js");
  assert.deepEqual([90, 75, 70, 68, 67, 20].map((score) => getRecommendation(score).name), ["Best", "Best", "Better", "Better", "Good", "Good"]);

  // Contrast as web accessibility measures it (WCAG): at least 7 to 1 is the strictest level.
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const { name, color } of SCORE_TIERS) {
    const contrast = (luminance(color) + 0.05) / (luminance("#141413") + 0.05);
    assert.ok(contrast >= 7, `${name}: ${contrast.toFixed(1)} to 1`);
  }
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
