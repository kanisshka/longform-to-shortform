// Automatic tests for making a video safely: a temporary name first, and one more try when FFmpeg freezes. Run them with:  node --test
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createReadStream } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { makeVideo } from "./makeVideo.js";

async function inTempFolder(work) {
  const folder = await mkdtemp(path.join(tmpdir(), "make-video-"));
  try {
    await work(folder);
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

const oneSecond = ["-v", "error", "-y", "-f", "lavfi", "-i", "color=c=green:s=64x64:r=10:d=1", "-c:v", "libx264", "-pix_fmt", "yuv420p"];

/*
  A stand-in for FFmpeg, run by Node: it behaves as `script` says, and gets the same last argument (the file to write).
  `say(n)` reports n finished pictures the way FFmpeg does, and `runs` counts how often it was started.
*/
async function fakeFfmpeg(folder, script) {
  await writeFile(
    path.join(folder, "fake.cjs"),
    `const fs = require("node:fs");
     fs.appendFileSync("runs.txt", "x");
     const runs = fs.readFileSync("runs.txt", "utf8").length;
     const output = process.argv.at(-1);
     const say = (n) => process.stdout.write("frame=" + n + "\\n");
     const freeze = () => setInterval(() => {}, 1000);
     ${script}`,
  );
  return { args: ["fake.cjs"], options: { cwd: folder, ffmpeg: process.execPath, stallMs: 1500 } };
}

const runsIn = async (folder) => (await readFile(path.join(folder, "runs.txt"), "utf8")).length;
const videosIn = async (folder) => (await readdir(folder)).filter((name) => name.endsWith(".mp4"));

test("a finished video gets its real name, and no temporary file is left", async () => {
  await inTempFolder(async (folder) => {
    await makeVideo(oneSecond, "video.mp4", { cwd: folder });
    assert.deepEqual(await videosIn(folder), ["video.mp4"]);
    const seconds = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path.join(folder, "video.mp4")]);
    assert.equal(Number(String(seconds).trim()), 1);
  });
});

test("when FFmpeg fails, no file is left and it is not tried again", async () => {
  await inTempFolder(async (folder) => {
    const { args, options } = await fakeFfmpeg(folder, `fs.writeFileSync(output, "half"); console.error("bad input"); process.exit(1);`);
    await assert.rejects(makeVideo(args, "video.mp4", options), /code 1: bad input/);
    assert.equal(await runsIn(folder), 1);
    assert.deepEqual(await videosIn(folder), []);
  });
});

test("a frozen FFmpeg is stopped and started once more", async () => {
  await inTempFolder(async (folder) => {
    const { args, options } = await fakeFfmpeg(folder, `fs.writeFileSync(output, "half"); say(1); if (runs === 1) freeze(); else fs.writeFileSync(output, "whole");`);
    await makeVideo(args, "video.mp4", options);
    assert.equal(await runsIn(folder), 2);
    assert.equal(await readFile(path.join(folder, "video.mp4"), "utf8"), "whole");
    assert.deepEqual(await videosIn(folder), ["video.mp4"]);
  });
});

// The real FFmpeg, waiting for pictures that never come: it runs and makes nothing, as a frozen one does.
test("an FFmpeg that freezes twice gives up, and leaves no file", async () => {
  await inTempFolder(async (folder) => {
    const waitForever = ["-v", "error", "-y", "-f", "rawvideo", "-video_size", "16x16", "-pixel_format", "rgb24", "-i", "pipe:0"];
    await assert.rejects(makeVideo(waitForever, "video.mp4", { cwd: folder, stallMs: 1000 }), { message: "FFmpeg froze and was stopped." });
    assert.deepEqual(await videosIn(folder), []);
  });
});

test("a slow FFmpeg that keeps moving is left alone, however long it takes", async () => {
  await inTempFolder(async (folder) => {
    // 3 seconds in all, twice the 1.5 seconds it may stand still
    const { args, options } = await fakeFfmpeg(folder, `let n = 0; setInterval(() => { say(++n); if (n === 15) { fs.writeFileSync(output, "whole"); process.exit(0); } }, 200);`);
    await makeVideo(args, "video.mp4", options);
    assert.equal(await runsIn(folder), 1);
    assert.deepEqual(await videosIn(folder), ["video.mp4"]);
  });
});

test("an older video is replaced, even while it is being played", async () => {
  await inTempFolder(async (folder) => {
    await writeFile(path.join(folder, "video.mp4"), Buffer.alloc(10_000_000, 1));
    const playing = createReadStream(path.join(folder, "video.mp4"));
    await new Promise((ready) => playing.once("readable", ready));
    try {
      const { args, options } = await fakeFfmpeg(folder, `fs.writeFileSync(output, "new");`);
      await makeVideo(args, "video.mp4", options);
      assert.equal(await readFile(path.join(folder, "video.mp4"), "utf8"), "new");
    } finally {
      playing.destroy();
    }
  });
});
