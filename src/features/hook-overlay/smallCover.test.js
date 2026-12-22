import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { stat, utimes } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { getJobFolder } from "../viral-clip-detection/jobStorage.js";
import { withTempJob } from "../viral-clip-detection/withTempJob.js";
import { smallCoverFileName } from "./smallCover.js";

const run = promisify(execFile);
const widthOf = async (file) => Number((await run("ffprobe", ["-v", "error", "-show_entries", "stream=width", "-of", "csv=p=0", file])).stdout.trim());

test("a small copy of the cover is made once, and again when the cover changes", () =>
  withTempJob(async (jobId) => {
    const folder = getJobFolder(jobId);
    const cover = path.join(folder, "cover-1.jpg");
    await run("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=1080x1920", "-frames:v", "1", cover]);

    assert.equal(await smallCoverFileName(jobId, 1, 240), "cover-1-240.jpg");
    const small = path.join(folder, "cover-1-240.jpg");
    assert.equal(await widthOf(small), 240);
    assert.ok((await stat(small)).size < (await stat(cover)).size);

    const firstMade = (await stat(small)).mtimeMs;
    await smallCoverFileName(jobId, 1, 240);
    assert.equal((await stat(small)).mtimeMs, firstMade); // not made again

    const later = new Date(Date.now() + 60_000);
    await utimes(cover, later, later); // the short was made again, so its cover is newer
    await smallCoverFileName(jobId, 1, 240);
    assert.notEqual((await stat(small)).mtimeMs, firstMade);
  }));

test("an unknown size, or a cover that cannot be copied, gives the full cover", (t) =>
  withTempJob(async (jobId) => {
    t.mock.method(console, "error", () => {}); // the "could not be made" note is expected here
    assert.equal(await smallCoverFileName(jobId, 1, 999), "cover-1.jpg");
    assert.equal(await smallCoverFileName(jobId, 1, NaN), "cover-1.jpg");
    assert.equal(await smallCoverFileName(jobId, 2, 240), "cover-2.jpg"); // there is no cover-2.jpg
  }));
