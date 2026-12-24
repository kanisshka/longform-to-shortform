import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson, writeJobJson } from "./jobStorage.js";

const execFileAsync = promisify(execFile);

const AUDIO_FILE_NAME = "audio.wav";

/*
  Step 2: pull the audio out of the uploaded video.

  1. ffprobe checks that the file really is a video with sound, and reads its length.
  2. ffmpeg saves the sound as audio.wav in the format Whisper needs:
     16,000 samples per second, one channel (mono), 16-bit.
  3. The result is saved as audio.json in the job folder.
*/
export async function extractAudio(jobId) {
  const jobFolder = getJobFolder(jobId);
  const job = await readJobJson(jobId, "job.json");
  const videoPath = path.join(jobFolder, job.videoFileName);
  const audioPath = path.join(jobFolder, AUDIO_FILE_NAME);

  const durationSeconds = await readVideoDuration(videoPath);

  await runFfmpegTool(
    "ffmpeg",
    [
      "-v", "error", // only print real errors
      "-y", // replace audio.wav if this step runs again
      "-i", videoPath,
      "-vn", // leave out the picture
      // Fill with silence wherever the sound is missing (for example, when it
      // starts after the picture), so times in audio.wav match times in the video.
      "-af", "aresample=async=1:first_pts=0",
      "-ac", "1", // mono
      "-ar", "16000", // 16,000 samples per second
      "-c:a", "pcm_s16le", // 16-bit WAV
      audioPath,
    ],
    "The audio could not be extracted from this video.",
  );

  const result = { audioFileName: AUDIO_FILE_NAME, durationSeconds };
  await writeJobJson(jobId, "audio.json", result);
  return result;
}

// Confirms the file is a video with a sound track, and returns its length in seconds.
export async function readVideoDuration(videoPath) {
  const output = await runFfmpegTool(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", videoPath],
    "This file could not be read as a video.",
  );

  const info = JSON.parse(output);
  const streamTypes = (info.streams ?? []).map((stream) => stream.codec_type);
  if (!streamTypes.includes("video")) {
    throw new Error("This file has no video track.");
  }
  if (!streamTypes.includes("audio")) {
    throw new Error("This video has no sound, so there is nothing to transcribe.");
  }

  const durationSeconds = Number(info.format?.duration);
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) {
    throw new Error("The length of this video could not be read.");
  }
  return durationSeconds;
}

// Runs ffmpeg or ffprobe and returns what it printed.
// The arguments go in as a list, never as one command string,
// so unusual characters in file names can't change the command.
async function runFfmpegTool(tool, args, failureMessage) {
  try {
    const { stdout } = await execFileAsync(tool, args);
    return stdout;
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error(`${tool} was not found. Check that FFmpeg is installed and on the PATH.`);
    }
    // Keep the tool's own error message as the "cause", for debugging.
    throw new Error(failureMessage, { cause: error });
  }
}
