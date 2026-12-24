import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { checkGroqKey, isGroqUnavailable, postToGroq } from "./groqRequest.js";
import { readStatus, writeStatus } from "./jobStatus.js";
import { getJobFolder, readJobJson, writeJobJson } from "./jobStorage.js";
import { correctSentenceStarts } from "./sentenceStarts.js";
import { splitAtSentenceEnds } from "./splitSentences.js";
import { cleanWordTimes, readWords } from "./transcriptWords.js";
import { withWavLevels } from "./wavLevels.js";

const execFileAsync = promisify(execFile);

/*
  The speech-to-text models on Groq: Whisper large-v3-turbo (the fast one, about 200 times faster than real time) and
  Whisper large-v3 (slower and a little more accurate).

  Groq's free plan allows 30 minutes of audio per hour, counted for each model on its own. Using both models doubles what we can
  send per hour. Each piece of audio goes to the first model that has room for it; if both are full we wait (see below).
  Set GROQ_WHISPER_MODEL (in .env.local) to use one model only.
*/
const DEFAULT_MODELS = ["whisper-large-v3-turbo", "whisper-large-v3"];

// The most we wait, in total, for the hourly limit to refill while transcribing one piece. The limit refills at half an
// audio second per second, so a full 25-minute piece needs at most 50 minutes. After that we give up and say so.
const MAX_WAIT_SECONDS = 75 * 60;

// Whisper is told which language is spoken. English by default, like the local model we used before.
// Set TRANSCRIBE_LANGUAGE to another language code (for example "es"), or to "auto" to let Whisper decide.
const DEFAULT_LANGUAGE = "en";

/*
  Groq's free plan accepts uploads of up to 25 MB, and audio.wav is far bigger (about 2 MB a minute).
  So the audio is squeezed with Opus, a format made for speech: 24 kilobits a second, about 0.2 MB a minute.
  Opus keeps the timing exact. (MP3 was tried first: it moves every time by 30 to 70 milliseconds.)

  compression_level 5 (the default is 10) makes the squeezing about 3 times faster: 36 minutes of audio
  take about 9 seconds instead of 28. On a 5-minute talk, the words Whisper heard did not change at all.
*/
const SQUEEZE_SETTINGS = ["-c:a", "libopus", "-b:a", "24k", "-compression_level", "5", "-f", "ogg"];

// A video is sent as one piece when it is at most 25 minutes long (about 4.5 MB). A longer video is cut into equal pieces
// that are each under 25 minutes, and the pieces are sent one after the other. (Groq's free plan allows 30 minutes of audio per
// hour in all, and one request can never be more than that, so a piece must stay well below it.)
const MAX_PIECE_SECONDS = 25 * 60;

// A cut may move up to 2 minutes either way, to a quiet moment, so that no word is cut in half.
const SPLIT_SEARCH_SECONDS = 2 * 60;

// What counts as a quiet moment: sound below -30 dB for at least 0.3 seconds.
const QUIET_MOMENT_FILTER = "silencedetect=noise=-30dB:d=0.3";

// A very long video would take hours of waiting for the free limit, so it is refused up front.
// (Two hours is 4 hours of waiting at worst: the free limit is 1 hour of audio per hour with both models.)
const MAX_AUDIO_SECONDS = 2 * 60 * 60;

// The most output we accept from FFmpeg. The squeezed audio of one piece is about 12 MB.
const MAX_OUTPUT_BYTES = 100 * 1024 * 1024;

// A segment with no words in it: empty, or only the tags Whisper writes for
// sounds that aren't speech, like "(Bell)", "[MUSIC]", "[BLANK_AUDIO]" or "♪".
const NO_SPEECH = /^(\s|\[[^\]]*\]|\([^)]*\)|♪)*$/;

