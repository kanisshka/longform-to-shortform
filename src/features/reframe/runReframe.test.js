// Automatic tests for making a clip's vertical video: step order, status, "Try again", and a real render. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { renderReframe } from "./renderReframe.js";
import { beginReframe, describeReframe, runReframe } from "./runReframe.js";

// Steps that only write their output file, so no FFmpeg or face model is needed.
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
  return [step("cutting", "clip-N.mp4"), step("detecting", "reframe-N.json"), step("rendering", "reframe-N.mp4")];
}

test("runs the steps in order and ends as done", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    await beginReframe(jobId, 1);
    await runReframe(jobId, 1, fakeSteps(calls));
    assert.deepEqual(calls, ["cutting", "detecting", "rendering"]);
    const result = await describeReframe(jobId, 1);
    assert.equal(result.status.state, "done");
    assert.equal(result.ready, true);
  });
});

test("a failing step names its stage, and Try again skips the finished steps", async () => {
  await withTempJob(async (jobId) => {
    const calls = [];
    await runReframe(jobId, 1, fakeSteps(calls, { failAt: "detecting" }));
    const failed = (await describeReframe(jobId, 1)).status;
    assert.deepEqual([failed.state, failed.stage, failed.error], ["failed", "detecting", "Something went wrong on our side. Please try again."]); // an unplanned message is never shown as it is

    calls.length = 0;
    await runReframe(jobId, 1, fakeSteps(calls));
    assert.deepEqual(calls, ["detecting", "rendering"]); // not cut again
  });
});

test("a clip that is already being made is not started twice, and a clip cut for the hook is not cut again", async () => {
  await withTempJob(async (jobId) => {
    assert.equal(await beginReframe(jobId, 1), true);
    assert.equal(await beginReframe(jobId, 1), false);
    assert.equal(await beginReframe(jobId, 2), true);

    await writeFile(path.join(getJobFolder(jobId), "clip-3.mp4"), "already cut");
    const calls = [];
    await runReframe(jobId, 3, fakeSteps(calls));
    assert.deepEqual(calls, ["detecting", "rendering"]);
  });
});

// The red half of the picture is on the left and the blue half on the right.
// A window that starts on the left and slides right must show red first and blue at the end.
test("the real render makes a 720x1280 video whose window moves along the plan", async () => {
  await withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    execFileSync("ffmpeg", [
      "-v", "error",
      "-f", "lavfi", "-i", "color=c=red:s=160x240:r=25:d=3",
      "-f", "lavfi", "-i", "color=c=blue:s=160x240:r=25:d=3",
      "-f", "lavfi", "-i", "sine=frequency=440:duration=3",
      "-filter_complex", "[0][1]hstack",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest",
      path.join(folder, "clip-1.mp4"),
    ]);
    await writeJobJson(jobId, "reframe-1.json", {
      mode: "tracked",
      crop: { width: 134, height: 240 },
      keyframes: [{ t: 0, x: 0, y: 0 }, { t: 1, x: 0, y: 0 }, { t: 1.2, x: 186, y: 0 }, { t: 3, x: 186, y: 0 }],
    });

    await renderReframe(jobId, 1);

    const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "json", path.join(folder, "reframe-1.mp4")]));
    const video = info.streams.find((s) => s.codec_type === "video");
    assert.deepEqual([video.width, video.height], [720, 1280]);
    assert.ok(info.streams.some((s) => s.codec_type === "audio"));

    const colourAt = (second) => [...execFileSync("ffmpeg", ["-v", "error", "-ss", String(second), "-i", path.join(folder, "reframe-1.mp4"), "-frames:v", "1", "-vf", "scale=1:1", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"])];
    const [r1, , b1] = colourAt(0.3);
    assert.ok(r1 > 200 && b1 < 60, `expected red at the start, got ${r1},${b1}`);
    const [r2, , b2] = colourAt(2.5);
    assert.ok(b2 > 200 && r2 < 60, `expected blue at the end, got ${r2},${b2}`);
  });
});

test("with no face to follow, the window stays in one place", async () => {
  await withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "color=c=green:s=320x240:r=25:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p", path.join(folder, "clip-1.mp4")]);
    await writeJobJson(jobId, "reframe-1.json", { mode: "centered", crop: { width: 134, height: 240 }, keyframes: [{ t: 0, x: 92, y: 0 }] });
    await renderReframe(jobId, 1);
    const size = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", path.join(folder, "reframe-1.mp4")]).toString().trim();
    assert.equal(size, "720,1280");
  });
});

