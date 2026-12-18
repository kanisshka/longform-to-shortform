// Automatic tests for making a clip's hook video: the order of the steps, the saved status,
// "Try again" skipping finished work, and switching to another hook. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, jobFileExists, readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { beginHookOverlay, clipExists, describeHook, runHookOverlay } from "./runHookOverlay.js";

// Steps that only write their output file, so no FFmpeg or AI is needed. `calls` records what ran.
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
  return [step("cutting", "clip-N.mp4"), step("writing", "hook-N.json"), step("overlaying", "hook-N.mp4")];
}

test("runs the steps in order and ends as done", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    await beginHookOverlay(jobId, 1);
    await runHookOverlay(jobId, 1, fakeSteps(calls));

    assert.deepEqual(calls, ["cutting", "writing", "overlaying"]);
    const hook = await describeHook(jobId, 1);
    assert.equal(hook.status.state, "done");
    assert.equal(hook.ready, true);
  });
});

test("a failing step stops the run, names the stage, and Try again skips the finished steps", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    await runHookOverlay(jobId, 1, fakeSteps(calls, { failAt: "writing" }));

    const failed = (await describeHook(jobId, 1)).status;
    assert.equal(failed.state, "failed");
    assert.equal(failed.stage, "writing");
    assert.equal(failed.error, "We couldn't save your video. Please try again.");
    assert.deepEqual(calls, ["cutting", "writing"]); // the last step never ran

    calls.length = 0;
    await runHookOverlay(jobId, 1, fakeSteps(calls)); // the AI works now
    assert.deepEqual(calls, ["writing", "overlaying"]); // the clip was not cut again
    assert.equal((await describeHook(jobId, 1)).status.state, "done");
  });
});

test("a clip that is already being made is not started a second time", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await beginHookOverlay(jobId, 1), true);
    assert.equal(await beginHookOverlay(jobId, 1), false);
    assert.equal(await beginHookOverlay(jobId, 2), true); // another clip is independent
  });
});

test("choosing another hook saves it and removes the old hook video", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "hook-1.json", { hooks: ["One", "Two", "Three"], chosen: 0 });
    await writeFile(path.join(getJobFolder(jobId), "hook-1.mp4"), "old");

    assert.equal(await beginHookOverlay(jobId, 1, 2), true);
    assert.equal((await readJobJson(jobId, "hook-1.json")).chosen, 2);
    assert.equal(await jobFileExists(jobId, "hook-1.mp4"), false);
  });
});

test("choosing a hook that does not exist is refused and nothing starts", async () => {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "hook-1.json", { hooks: ["One", "Two"], chosen: 0 });
    await assert.rejects(beginHookOverlay(jobId, 1, 5), /does not exist/);
    await assert.rejects(beginHookOverlay(jobId, 1, -1), /does not exist/);
    assert.equal((await describeHook(jobId, 1)).status.state, "idle");
  });
});

test("clipExists only accepts numbers that are in clips.json", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await clipExists(jobId, 1), false); // clip detection has not finished
    await writeJobJson(jobId, "clips.json", { clips: [{ rank: 1 }, { rank: 2 }] });
    assert.equal(await clipExists(jobId, 2), true);
    assert.equal(await clipExists(jobId, 3), false);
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

test("the real overlay step draws the hook, including characters that are special to FFmpeg", async () => {
  await withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    execFileSync("ffmpeg", [
      "-v", "error",
      "-f", "lavfi", "-i", "color=c=blue:size=320x240:rate=25:duration=5",
      "-f", "lavfi", "-i", "sine=frequency=440:duration=5",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
      path.join(folder, "clip-1.mp4"),
    ]);
    await writeJobJson(jobId, "hook-1.json", { hooks: [`It's 100%: "this" \\ that`], chosen: 0 });

    const { overlayHook } = await import("./overlayHook.js");
    await overlayHook(jobId, 1);

    // The picture at 1 s (hook on screen) must differ from the plain clip, and at 4 s (hook gone) must be the same.
    const [hooked, plain] = [path.join(folder, "hook-1.mp4"), path.join(folder, "clip-1.mp4")];
    assert.ok(changedPixels(hooked, plain, 1) > 300, "the hook should be on screen at 1 s");
    assert.equal(changedPixels(hooked, plain, 4), 0);
  });
});
