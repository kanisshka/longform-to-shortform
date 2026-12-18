// Automatic tests for the final short (vertical video + hook): the order of the steps, reuse of finished work,
// switching the hook, and a real drawing of the hook on a vertical video. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { overlayHook } from "../hook-overlay/overlayHook.js";
import { getJobFolder, jobFileExists, readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { beginFinalShort, describeFinalShort, runFinalShort } from "./runFinalShort.js";

// Steps that only write their output file. `calls` records what ran.
function fakeSteps(calls, { failAt } = {}) {
  const step = (stage, output) => ({
    stage,
    output: (rank) => output.replace("N", rank),
    run: async (jobId, rank) => {
      calls.push(stage);
      if (stage === failAt) throw new Error(`${stage} broke`);
      await writeFile(path.join(getJobFolder(jobId), output.replace("N", rank)), "{}");
    },
  });
  return [
    step("cutting", "clip-N.mp4"),
    step("detecting", "reframe-N.json"),
    step("rendering", "reframe-N.mp4"),
    step("writing", "hook-N.json"),
    step("overlaying", "final-N.mp4"),
  ];
}

test("runs all five steps in order and ends as done", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    await beginFinalShort(jobId, 1);
    await runFinalShort(jobId, 1, fakeSteps(calls));
    assert.deepEqual(calls, ["cutting", "detecting", "rendering", "writing", "overlaying"]);
    assert.equal((await describeFinalShort(jobId, 1)).ready, true);
  });
});

test("work done for the hook overlay or the reframe is reused, not done again", async () => {
  await withTempJob(async (jobId) => {
    for (const name of ["clip-1.mp4", "reframe-1.json", "reframe-1.mp4", "hook-1.json"]) {
      await writeFile(path.join(getJobFolder(jobId), name), "{}");
    }
    const calls = [];
    await runFinalShort(jobId, 1, fakeSteps(calls));
    assert.deepEqual(calls, ["overlaying"]); // only the hook still has to be drawn on the vertical video
  });
});

test("a failing step names its stage, and Try again continues from there", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    await runFinalShort(jobId, 1, fakeSteps(calls, { failAt: "writing" }));
    const failed = (await describeFinalShort(jobId, 1)).status;
    assert.deepEqual([failed.state, failed.stage, failed.error], ["failed", "writing", "We couldn't save your video. Please try again."]);

    calls.length = 0;
    await runFinalShort(jobId, 1, fakeSteps(calls));
    assert.deepEqual(calls, ["writing", "overlaying"]);
  });
});

test("choosing another hook removes every video with the old hook on it, and keeps the vertical video", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "hook-1.json", { hooks: ["One", "Two", "Three"], chosen: 0 });
    for (const name of ["hook-1.mp4", "final-1.mp4", "reframe-1.mp4"]) {
      await writeFile(path.join(getJobFolder(jobId), name), "x");
    }

    assert.equal(await beginFinalShort(jobId, 1, 1), true);
    assert.equal((await readJobJson(jobId, "hook-1.json")).chosen, 1);
    assert.equal(await jobFileExists(jobId, "hook-1.mp4"), false);
    assert.equal(await jobFileExists(jobId, "final-1.mp4"), false);
    assert.equal(await jobFileExists(jobId, "reframe-1.mp4"), true); // the expensive part is kept
  });
});

test("a hook that does not exist is refused", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "hook-1.json", { hooks: ["One"], chosen: 0 });
    await assert.rejects(beginFinalShort(jobId, 1, 3), /does not exist/);
  });
});


// How many pixels of two frames differ clearly (the subtitle filter converts colours, so a plain area can shift by a hair: not counted).
function changedPixels(fileA, fileB, second) {
  const raw = (file) => execFileSync("ffmpeg", ["-v", "error", "-ss", String(second), "-i", file, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], { maxBuffer: 50_000_000 });
  const a = raw(fileA);
  const b = raw(fileB);
  let changed = 0;
  for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 60) changed++;
  return changed;
}

test("the hook can be drawn on a vertical video and saved under another name", async () => {
  await withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    execFileSync("ffmpeg", [
      "-v", "error",
      "-f", "lavfi", "-i", "color=c=blue:size=360x640:rate=25:duration=5",
      "-f", "lavfi", "-i", "sine=frequency=440:duration=5",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
      path.join(folder, "reframe-1.mp4"),
    ]);
    await writeJobJson(jobId, "hook-1.json", { hooks: ["Most people quit too early"], chosen: 0 });

    await overlayHook(jobId, 1, { sourceFileName: "reframe-1.mp4", outputFileName: "final-1.mp4" });

    const [final, plain] = [path.join(folder, "final-1.mp4"), path.join(folder, "reframe-1.mp4")];
    assert.ok(changedPixels(final, plain, 1) > 300, "the hook should be on screen at 1 s");
    assert.equal(changedPixels(final, plain, 4), 0); // gone by 4 s
    assert.equal(await jobFileExists(jobId, "hook-1.mp4"), false); // the plain-clip version was not made
  });
});
