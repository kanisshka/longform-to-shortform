// Automatic tests for cutting a clip. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { cutClip } from "./cutClip.js";

// Makes a 10-second test video (moving picture + a tone) and the files clip detection would have saved.
async function prepareJob(jobId) {
  const videoPath = path.join(getJobFolder(jobId), "video.mp4");
  execFileSync("ffmpeg", [
    "-v", "error",
    "-f", "lavfi", "-i", "testsrc=size=320x240:rate=25:duration=10",
    "-f", "lavfi", "-i", "sine=frequency=440:duration=10",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac",
    videoPath,
  ]);
  await writeJobJson(jobId, "job.json", { videoFileName: "video.mp4" });
  await writeJobJson(jobId, "clips.json", {
    durationSeconds: 10,
    clips: [{ rank: 1, start: 3, end: 7, title: "Test" }],
  });
}

function probe(filePath) {
  const output = execFileSync("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration:stream=codec_type,width,height",
    "-of", "json",
    filePath,
  ]);
  return JSON.parse(output);
}

test("cuts a clip that is as long as the clip's times say, with picture and sound", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);

    const result = await cutClip(jobId, 1);

    assert.equal(result.clipFileName, "clip-1.mp4");
    const info = probe(path.join(getJobFolder(jobId), result.clipFileName));
    assert.ok(Math.abs(Number(info.format.duration) - 4) < 0.15, `length was ${info.format.duration}`);
    const types = info.streams.map((stream) => stream.codec_type).sort();
    assert.deepEqual(types, ["audio", "video"]);
    assert.equal(info.streams.find((s) => s.codec_type === "video").width, 320);
  });
});

test("cutting again replaces the file instead of failing", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    await cutClip(jobId, 1);
    await cutClip(jobId, 1);
  });
});

test("says so when the clip number does not exist", async () => {
  await withTempJob(async (jobId) => {
    await prepareJob(jobId);
    await assert.rejects(cutClip(jobId, 9), /no clip number 9/);
  });
});