// Red on the left, blue on the right, as two people would be. The top box starts on the left one, then they swap.
test("the real render stacks two boxes, and swaps them when the speaker changes", async () => {
  await withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    execFileSync("ffmpeg", [
      "-v", "error",
      "-f", "lavfi", "-i", "color=c=red:s=320x360:r=25:d=4",
      "-f", "lavfi", "-i", "color=c=blue:s=320x360:r=25:d=4",
      "-filter_complex", "[0][1]hstack",
      "-c:v", "libx264", "-pix_fmt", "yuv420p",
      path.join(folder, "clip-1.mp4"),
    ]);
    const red = { box: { x: 20, y: 40, width: 270, height: 240 } };
    const blue = { box: { x: 350, y: 40, width: 270, height: 240 } };
    await writeJobJson(jobId, "reframe-1.json", {
      mode: "tracked",
      crop: { width: 202, height: 360 },
      keyframes: [{ t: 0, x: 0, y: 0 }],
      fitSegments: [],
      splitSegments: [{ start: 0, end: 2, top: red, bottom: blue }, { start: 2, end: 4, top: blue, bottom: red }],
    });

    await renderReframe(jobId, 1);

    // One pixel for the top half and one for the bottom half of the picture at `second`, as "red" or "blue".
    const halvesAt = (second) => {
      const pixels = execFileSync("ffmpeg", ["-v", "error", "-ss", String(second), "-i", path.join(folder, "reframe-1.mp4"), "-frames:v", "1", "-vf", "scale=1:2:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
      return [0, 3].map((at) => (pixels[at] > pixels[at + 2] ? "red" : "blue"));
    };
    assert.deepEqual(halvesAt(1), ["red", "blue"]);
    assert.deepEqual(halvesAt(3), ["blue", "red"]);
  });
});

// The app's FFmpeg freezes when a "crop" is resized while the video is made, so each box size must have boxes of its own.
test("boxes of two sizes each get their own pair, and no command ever resizes a box", async () => {
  await withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    execFileSync("ffmpeg", [
      "-v", "error",
      "-f", "lavfi", "-i", "color=c=red:s=320x360:r=25:d=3",
      "-f", "lavfi", "-i", "color=c=blue:s=320x360:r=25:d=3",
      "-filter_complex", "[0][1]hstack",
      "-c:v", "libx264", "-pix_fmt", "yuv420p",
      path.join(folder, "clip-1.mp4"),
    ]);
    const small = (x) => ({ box: { x, y: 40, width: 270, height: 240 } });
    const big = (x) => ({ box: { x, y: 20, width: 306, height: 272 } });
    await writeJobJson(jobId, "reframe-1.json", {
      mode: "tracked",
      crop: { width: 202, height: 360 },
      keyframes: [{ t: 0, x: 0, y: 0 }],
      fitSegments: [],
      splitSegments: [
        { start: 0, end: 1, top: small(20), bottom: small(350) },
        { start: 1, end: 2, top: big(330), bottom: big(4) },
        { start: 2, end: 3, top: small(350), bottom: small(20) }, // the first size again, the other way round
      ],
    });

    await renderReframe(jobId, 1);

    const halvesAt = (second) => {
      const pixels = execFileSync("ffmpeg", ["-v", "error", "-ss", String(second), "-i", path.join(folder, "reframe-1.mp4"), "-frames:v", "1", "-vf", "scale=1:2:flags=area", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]);
      return [0, 3].map((at) => (pixels[at] > pixels[at + 2] ? "red" : "blue"));
    };
    assert.deepEqual(halvesAt(0.5), ["red", "blue"]);
    assert.deepEqual(halvesAt(1.5), ["blue", "red"]);
    assert.deepEqual(halvesAt(2.5), ["blue", "red"]);

    const commandFiles = (await readdir(folder)).filter((name) => /^reframe-1-(top|bottom).*\.cmd$/.test(name));
    assert.equal(commandFiles.length, 4); // top and bottom, for each of the two sizes
    for (const name of commandFiles) assert.doesNotMatch(await readFile(path.join(folder, name), "utf8"), / [wh] \d/);
  });
});

test("the filter graph lays the whole picture over the stretches with no speaker", async () => {
  const { buildFilterGraph } = await import("./renderReframe.js");
  const partial = buildFilterGraph({ trackedFilters: ["crop=720:1280"], fitSegments: [{ start: 1, end: 3 }, { start: 5, end: 6 }] });
  // On from the first picture of the stretch, off again on the first picture after it.
  assert.match(partial, /gte\(t,0\.999\)\*lt\(t,2\.999\)\+gte\(t,4\.999\)\*lt\(t,5\.999\)/);
  assert.match(partial, /\[out\]$/);
  const whole = buildFilterGraph({ trackedFilters: [], fitSegments: [{ start: 0, end: 5 }], wholeClipFit: true });
  assert.doesNotMatch(whole, /track/);
});
