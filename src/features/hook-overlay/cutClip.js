import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { planKeepRanges } from "./tightenClip.js";

const execFileAsync = promisify(execFile);

/*
  Hook Overlay, Step 1: cut one clip out of the uploaded video.

  Clip detection only saved times (clips.json). This makes a real video file,
  clip-<rank>.mp4, in the job folder, so the next steps can draw on it.

  - The video is re-encoded (H.264 + AAC) rather than copied. Copying can only cut at
    "keyframes", so the clip would start a few seconds early or late; re-encoding cuts
    exactly at the start time. It also makes the clip play in any browser, even when
    the original was a format browsers can't open.
  - Long silences and filler words ("um", "uh") are cut out and the rest is joined together (see tightenClip.js).
    This is on by default; set TIGHTEN_CLIPS=off in .env.local to keep the clip exactly as spoken.
    What was kept is saved as clip-<rank>-cuts.json, so captions can later be matched to the shorter clip.
  - "+faststart" puts the file's index at the front, so playback and seeking start at once.
*/
export function getClipFileName(rank) {
  return `clip-${rank}.mp4`;
}

export function getCutsFileName(rank) {
  return `clip-${rank}-cuts.json`;
}

// Tightening is on unless TIGHTEN_CLIPS is set to off, false, no or 0.
export function isTighteningOn() {
  return !["off", "false", "no", "0"].includes((process.env.TIGHTEN_CLIPS ?? "").trim().toLowerCase());
}

/*
  The FFmpeg filter that keeps only the given ranges and joins them, picture and sound together.
  The ranges are in seconds of the whole video; `clipStart` is where the input was cut with -ss,
  so they are moved to count from there. Each piece of sound fades in and out over 15 ms so that
  a join makes no click.
*/
export function buildJoinFilter(keep, clipStart) {
  const FADE = 0.015;
  const pieces = keep.map(({ start, end }, index) => {
    const from = (start - clipStart).toFixed(3);
    const to = (end - clipStart).toFixed(3);
    const length = end - start;
    const fade = Math.min(FADE, length / 2);
    return [
      `[0:v]trim=start=${from}:end=${to},setpts=PTS-STARTPTS[v${index}]`,
      `[0:a]atrim=start=${from}:end=${to},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${fade},afade=t=out:st=${(length - fade).toFixed(3)}:d=${fade}[a${index}]`,
    ].join(";");
  });
  const inputs = keep.map((_, index) => `[v${index}][a${index}]`).join("");
  return `${pieces.join(";")};${inputs}concat=n=${keep.length}:v=1:a=1[v][a]`;
}

export async function cutClip(jobId, rank) {
  const { clips } = await readJobJson(jobId, "clips.json");
  const clip = clips.find((candidate) => candidate.rank === rank);
  if (!clip) {
    throw new Error(`This video has no clip number ${rank}.`);
  }

  const jobFolder = getJobFolder(jobId);
  const job = await readJobJson(jobId, "job.json");
  const videoPath = path.join(jobFolder, job.videoFileName);
  const clipFileName = getClipFileName(rank);
  const clipPath = path.join(jobFolder, clipFileName);

  // Which parts to keep. Old jobs without word times, or a clip with nothing worth cutting, keep it whole.
  let keep = [{ start: clip.start, end: clip.end }];
  let removedSeconds = 0;
  if (isTighteningOn()) {
    const transcript = await readJobJsonIfExists(jobId, "transcript.json");
    if (transcript?.words?.length) {
      ({ keep, removedSeconds } = planKeepRanges(transcript.words, clip.start, clip.end));
    }
  }
  const tightened = keep.length > 1 || keep[0].start !== clip.start || keep[0].end !== clip.end;

  await runFfmpeg(
    [
      "-v", "error", // only print real errors
      "-y", // replace the clip if this step runs again
      "-ss", String(clip.start), // before -i: jump straight to the start (fast)
      "-i", videoPath,
      "-t", String(clip.end - clip.start), // how long the clip lasts
      ...(tightened ? ["-filter_complex", buildJoinFilter(keep, clip.start), "-map", "[v]", "-map", "[a]"] : []),
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-pix_fmt", "yuv420p", // the picture format every browser can play
      "-c:a", "aac",
      "-movflags", "+faststart",
      clipPath,
    ],
    "The clip could not be cut from this video.",
  );

  await writeJobJson(jobId, getCutsFileName(rank), { keep, removedSeconds });

  const { size } = await stat(clipPath);
  return { rank, clipFileName, start: clip.start, end: clip.end, removedSeconds, sizeBytes: size };
}

// Runs ffmpeg. Arguments go in as a list, never one command string,
// so unusual characters in file names can't change the command.
async function runFfmpeg(args, failureMessage) {
  try {
    await execFileAsync("ffmpeg", args);
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    }
    throw new Error(failureMessage, { cause: error });
  }
}