/*
  Step 3: turn the speech in audio.wav into text, with times.

  1. The audio is squeezed into a small file, because Groq only accepts small uploads. A video longer than
     an hour is cut into equal pieces first, each cut moved to the nearest quiet moment.
  2. Groq's Whisper listens to each piece and sends back "segments": short pieces of speech,
     each with its start and end time.
  3. We keep only what later steps need: the language, and each segment's text with its start and end time
     in seconds (for a later piece, moved to where the piece sits in the whole video).
     Segments with no words, or with a few words stretched over a long silence, are left out.
  4. The same answer also has "words": every word with its own start and end time, kept in the same way
     (see transcriptWords.js). Captions need them; the later detection steps only use the segments.
  5. A segment with a sentence ending in its middle is cut there (see splitSentences.js).
  6. The start of each sentence is checked against the audio and corrected (see sentenceStarts.js).
  7. The result is saved as transcript.json in the job folder.

  `maxPieceSeconds`, `searchSeconds`, `maxWaitSeconds` and `sleepSeconds` are only there so the automatic tests can use short audio and not really wait.
*/
export async function transcribeAudio(
  jobId,
  { maxPieceSeconds = MAX_PIECE_SECONDS, searchSeconds = SPLIT_SEARCH_SECONDS, maxWaitSeconds = MAX_WAIT_SECONDS, sleepSeconds = sleep } = {},
) {
  checkGroqKey(); // a missing key is reported straight away, before any work is done
  const jobFolder = getJobFolder(jobId);
  const { audioFileName, durationSeconds } = await readJobJson(jobId, "audio.json");

  if (durationSeconds > MAX_AUDIO_SECONDS) {
    throw new Error(
      "This video is longer than 2 hours. The free speech-to-text service allows only about 1 hour of audio per hour, so please upload a shorter video.",
    );
  }

  const language = getSpokenLanguage();
  const pieces = await choosePieces(jobFolder, audioFileName, durationSeconds, { maxPieceSeconds, searchSeconds });

  const segments = [];
  const words = [];
  let detectedLanguage = null;
  for (const [pieceIndex, piece] of pieces.entries()) {
    if (pieces.length > 1) await report(jobId, `Listening to part ${pieceIndex + 1} of ${pieces.length}`, { done: pieceIndex, total: pieces.length });
    const audio = await squeezeAudio(jobFolder, audioFileName, piece, durationSeconds);
    const reply = await requestPieceTranscript(jobId, audio, language, pieceIndex, { maxWaitSeconds, sleepSeconds });
    const pieceSegments = readSegments(reply, piece.start);
    segments.push(...pieceSegments);
    words.push(...readWords(reply, piece.start, pieceSegments));
    detectedLanguage ??= reply.language ?? null;
  }

  if (segments.length === 0) {
    throw new NoSpeechError("No speech was found in this video.");
  }

  const sentences = splitAtSentenceEnds(segments, words);
  // Groq's sentence and first-word times can be off, which cut off first words. The audio itself settles it.
  const corrected = await withWavLevels(path.join(jobFolder, audioFileName), (readLevels) => correctSentenceStarts(sentences, words, readLevels));
  const transcript = { language: language ?? detectedLanguage, segments: corrected.segments, words: cleanWordTimes(corrected.words) };
  await writeJobJson(jobId, "transcript.json", transcript);
  return transcript;
}

export class NoSpeechError extends Error {}

export const countWords = (segments) => segments.reduce((sum, { text }) => sum + text.split(/\s+/).filter(Boolean).length, 0);

const SAMPLE_SECONDS = 30;
const SAMPLE_PLACES = [0.2, 0.5, 0.8]; // where the samples start, as a share of the video

/*
  A quick listen before a video is accepted (features/add-video/checkNewVideo.js): three 30-second samples instead of the whole
  video (a video of 90 seconds or less is heard whole). It stops as soon as `enough` words are heard. Reads audio.wav.
  Returns { words, heardEverything }. It never waits for the free limit: it fails at once instead.
*/
export async function listenToSamples(jobId, enough) {
  checkGroqKey();
  const jobFolder = getJobFolder(jobId);
  const { audioFileName, durationSeconds } = await readJobJson(jobId, "audio.json");
  const heardEverything = durationSeconds <= SAMPLE_PLACES.length * SAMPLE_SECONDS;
  const pieces = heardEverything
    ? [{ start: 0, end: durationSeconds }]
    : SAMPLE_PLACES.map((place) => Math.round(place * durationSeconds)).map((start) => ({ start, end: Math.min(durationSeconds, start + SAMPLE_SECONDS) }));

  let words = 0;
  for (const [index, piece] of pieces.entries()) {
    const audio = await squeezeAudio(jobFolder, audioFileName, piece, durationSeconds);
    const reply = await requestPieceTranscript(jobId, audio, getSpokenLanguage(), index, { maxWaitSeconds: 0, sleepSeconds: sleep });
    words += countWords(readSegments(reply, piece.start));
    if (words >= enough) break;
  }
  return { words, heardEverything };
}

// The language code to tell Whisper, or null to let Whisper work it out.
function getSpokenLanguage() {
  const setting = (process.env.TRANSCRIBE_LANGUAGE?.trim() || DEFAULT_LANGUAGE).toLowerCase();
  return setting === "auto" ? null : setting;
}

// Decides which stretches of the audio are sent to Groq: one piece, or several for a very long video.
async function choosePieces(jobFolder, audioFileName, durationSeconds, limits) {
  // Looking for quiet moments is only needed when the audio has to be cut.
  const quietMoments = durationSeconds > limits.maxPieceSeconds ? await findQuietMoments(jobFolder, audioFileName) : [];
  return planPieces(durationSeconds, quietMoments, limits);
}

