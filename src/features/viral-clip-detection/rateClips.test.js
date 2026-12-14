// Automatic tests for scoring the clips (the full round of Step 6). Run them with:  node --test
// No AI is involved in this round, so these tests only need FFmpeg, like the Viral Score tests.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { computeViralScores } from "../viral-score/computeViralScores.js";
import { getJobFolder, readJobJson, writeJobJson } from "./jobStorage.js";
import { rateClips } from "./rateClips.js";
import { withTempJob } from "./withTempJob.js";

// A 90-second video with one steady tone and one transcript line per 10 seconds, five possible
// starts (one clip of 25 seconds each), and the hook scores the quick round saved for the
// openings it judged. `judgedHooks` maps a start to its hook; starts that are not in it were not judged.
async function prepareJob(jobId, judgedHooks) {
  execFileSync("ffmpeg", [
    "-v", "error",
    "-f", "lavfi", "-i", "sine=frequency=300:sample_rate=16000:duration=90",
    "-ac", "1", "-ar", "16000",
    path.join(getJobFolder(jobId), "audio.wav"),
  ]);
  await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: 90 });
  await writeJobJson(jobId, "transcript.json", {
    segments: Array.from({ length: 9 }, (_, index) => ({
      start: index * 10,
      end: index * 10 + 10,
      text: "Keep going every day and you will win in the end.",
    })),
  });

  const starts = [0, 10, 20, 30, 40];
  await writeJobJson(jobId, "candidates.json", {
    candidates: starts.map((start) => ({ start, end: start + 25, opening: `Opening at ${start}`, text: `Text at ${start}` })),
  });
  await writeJobJson(jobId, "openings.json", {
    openings: Object.entries(judgedHooks).map(([start, score]) => ({ start: Number(start), opening: `Opening at ${start}`, score })),
  });
}

test("scores the clips of every opening the quick round judged, and keeps each clip's hook", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, { 0: 9, 20: 8, 40: 10 }); // the quick round skipped the starts 10 and 30
    const { ratings } = await rateClips(jobId);

    assert.deepEqual(ratings.map(({ start, end, hook }) => ({ start, end, hook })), [
      { start: 0, end: 25, hook: 9 },
      { start: 20, end: 45, hook: 8 },
      { start: 40, end: 65, hook: 10 },
    ]);
    assert.deepEqual(await readJobJson(jobId, "ratings.json"), { ratings });
    for (const { viralScore } of ratings) {
      assert.ok(Number.isInteger(viralScore) && viralScore >= 0 && viralScore <= 100);
    }
  });
});

test("with the same measured signals, the clip with the better hook scores higher", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, { 0: 9, 20: 6, 40: 10 });
    const { ratings } = await rateClips(jobId);

    const scoreOf = (start) => ratings.find((rating) => rating.start === start).viralScore;
    assert.ok(scoreOf(40) > scoreOf(0)); // hook 10 against 9
    assert.ok(scoreOf(0) > scoreOf(20)); // hook 9 against 6
  });
});

test("the score a clip is chosen by is the number the page shows for it", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, { 0: 9, 20: 8, 40: 10 });
    const { ratings } = await rateClips(jobId);

    // What clip detection saves for its top clips: the rated clips, with a rank.
    const clips = ratings.map(({ start, end, hook }, index) => ({ rank: index + 1, start, end, hook }));
    await writeJobJson(jobId, "clips.json", { durationSeconds: 90, clips });
    const viral = await computeViralScores(jobId);

    assert.deepEqual(
      viral.clips.map((clip) => clip.score),
      ratings.map((rating) => rating.viralScore),
    );
  });
});

test("a hook score that simple rules gave (the AI was not available) is marked, all the way to the page's analysis", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, { 0: 9, 20: 8 });
    // The quick round marks the openings the simple rules scored with by: "rules" (see rateOpenings.js).
    await writeJobJson(jobId, "openings.json", {
      openings: [
        { start: 0, opening: "Opening at 0", score: 6, by: "rules" },
        { start: 20, opening: "Opening at 20", score: 4, by: "rules" },
      ],
    });
    const { ratings } = await rateClips(jobId);

    assert.deepEqual(ratings.map(({ start, hook, hookBy }) => ({ start, hook, hookBy })), [
      { start: 0, hook: 6, hookBy: "rules" },
      { start: 20, hook: 4, hookBy: "rules" },
    ]);

    // Clip detection keeps these fields on its top clips, and the viral score analysis passes the mark on.
    const clips = ratings.map((rating, index) => ({ rank: index + 1, ...rating }));
    await writeJobJson(jobId, "clips.json", { durationSeconds: 90, clips });
    const viral = await computeViralScores(jobId);
    assert.ok(viral.clips.every((clip) => clip.ai.by === "rules"));
  });
});

test("a hook score the AI gave has no mark", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, { 0: 9, 20: 8 });
    const { ratings } = await rateClips(jobId);
    assert.ok(ratings.every((rating) => !("hookBy" in rating)));

    const clips = ratings.map((rating, index) => ({ rank: index + 1, ...rating }));
    await writeJobJson(jobId, "clips.json", { durationSeconds: 90, clips });
    const viral = await computeViralScores(jobId);
    assert.ok(viral.clips.every((clip) => !("by" in clip.ai)));
  });
});

test("reports its progress after each clip", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId, { 0: 9, 20: 8, 40: 10 });
    const progress = [];
    await rateClips(jobId, { onProgress: (state) => progress.push(state) });

    assert.deepEqual(progress, [
      { done: 1, total: 3 },
      { done: 2, total: 3 },
      { done: 3, total: 3 },
    ]);
  });
});
