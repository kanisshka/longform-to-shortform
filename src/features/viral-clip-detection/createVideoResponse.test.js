// Automatic tests for sending the video to the player. Run them with:  node --test
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { createVideoResponse, parseByteRange } from "./createVideoResponse.js";
import { getJobFolder, writeJobJson } from "./jobStorage.js";
import { withTempJob } from "./withTempJob.js";

test("reads the three kinds of byte range", () => {
  assert.deepEqual(parseByteRange("bytes=0-99", 1000), { start: 0, end: 99 });
  assert.deepEqual(parseByteRange("bytes=500-", 1000), { start: 500, end: 999 }); // to the end
  assert.deepEqual(parseByteRange("bytes=-200", 1000), { start: 800, end: 999 }); // the last 200 bytes
});

test("a range that runs past the end is cut at the end", () => {
  assert.deepEqual(parseByteRange("bytes=900-5000", 1000), { start: 900, end: 999 });
  assert.deepEqual(parseByteRange("bytes=-5000", 1000), { start: 0, end: 999 });
});

test("a range that starts outside the file can't be satisfied", () => {
  assert.deepEqual(parseByteRange("bytes=1000-", 1000), { unsatisfiable: true });
  assert.deepEqual(parseByteRange("bytes=2000-3000", 1000), { unsatisfiable: true });
  assert.deepEqual(parseByteRange("bytes=-0", 1000), { unsatisfiable: true });
});

test("no usable range means send the whole file", () => {
  assert.equal(parseByteRange(null, 1000), null);
  assert.equal(parseByteRange("", 1000), null);
  assert.equal(parseByteRange("bytes=-", 1000), null);
  assert.equal(parseByteRange("bytes=abc", 1000), null);
  assert.equal(parseByteRange("bytes=0-99,200-299", 1000), null); // several ranges: not supported
});

// A job with a 100 byte "video" whose bytes are 0, 1, 2, ... 99.
async function withFakeVideo(runTest) {
  await withTempJob(async (jobId) => {
    await writeJobJson(jobId, "job.json", { jobId, originalFileName: "talk.mp4", videoFileName: "video.mp4" });
    await writeFile(path.join(getJobFolder(jobId), "video.mp4"), Uint8Array.from({ length: 100 }, (_, index) => index));
    await runTest(jobId);
  });
}

async function bytesOf(response) {
  return [...new Uint8Array(await response.arrayBuffer())];
}

test("sends the whole video when no range is asked for", async () => {
  await withFakeVideo(async (jobId) => {
    const response = await createVideoResponse(jobId, null);

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("content-type"), "video/mp4");
    assert.equal(response.headers.get("accept-ranges"), "bytes");
    assert.equal(response.headers.get("content-length"), "100");
    assert.deepEqual(await bytesOf(response), Array.from({ length: 100 }, (_, index) => index));
  });
});

test("sends only the asked-for piece, and says which piece it is", async () => {
  await withFakeVideo(async (jobId) => {
    const response = await createVideoResponse(jobId, "bytes=10-19");

    assert.equal(response.status, 206);
    assert.equal(response.headers.get("content-range"), "bytes 10-19/100");
    assert.equal(response.headers.get("content-length"), "10");
    assert.deepEqual(await bytesOf(response), [10, 11, 12, 13, 14, 15, 16, 17, 18, 19]);

    const lastPiece = await createVideoResponse(jobId, "bytes=95-");
    assert.equal(lastPiece.headers.get("content-range"), "bytes 95-99/100");
    assert.deepEqual(await bytesOf(lastPiece), [95, 96, 97, 98, 99]);
  });
});

test("answers 416 when the range is outside the video", async () => {
  await withFakeVideo(async (jobId) => {
    const response = await createVideoResponse(jobId, "bytes=500-");

    assert.equal(response.status, 416);
    assert.equal(response.headers.get("content-range"), "bytes */100");
  });
});

test("there is nothing to send for a video that doesn't exist", async () => {
  assert.equal(await createVideoResponse(randomUUID(), null), null);
  assert.equal(await createVideoResponse("../../etc", null), null); // not even a valid job id
});
