import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { analyzeClip } from "./describeSignals.js";

const execFileAsync = promisify(execFile);
const SAMPLE_RATE = 16000;

/*
  Viral Score Analysis: score every clip of a finished video and save the result as viral-score.json.

  It needs what clip detection saved: clips.json, transcript.json and the audio file.
  Nothing here uses the AI, so it takes a second or two for all the clips.
*/
export async function computeViralScores(jobId) {
  const { clips } = await readJobJson(jobId, "clips.json");
  const { segments } = await readJobJson(jobId, "transcript.json");
  const { audioFileName } = await readJobJson(jobId, "audio.json");
  const audioPath = path.join(getJobFolder(jobId), audioFileName);

  const analyzed = [];
  for (const clip of clips) {
    const samples = await readClipSound(audioPath, clip.start, clip.end);
    analyzed.push(analyzeClip({ clip, segments, samples }));
  }

  const result = { clips: analyzed };
  await writeJobJson(jobId, "viral-score.json", result);
  return result;
}

// Reads the part of the audio file that belongs to the clip, as 16-bit numbers.
// FFmpeg hands them over in memory ("pipe:1"), so no extra file is made.
async function readClipSound(audioPath, start, end) {
  let stdout;
  try {
    ({ stdout } = await execFileAsync(
      "ffmpeg",
      [
        "-v", "error",
        "-ss", String(start),
        "-t", String(end - start),
        "-i", audioPath,
        "-f", "s16le", "-ac", "1", "-ar", String(SAMPLE_RATE),
        "pipe:1",
      ],
      { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 },
    ));
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    }
    throw new Error("The clip's sound could not be read.", { cause: error });
  }
  // Copy into a fresh buffer so the 16-bit view always starts on an even byte.
  const evenLength = stdout.length - (stdout.length % 2);
  return new Int16Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + evenLength));
}

// Puts each clip's viral score next to the clip, for the page. Clips without a score (it was not made yet) stay as they are.
export function addViralScores(clipsResult, viralScore) {
  const byRank = new Map((viralScore?.clips ?? []).map((item) => [item.rank, item]));
  return { ...clipsResult, clips: clipsResult.clips.map((clip) => ({ ...clip, viral: byRank.get(clip.rank) })) };
}
