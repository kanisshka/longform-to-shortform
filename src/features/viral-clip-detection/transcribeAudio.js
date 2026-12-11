import { execFile } from "node:child_process";
import { access, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson, writeJobJson } from "./jobStorage.js";

const execFileAsync = promisify(execFile);

// Where whisper.cpp and its speech model were installed.
const WHISPER_FOLDER = path.join(process.env.LOCALAPPDATA ?? "", "Programs", "whisper.cpp");
const WHISPER_CLI_PATH = path.join(WHISPER_FOLDER, "Release", "whisper-cli.exe");

// Which speech model to use. The default, tiny.en, is English-only and about 8x
// faster than "small" (30 min of video in under 2 min instead of about 15).
// Set WHISPER_MODEL=small (in .env.local) to get the slower, multilingual model back.
// Any name works if models/ggml-<name>.bin exists.
const DEFAULT_WHISPER_MODEL = "tiny.en";
const WHISPER_MODEL = process.env.WHISPER_MODEL?.trim() || DEFAULT_WHISPER_MODEL;
const WHISPER_MODEL_PATH = path.join(WHISPER_FOLDER, "models", `ggml-${WHISPER_MODEL}.bin`);

// Models whose name ends in ".en" only know English, so there is nothing to detect.
const SPOKEN_LANGUAGE = WHISPER_MODEL.endsWith(".en") ? "en" : "auto";

// By default Whisper tries 5 wordings per piece and retries when unsure. These two
// switches make it take the single best guess and never retry: about 1.8x faster,
// and on a clean talk 0.2% of the words changed.
const FAST_DECODING = ["-bs", "1", "-bo", "1", "-nf"];

// Whisper saves its own result as whisper.json; we turn it into transcript.json.
const WHISPER_OUTPUT_NAME = "whisper";

// Whisper also prints the whole transcript while it works. Leave room for very long videos.
const MAX_PRINTED_BYTES = 64 * 1024 * 1024;

// A segment with no words in it: empty, or only the tags Whisper writes for
// sounds that aren't speech, like "(Bell)", "[MUSIC]", "[BLANK_AUDIO]" or "♪".
const NO_SPEECH = /^(\s|\[[^\]]*\]|\([^)]*\)|♪)*$/;

/*
  Step 3: turn the speech in audio.wav into text, with times.

  1. whisper.cpp, running on this computer, listens to audio.wav. It splits the
     speech into short pieces ("segments") and saves each one with its start and
     end time.
  2. We keep only what later steps need: the language, and each segment's text
     with its start and end time in seconds. Segments with no words are left out.
  3. The result is saved as transcript.json in the job folder.
*/
export async function transcribeAudio(jobId) {
  const jobFolder = getJobFolder(jobId);
  const { audioFileName } = await readJobJson(jobId, "audio.json");
  await checkWhisperIsInstalled();

  await runWhisper([
    "-m", WHISPER_MODEL_PATH,
    "-f", path.join(jobFolder, audioFileName),
    "-l", SPOKEN_LANGUAGE,
    ...FAST_DECODING,
    "-oj", // save the result as JSON...
    "-of", path.join(jobFolder, WHISPER_OUTPUT_NAME), // ...in whisper.json
    "-np", // no progress messages
  ]);

  const whisperFileName = `${WHISPER_OUTPUT_NAME}.json`;
  const whisperResult = await readJobJson(jobId, whisperFileName);
  await rm(path.join(jobFolder, whisperFileName));

  const segments = whisperResult.transcription
    .map((segment) => ({
      start: segment.offsets.from / 1000, // milliseconds -> seconds
      end: segment.offsets.to / 1000,
      text: segment.text.trim(),
    }))
    .filter((segment) => !NO_SPEECH.test(segment.text));

  if (segments.length === 0) {
    throw new Error("No speech was found in this video.");
  }

  const transcript = { language: whisperResult.result.language, segments };
  await writeJobJson(jobId, "transcript.json", transcript);
  return transcript;
}

// Gives a clear message when whisper.cpp or its model is missing.
async function checkWhisperIsInstalled() {
  for (const filePath of [WHISPER_CLI_PATH, WHISPER_MODEL_PATH]) {
    try {
      await access(filePath);
    } catch {
      throw new Error(`Whisper is not set up: ${filePath} was not found.`);
    }
  }
}

async function runWhisper(args) {
  try {
    await execFileAsync(WHISPER_CLI_PATH, args, { maxBuffer: MAX_PRINTED_BYTES });
  } catch (error) {
    // Keep Whisper's own error message as the "cause", for debugging.
    throw new Error("The speech in this video could not be turned into text.", { cause: error });
  }
}
