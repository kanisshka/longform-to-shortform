import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";

const execFileAsync = promisify(execFile);

/*
  Hook Overlay, Step 1: cut one clip out of the uploaded video.

  Clip detection only saved times (clips.json). This makes a real video file,
  clip-<rank>.mp4, in the job folder, so the next steps can draw on it.

  - The video is re-encoded (H.264 + AAC) rather than copied. Copying can only cut at
    "keyframes", so the clip would start a few seconds early or late; re-encoding cuts
    exactly at the start time. It also makes the clip play in any browser, even when
    the original was a format browsers can't open.
  - "+faststart" puts the file's index at the front, so playback and seeking start at once.
*/
export function getClipFileName(rank) {
  return `clip-${rank}.mp4`;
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

  await runFfmpeg(
    [
      "-v", "error", // only print real errors
      "-y", // replace the clip if this step runs again
      "-ss", String(clip.start), // before -i: jump straight to the start (fast)
      "-i", videoPath,
      "-t", String(clip.end - clip.start), // how long the clip lasts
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

  const { size } = await stat(clipPath);
  return { rank, clipFileName, start: clip.start, end: clip.end, sizeBytes: size };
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
