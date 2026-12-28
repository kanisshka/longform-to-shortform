import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rename, rm } from "node:fs/promises";
import path from "node:path";

// FFmpeg is taken to be frozen when it has not finished a single new picture for this long.
const STALL_MS = 60 * 1000;
const ATTEMPTS = 2; // the first try, and one more if it froze

/*
  Runs FFmpeg to make one video file, so that the app can't be left waiting forever or with a broken file.

  - FFmpeg sometimes freezes (seen while making the two-box layout): it stays running but makes no more pictures.
    It reports how far it is, so when that number has not moved for a minute it is stopped and started once more.
    The limit is on standing still, not on the total time, so a long video or a slow computer is never cut off.
  - The video is written under a temporary name and gets its real name only when FFmpeg finished successfully.
    The steps that follow take "the file exists" to mean "this step is done", so a half-written file must never have the real name.

  `args` are FFmpeg's arguments without the output file, which is given as `outputFile` (looked for in `cwd` when it is not a full path).
  `ffmpeg` and `stallMs` are only changed by the tests.
*/
export async function makeVideo(args, outputFile, { cwd = process.cwd(), ffmpeg = "ffmpeg", stallMs = STALL_MS } = {}) {
  const { dir, name, ext } = path.parse(outputFile);
  // It still ends in ".mp4", which is how FFmpeg knows what kind of file to write.
  const partFile = path.join(dir, `${name}.${randomUUID().slice(0, 8)}.part${ext}`);
  const partPath = path.resolve(cwd, partFile);
  const outputPath = path.resolve(cwd, outputFile);

  try {
    for (let attempt = 1; ; attempt++) {
      try {
        await runOnce(ffmpeg, [...args, "-progress", "pipe:1", "-nostats", partFile], { cwd, stallMs });
        break;
      } catch (error) {
        if (!error.frozen || attempt === ATTEMPTS) throw error;
        console.warn(`FFmpeg froze while making ${path.basename(outputFile)}. Starting it again.`);
      }
    }
    // An older copy is deleted first: Windows refuses to rename over a file that the browser is still playing.
    await rm(outputPath, { force: true });
    await rename(partPath, outputPath);
  } finally {
    await rm(partPath, { force: true });
  }
}

// One run of FFmpeg. The error has `frozen: true` when it was stopped for standing still.
function runOnce(ffmpeg, args, { cwd, stallMs }) {
  return new Promise((resolve, reject) => {
    const child = spawn(ffmpeg, args, { cwd, windowsHide: true });
    let frozen = false;
    const stop = () => {
      frozen = true;
      child.kill("SIGKILL");
    };
    let timer = setTimeout(stop, stallMs);

    // "-progress" prints "frame=<pictures done>" about twice a second. Only a new number counts as moving.
    let lastFrame = "";
    child.stdout.on("data", (data) => {
      const frame = String(data).match(/frame=\s*\d+/g)?.at(-1);
      if (!frame || frame === lastFrame) return;
      lastFrame = frame;
      clearTimeout(timer);
      timer = setTimeout(stop, stallMs);
    });

    let errors = ""; // what FFmpeg complained about, for the server log
    child.stderr.on("data", (data) => (errors = (errors + data).slice(-4000)));

    // FFmpeg could not be started at all (for example it is not there: error.code is "ENOENT").
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) return resolve();
      const error = new Error(frozen ? "FFmpeg froze and was stopped." : `FFmpeg failed with code ${code}: ${errors.trim()}`);
      error.frozen = frozen;
      reject(error);
    });
  });
}
