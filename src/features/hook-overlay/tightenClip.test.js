// Automatic tests for tightening a clip. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { buildJoinFilter, cutClip } from "./cutClip.js";
import { isFillerWord, planKeepRanges, remapWordsToTightClip } from "./tightenClip.js";

const w = (start, end, text) => ({ start, end, text });

test("isFillerWord knows um and uh, with punctuation or capitals, but not real words", () => {
  for (const text of ["um", "Um,", "UH", "uhh...", "Hmm"]) assert.equal(isFillerWord(text), true, text);
  for (const text of ["like", "you", "umbrella", "ah", "the"]) assert.equal(isFillerWord(text), false, text);
});

test("a long pause is cut down to a 0.3 second beat", () => {
  const words = [w(0, 1, "hello"), w(1.1, 2, "there"), w(5, 6, "again")];
  const { keep, removedSeconds } = planKeepRanges(words, 0, 6.1);
  // The gap 2 -> 5 is 3 s: keep 0.15 after "there" and 0.15 before "again".
  assert.deepEqual(keep, [{ start: 0, end: 2.15 }, { start: 4.85, end: 6.1 }]);
  assert.equal(removedSeconds, 2.7);
});

test("a normal short pause is left alone, so there is nothing to cut", () => {
  const words = [w(0, 1, "hello"), w(1.5, 2, "there"), w(2.4, 3, "friend")];
  assert.deepEqual(planKeepRanges(words, 0, 3.1), { keep: [{ start: 0, end: 3.1 }], removedSeconds: 0 });
});

test("a filler word is cut out even in a short gap, and its neighbours stay", () => {
  const words = [w(0, 1, "so"), w(1.1, 1.6, "um"), w(1.9, 3, "start"), w(3.1, 4, "early")];
  const { keep } = planKeepRanges(words, 0, 4);
  // The gap 1 -> 1.9 holds "um": it shrinks to a beat. Removed 0.6 s, kept 1 -> 1.15 and 1.75 -> 4.
  assert.deepEqual(keep, [{ start: 0, end: 1.15 }, { start: 1.75, end: 4 }]);
});

test("silence at the start and end of the clip is trimmed", () => {
  const words = [w(3, 4, "hello"), w(4.2, 5, "world")];
  const { keep } = planKeepRanges(words, 0, 9);
  assert.deepEqual(keep, [{ start: 2.85, end: 5.15 }]);
});

test("a clip with no words, or only fillers, is kept whole", () => {
  assert.deepEqual(planKeepRanges([], 0, 10).keep, [{ start: 0, end: 10 }]);
  assert.deepEqual(planKeepRanges([w(1, 2, "um")], 0, 10).keep, [{ start: 0, end: 10 }]);
});

test("only the words inside the clip count", () => {
  const words = [w(0, 1, "before"), w(50, 51, "inside"), w(51.2, 52, "clip"), w(90, 91, "after")];
  const { keep } = planKeepRanges(words, 50, 52.1);
  assert.deepEqual(keep, [{ start: 50, end: 52.1 }]);
});

test("the kept ranges are in order, never overlap, and stay inside the clip (random speech)", () => {
  let seed = 11;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const words = [];
  let time = 2;
  for (let i = 0; i < 300; i++) {
    const start = time + random() * 2;
    words.push(w(start, start + 0.1 + random() * 0.4, random() < 0.1 ? "um" : "word"));
    time = start + 0.5;
  }
  const { keep, removedSeconds } = planKeepRanges(words, 0, time + 3);
  assert.ok(removedSeconds > 0);
  for (const [i, range] of keep.entries()) {
    assert.ok(range.end > range.start && range.start >= 0 && range.end <= time + 3);
    if (i > 0) assert.ok(range.start >= keep[i - 1].end);
  }
});

test("remapWordsToTightClip subtracts what was cut before each word, and drops words in cuts", () => {
  const keep = [{ start: 10, end: 12 }, { start: 15, end: 17 }];
  const words = [w(10.5, 11, "a"), w(13, 13.5, "gone"), w(15.5, 16, "b")];
  assert.deepEqual(remapWordsToTightClip(words, keep), [w(0.5, 1, "a"), w(2.5, 3, "b")]);
});

test("buildJoinFilter trims, fades and joins every kept range", () => {
  const filter = buildJoinFilter([{ start: 10, end: 12 }, { start: 15, end: 17 }], 10);
  assert.match(filter, /\[0:v\]trim=start=0.000:end=2.000/);
  assert.match(filter, /\[0:a\]atrim=start=5.000:end=7.000/);
  assert.match(filter, /\[v0\]\[a0\]\[v1\]\[a1\]concat=n=2:v=1:a=1\[v\]\[a\]$/);
});

// A real FFmpeg run: 10 s with sound for 0-3 s and 6-10 s and silence between.
async function makeVideoJob(jobId) {
  const folder = getJobFolder(jobId);
  execFileSync("ffmpeg", [
    "-v", "error", "-y",
    "-f", "lavfi", "-i", "color=c=blue:s=160x90:r=10:d=10",
    "-f", "lavfi", "-i", "aevalsrc=if(between(t\\,3\\,6)\\,0\\,sin(2*PI*440*t)):s=16000:d=10",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", path.join(folder, "video.mp4"),
  ]);
  await writeJobJson(jobId, "job.json", { jobId, videoFileName: "video.mp4" });
  await writeJobJson(jobId, "clips.json", { clips: [{ rank: 1, start: 0, end: 10 }] });
  await writeJobJson(jobId, "transcript.json", {
    language: "en",
    segments: [],
    words: [w(0.5, 1, "hello"), w(2, 3, "world"), w(6.2, 7, "again")],
  });
}

const durationOf = (file) =>
  Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).toString().trim());

test("cutClip removes the silences from a real video and saves what it kept", async () => {
  await withTempJob(async (jobId) => {
    await makeVideoJob(jobId);
    const result = await cutClip(jobId, 1);

    // Three gaps are cut: 1.15 -> 1.85 (0.7 s), 3.15 -> 6.05 (2.9 s) and 7.15 -> 10 (2.85 s).
    // That is 6.45 s removed, about 3.55 s are left, in 3 kept pieces.
    assert.ok(Math.abs(result.removedSeconds - 6.45) < 0.01);
    const seconds = durationOf(path.join(getJobFolder(jobId), "clip-1.mp4"));
    assert.ok(Math.abs(seconds - 3.55) < 0.3, `the clip is ${seconds} s long`);
    assert.equal((await readJobJson(jobId, "clip-1-cuts.json")).keep.length, 3);
  });
});

test("TIGHTEN_CLIPS=off keeps the clip exactly as spoken", async () => {
  await withTempJob(async (jobId) => {
    await makeVideoJob(jobId);
    process.env.TIGHTEN_CLIPS = "off";
    try {
      const result = await cutClip(jobId, 1);
      assert.equal(result.removedSeconds, 0);
      assert.ok(Math.abs(durationOf(path.join(getJobFolder(jobId), "clip-1.mp4")) - 10) < 0.3);
    } finally {
      delete process.env.TIGHTEN_CLIPS;
    }
  });
});

test("an old job without word times is cut whole", async () => {
  await withTempJob(async (jobId) => {
    await makeVideoJob(jobId);
    await writeJobJson(jobId, "transcript.json", { language: "en", segments: [] });
    const result = await cutClip(jobId, 1);
    assert.equal(result.removedSeconds, 0);
    assert.ok(Math.abs(durationOf(path.join(getJobFolder(jobId), "clip-1.mp4")) - 10) < 0.3);
  });
});