/*
  Plans where to cut a long audio: returns pieces as [{ start, end }] in seconds, from 0 to the end.

  The pieces are as equal in length as possible. Each cut then moves to the quiet moment closest to it
  (if there is one within `searchSeconds`), so no word is cut in half. The pieces are made short enough
  that even after the cuts move, no piece is longer than `maxPieceSeconds`.
  `quietMoments` is a list of times in seconds where the audio is quiet.
*/
export function planPieces(durationSeconds, quietMoments, { maxPieceSeconds, searchSeconds }) {
  if (durationSeconds <= maxPieceSeconds) {
    return [{ start: 0, end: durationSeconds }];
  }

  // A cut moves at most `search` seconds, so a piece grows by at most 2 x `search` seconds.
  // (`search` is also kept small enough that the cuts always stay in order.)
  const search = Math.min(searchSeconds, maxPieceSeconds / 6);
  const pieceCount = Math.ceil(durationSeconds / (maxPieceSeconds - 2 * search));
  const evenLength = durationSeconds / pieceCount;

  const cuts = [];
  for (let number = 1; number < pieceCount; number++) {
    const evenCut = number * evenLength;
    const closestQuietMoment = quietMoments
      .filter((moment) => Math.abs(moment - evenCut) <= search)
      .sort((a, b) => Math.abs(a - evenCut) - Math.abs(b - evenCut))[0];
    cuts.push(roundToMilliseconds(closestQuietMoment ?? evenCut));
  }

  const edges = [0, ...cuts, durationSeconds];
  return edges.slice(0, -1).map((start, index) => ({ start, end: edges[index + 1] }));
}

// Asks FFmpeg where the audio is quiet, and returns the middle of each quiet stretch.
async function findQuietMoments(jobFolder, audioFileName) {
  const { stderr } = await runFfmpeg(
    ["-hide_banner", "-nostats", "-i", audioFileName, "-af", QUIET_MOMENT_FILTER, "-f", "null", "-"],
    jobFolder,
    "The audio could not be checked for quiet moments.",
  );
  return parseQuietMoments(String(stderr));
}

// FFmpeg reports each quiet stretch with lines like "silence_start: 4.0" and "silence_end: 6.0 | silence_duration: 2".
export function parseQuietMoments(ffmpegOutput) {
  const starts = [...ffmpegOutput.matchAll(/silence_start: (-?[\d.]+)/g)].map((match) => Number(match[1]));
  const ends = [...ffmpegOutput.matchAll(/silence_end: (-?[\d.]+)/g)].map((match) => Number(match[1]));
  // The middle of a quiet stretch is the safest place to cut. A stretch that is still going at the
  // very end of the file has a start but no end, and is skipped.
  return ends.map((end, index) => (starts[index] + end) / 2);
}

// Squeezes one piece of audio.wav into a small Ogg/Opus file and returns it (as bytes, not as a file on disk).
async function squeezeAudio(jobFolder, audioFileName, piece, durationSeconds) {
  const args = ["-v", "error"];
  if (piece.start > 0) args.push("-ss", String(piece.start)); // jump to where the piece starts...
  args.push("-i", audioFileName);
  if (piece.end < durationSeconds) args.push("-t", String(piece.end - piece.start)); // ...and stop where it ends
  args.push("-vn", "-ac", "1", "-ar", "16000", ...SQUEEZE_SETTINGS, "pipe:1"); // pipe:1 = hand the result back to us

  const { stdout } = await runFfmpeg(args, jobFolder, "The audio could not be prepared for speech-to-text.");
  if (stdout.length === 0) {
    throw new Error("The audio could not be prepared for speech-to-text.");
  }
  return stdout;
}

// Runs FFmpeg inside the job folder. The arguments go in as a list, never as one command string,
// so unusual characters can't change the command.
async function runFfmpeg(args, jobFolder, failureMessage) {
  try {
    return await execFileAsync("ffmpeg", args, { cwd: jobFolder, encoding: "buffer", maxBuffer: MAX_OUTPUT_BYTES });
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    }
    if (/unknown encoder 'libopus'/i.test(String(error.stderr))) {
      throw new Error("The installed FFmpeg cannot write Opus audio (it has no libopus). Install a full FFmpeg build.", {
        cause: error,
      });
    }
    // Keep FFmpeg's own error message as the "cause", for debugging.
    throw new Error(failureMessage, { cause: error });
  }
}

function getModels() {
  const chosen = process.env.GROQ_WHISPER_MODEL?.trim();
  return chosen ? [chosen] : DEFAULT_MODELS;
}

