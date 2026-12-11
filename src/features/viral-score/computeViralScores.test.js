// Automatic tests for scoring the clips of a whole video. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { addViralScores, analyzeClips, computeViralScores } from "./computeViralScores.js";

// A 20-second audio file: silent for the first 4 seconds, then a tone. And the files clip detection would have saved.
async function prepareJob(jobId) {
  execFileSync("ffmpeg", [
    "-v", "error",
    "-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono:d=4",
    "-f", "lavfi", "-i", "sine=frequency=300:sample_rate=16000:duration=16",
    "-filter_complex", "[0][1]concat=n=2:v=0:a=1",
    "-ac", "1", "-ar", "16000",
    path.join(getJobFolder(jobId), "audio.wav"),
  ]);
  await writeJobJson(jobId, "audio.json", { audioFileName: "audio.wav", durationSeconds: 20 });
  await writeJobJson(jobId, "transcript.json", {
    segments: [
      { start: 0, end: 10, text: "Why do most people quit early? Because it is hard." },
      { start: 10, end: 20, text: "Keep going every day and you will win in the end." },
    ],
  });
  await writeJobJson(jobId, "clips.json", {
    durationSeconds: 20,
    clips: [
      { rank: 1, start: 0, end: 10, hook: 9, standalone: 8, value: 8, ending: 7, score: 8, title: "Quiet start" },
      { rank: 2, start: 10, end: 20, hook: 7, standalone: 7, value: 7, ending: 7, score: 7, title: "Steady tone" },
    ],
  });
}

test("scores every clip, saves viral-score.json, and sees the silent start of clip 1", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const { clips } = await computeViralScores(jobId);

    assert.deepEqual(await readJobJson(jobId, "viral-score.json"), { clips });
    assert.deepEqual(clips.map((clip) => clip.rank), [1, 2]);

    const [first, second] = clips;
    const deadAir = (clip) => clip.signals.find((signal) => signal.key === "deadAir");
    assert.equal(deadAir(first).score, 0); // clip 1 is silent for 4 of its 10 seconds
    assert.match(deadAir(first).note, /starts with 4\.0 s of silence/);
    assert.equal(deadAir(second).score, 100);
    assert.equal(first.ai.hook, 9);
    for (const clip of clips) {
      assert.ok(Number.isInteger(clip.score) && clip.score >= 0 && clip.score <= 100);
      assert.deepEqual(clip.signals.map((signal) => signal.key), ["length", "pace", "energy", "deadAir", "curiosity"]);
    }
  });
});

test("a question in the first sentence is noticed", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const { clips } = await computeViralScores(jobId);
    const curiosity = (clip) => clip.signals.find((signal) => signal.key === "curiosity");
    assert.match(curiosity(clips[0]).detail, /a question/);
    assert.ok(curiosity(clips[0]).score > curiosity(clips[1]).score);
  });
});

test("clips from the newer clip detection only have a hook, and that is the AI's whole part", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    // No standalone, value, ending or combined score: since 2026-12-10 the AI only judges the opening.
    await writeJobJson(jobId, "clips.json", {
      durationSeconds: 20,
      clips: [
        { rank: 1, start: 0, end: 10, hook: 9, viralScore: 80, title: "Quiet start" },
        { rank: 2, start: 10, end: 20, hook: 5, viralScore: 70, title: "Steady tone" },
      ],
    });
    const { clips } = await computeViralScores(jobId);
    const stored = await readJobJson(jobId, "viral-score.json");

    assert.deepEqual(clips[0].ai, { score: 89, hook: 9 }); // (9 - 1) / 9 of the way up the scale
    assert.deepEqual(clips[1].ai, { score: 44, hook: 5 });
    assert.deepEqual(stored, { clips });
    for (const clip of clips) assert.ok(Number.isInteger(clip.score) && clip.score >= 0 && clip.score <= 100);
  });
});

test("analyzeClips analyzes any list of clips in order, without saving anything", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    const progress = [];
    const analyzed = await analyzeClips(
      jobId,
      [
        { start: 10, end: 20, hook: 7 },
        { start: 0, end: 10, hook: 9 },
      ],
      { onProgress: (state) => progress.push(state) },
    );

    assert.equal(analyzed.length, 2);
    assert.equal(analyzed[1].signals.find((signal) => signal.key === "deadAir").score, 0); // the silent start is the 0-10 clip
    assert.deepEqual(progress, [
      { done: 1, total: 2 },
      { done: 2, total: 2 },
    ]);
    assert.equal(await readJobJsonIfExists(jobId, "viral-score.json"), null);
  });
});

test("addViralScores puts each score next to its clip, and leaves clips without one alone", () => {
  const clipsResult = { durationSeconds: 20, clips: [{ rank: 1 }, { rank: 2 }] };
  const merged = addViralScores(clipsResult, { clips: [{ rank: 2, score: 70 }] });
  assert.equal(merged.durationSeconds, 20);
  assert.equal(merged.clips[0].viral, undefined);
  assert.deepEqual(merged.clips[1].viral, { rank: 2, score: 70 });
});
