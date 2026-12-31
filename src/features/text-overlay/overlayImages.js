import { execFile } from "node:child_process";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { makeVideo } from "../video-tools/makeVideo.js";

const execFileAsync = promisify(execFile);

/*
  Lays see-through pictures over a video with FFmpeg's plain "overlay" filter, which every FFmpeg has (no subtitle or font
  feature is needed). The sound is copied as it is; only the picture is re-encoded. FFmpeg runs inside the job folder, so the
  file names need no folder path.

  - drawFrames: a list of { start, end, png } (PNG as bytes, times in seconds). FFmpeg reads them as a picture slideshow
    ("concat" list with a duration for each), and between the pictures there is `blank` (a see-through picture).
  - drawStill: one picture shown from 0 to `seconds`, fading in and out.
*/
const ENCODE = ["-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart"];

export async function drawFrames({ jobFolder, sourceFileName, outputFileName, frames, blank, crf = 21, workName }) {
  const workFolder = await makeWorkFolder(jobFolder, workName);
  try {
    await writeFile(path.join(workFolder, "blank.png"), blank);
    const entries = []; // [file name, seconds]
    let cursor = 0;
    for (const [index, frame] of frames.entries()) {
      const start = Math.max(frame.start, cursor);
      if (start > cursor) entries.push(["blank.png", start - cursor]);
      if (frame.end <= start) continue;
      await writeFile(path.join(workFolder, `f${index}.png`), frame.png);
      entries.push([`f${index}.png`, frame.end - start]);
      cursor = frame.end;
    }
    if (entries.length === 0) entries.push(["blank.png", 0.1]);
    // The concat list ignores the duration of its last file, so the last one is named twice.
    const list = [...entries, entries.at(-1)]
      .map(([name, seconds]) => `file '${path.basename(workFolder)}/${name}'\nduration ${seconds.toFixed(3)}`)
      .join("\n");
    await writeFile(path.join(jobFolder, `${path.basename(workFolder)}.txt`), list, "utf8");

    const duration = await readDuration(path.join(jobFolder, sourceFileName));
    await runFfmpeg(jobFolder, [
      "-v", "error", "-y",
      "-i", sourceFileName,
      "-f", "concat", "-i", `${path.basename(workFolder)}.txt`,
      "-filter_complex", "[0:v][1:v]overlay=format=auto:eof_action=pass[v]",
      "-map", "[v]", "-map", "0:a?",
      ...ENCODE, "-crf", String(crf),
      "-t", String(duration),
    ], outputFileName);
  } finally {
    await rm(workFolder, { recursive: true, force: true });
    await rm(path.join(jobFolder, `${path.basename(workFolder)}.txt`), { force: true });
  }
}

export async function drawStill({ jobFolder, sourceFileName, outputFileName, png, seconds, fadeIn = 0.15, fadeOut = 0.25, crf = 23, workName }) {
  const workFolder = await makeWorkFolder(jobFolder, workName);
  try {
    await writeFile(path.join(workFolder, "still.png"), png);
    const duration = await readDuration(path.join(jobFolder, sourceFileName));
    const shown = Math.min(seconds, duration);
    // no fade at all (fadeIn and fadeOut 0) is what the one-frame cover needs
    const fades = (fadeIn > 0 ? `,fade=t=in:st=0:d=${fadeIn}:alpha=1` : "") + (fadeOut > 0 ? `,fade=t=out:st=${Math.max(0, shown - fadeOut)}:d=${fadeOut}:alpha=1` : "");
    await runFfmpeg(jobFolder, [
      "-v", "error", "-y",
      "-i", sourceFileName,
      "-loop", "1", "-framerate", "30", "-t", String(shown), "-i", `${path.basename(workFolder)}/still.png`,
      "-filter_complex",
      `[1:v]format=rgba${fades}[h];[0:v][h]overlay=format=auto:eof_action=pass[v]`,
      "-map", "[v]", "-map", "0:a?",
      ...ENCODE, "-crf", String(crf),
      "-t", String(duration),
    ], outputFileName);
  } finally {
    await rm(workFolder, { recursive: true, force: true });
  }
}

async function makeWorkFolder(jobFolder, workName) {
  const folder = path.join(jobFolder, `overlay-${workName}`);
  await rm(folder, { recursive: true, force: true });
  await mkdir(folder, { recursive: true });
  return folder;
}

async function runFfmpeg(cwd, args, outputFileName) {
  try {
    await makeVideo(args, outputFileName, { cwd });
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    throw error;
  }
}

async function readDuration(videoPath) {
  const { stdout } = await execFileAsync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", videoPath]);
  const seconds = Number(stdout.trim());
  if (!(seconds > 0)) throw new Error("The clip could not be read as a video.");
  return seconds;
}