/*
  Sends one piece to Groq and returns the answer, waiting for the free limit when it has to.
  The piece goes to the first model that has room for it (the models take turns being first). When every model is full,
  Groq says how long until there is room again: we wait that long, tell the page, and try again.
  Any other problem (a wrong key, no connection) stops at once, as before.
*/
async function requestPieceTranscript(jobId, audio, language, pieceIndex, { maxWaitSeconds, sleepSeconds }) {
  const models = getModels();
  let waitedSeconds = 0;

  for (;;) {
    let soonest = null;
    let lastError = null;
    for (let turn = 0; turn < models.length; turn++) {
      const model = models[(pieceIndex + turn) % models.length];
      try {
        return await requestTranscript(audio, language, model);
      } catch (error) {
        if (!isGroqUnavailable(error) || error.waitSeconds === null) throw error;
        lastError = error;
        soonest = soonest === null ? error.waitSeconds : Math.min(soonest, error.waitSeconds);
      }
    }

    const wait = soonest + 1; // Groq rounds its number down
    if (waitedSeconds + wait > maxWaitSeconds) throw lastError;
    waitedSeconds += wait;
    await report(jobId, `We're very busy right now. Waiting about ${describeWait(wait)}, then we'll carry on`);
    await sleepSeconds(wait);
    await report(jobId, null);
  }
}

function describeWait(seconds) {
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 1 ? "1 minute" : `${minutes} minutes`;
}

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

// Tells the page what is going on, but only while the page is following this video (a script run by hand has no status to update).
async function report(jobId, label, progress = {}) {
  const current = await readStatus(jobId);
  if (current.state !== "running") return;
  const { detail: _old, ...rest } = current;
  await writeStatus(jobId, label ? { ...rest, detail: { label, ...progress } } : rest);
}

// Sends one piece of audio to Groq's Whisper and returns Groq's answer.
function requestTranscript(audio, language, model) {
  const form = new FormData();
  form.append("file", new Blob([audio], { type: "audio/ogg" }), "audio.ogg"); // Groq checks how the file name ends
  form.append("model", model);
  form.append("response_format", "verbose_json"); // the answer then has the start and end time of every segment
  form.append("timestamp_granularities[]", "segment");
  form.append("timestamp_granularities[]", "word"); // also the time of every single word, for captions
  form.append("temperature", "0"); // always the most likely words, so the same audio gives the same text
  if (language) form.append("language", language);

  // maxWaitSeconds 0: do not wait inside this call. If this model is full, requestPieceTranscript tries the other one first.
  return postToGroq("/audio/transcriptions", { body: form, maxWaitSeconds: 0 });
}

/*
  Turns Groq's answer for one piece into our segments: { start, end, text }.
  `offsetSeconds` is where the piece starts in the whole audio, so the times fit the whole video.
*/
export function readSegments(reply, offsetSeconds) {
  if (!Array.isArray(reply?.segments)) {
    throw new Error("Groq's answer did not have the list of speech segments this app expects.", {
      cause: new Error(`Groq's answer had these fields: ${Object.keys(reply ?? {}).join(", ") || "none"}`),
    });
  }
  for (const segment of reply.segments) {
    if (!Number.isFinite(segment?.start) || !Number.isFinite(segment?.end) || typeof segment?.text !== "string") {
      throw new Error("Groq's answer had a speech segment this app could not read.");
    }
  }

  return reply.segments
    .filter((segment) => !looksInvented(segment))
    .map((segment) => ({
      start: roundToMilliseconds(segment.start + offsetSeconds),
      end: roundToMilliseconds(segment.end + offsetSeconds),
      text: segment.text.trim(),
    }))
    .filter((segment) => !NO_SPEECH.test(segment.text));
}

/*
  Whisper sometimes "hears" words in silence, like "Thank you." or "Thanks for watching!", and stretches them
  over the whole silent stretch. In a test, Groq answered 40 seconds of silence with the two words "Thank you".
  Real speech never goes that slowly: in 966 real segments from two videos, the slowest one that lasted 8 seconds
  or more still had almost 1 word a second, and the invented ones had 0.05. So a segment that lasts 8 seconds or
  more with fewer than 0.3 words a second is left out.
  (Whisper also reports how likely it is that there is no speech, as no_speech_prob. Groq always sends 0 for it,
  so it cannot be used.)
*/
const MIN_SPARSE_SECONDS = 8;
const MIN_WORDS_PER_SECOND = 0.3;

function looksInvented(segment) {
  const seconds = segment.end - segment.start;
  const wordCount = segment.text.trim().split(/\s+/).filter(Boolean).length;
  return seconds >= MIN_SPARSE_SECONDS && wordCount / seconds < MIN_WORDS_PER_SECOND;
}

function roundToMilliseconds(seconds) {
  return Math.round(seconds * 1000) / 1000;
}
