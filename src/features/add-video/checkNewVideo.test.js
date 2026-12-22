// Automatic tests for the checks a new video must pass. They need FFmpeg; a fake Groq stands in for the real one. Run with: node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";
import { getJobFolder, jobFileExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { withFakeGroq } from "../viral-clip-detection/withFakeGroq.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { checkNewVideo, NO_VOICE, RejectedVideo } from "./checkNewVideo.js";
import { lengthProblem } from "./videoRules.js";

// A tiny video of `seconds`, with a steady tone as its sound (or with no sound at all).
async function addVideo(jobId, seconds, { sound = true } = {}) {
  execFileSync("ffmpeg", [
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `color=c=black:s=64x64:r=5:d=${seconds}`,
    ...(sound ? ["-f", "lavfi", "-i", `sine=f=300:d=${seconds}`, "-c:a", "aac"] : []),
    "-c:v", "libx264", "-pix_fmt", "yuv420p",
    path.join(getJobFolder(jobId), "video.mp4"),
  ]);
  await writeJobJson(jobId, "job.json", { jobId, videoFileName: "video.mp4", originalFileName: "talk.mp4" });
}

const rejected = (jobId, message, options) =>
  assert.rejects(checkNewVideo(jobId, options), (error) => error instanceof RejectedVideo && error.userFacing && message.test(error.message));

// What Groq's Whisper answers when it hears `text`, or nothing at all.
const heard = (text) => ({ body: { task: "transcribe", language: "English", duration: 30, text, segments: text ? [{ id: 0, start: 0, end: 5, text }] : [] } });
const SPEECH = "Today I want to show you how we make short videos from long ones.";

test("a video under 1 minute or over 2 hours is refused, and the reason says so", () => {
  assert.match(lengthProblem(59), /shorter than 1 minute/);
  assert.equal(lengthProblem(60), null);
  assert.equal(lengthProblem(59.7), null); // what a player shows as 1:00
  assert.match(lengthProblem(7201), /longer than 2 hours/);
  assert.equal(lengthProblem(NaN), null); // not known yet
});

test("a short video, and one without sound, are refused and deleted", async () => {
  await withTempJob(async (jobId) => {
    await addVideo(jobId, 30);
    await rejected(jobId, /shorter than 1 minute/);
    assert.equal(await jobFileExists(jobId, "video.mp4"), false);
  });
  await withTempJob(async (jobId) => {
    await addVideo(jobId, 70, { sound: false });
    await rejected(jobId, /no sound/);
  });
});

test("speech in the first sample is enough: the video is accepted after listening to 30 seconds of it", async () => {
  await withTempJob(async (jobId) => {
    await addVideo(jobId, 200);
    await withFakeGroq([heard(SPEECH)], async (requests) => {
      await checkNewVideo(jobId);
      assert.equal(requests.length, 1);
    });
    assert.equal(await jobFileExists(jobId, "audio.json"), true); // kept for finding the clips
  });
});

test("when nothing is heard in the samples or in the whole video, it is refused as having no voice", async () => {
  await withTempJob(async (jobId) => {
    await addVideo(jobId, 200);
    await withFakeGroq([heard("")], async (requests) => {
      await rejected(jobId, /^No voice detected/);
      assert.equal(requests.length, 4); // three samples, then the whole video
    });
    assert.equal(await jobFileExists(jobId, "video.mp4"), false);
    assert.match(NO_VOICE, /No voice detected/);
  });
});

test("speech that only the whole video shows still gets the video accepted", async () => {
  await withTempJob(async (jobId) => {
    await addVideo(jobId, 200);
    await withFakeGroq((request, number) => heard(number <= 3 ? "" : SPEECH), async () => {
      await checkNewVideo(jobId);
    });
    assert.equal(await jobFileExists(jobId, "transcript.json"), true);
  });
});

test("when the speech service cannot be asked, the video is accepted and checked later", async () => {
  await withTempJob(async (jobId) => {
    await addVideo(jobId, 70);
    await withFakeGroq([{ status: 429, headers: { "retry-after": "600" }, body: { error: { message: "rate limit" } } }], async () => {
      await checkNewVideo(jobId);
    });
    assert.equal(await jobFileExists(jobId, "video.mp4"), true);
  });
});
