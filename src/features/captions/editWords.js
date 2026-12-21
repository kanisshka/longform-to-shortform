import { rm } from "node:fs/promises";
import path from "node:path";
import { getCutsFileName } from "../hook-overlay/cutClip.js";
import { remapWordsToTightClip } from "../hook-overlay/tightenClip.js";
import { getJobFolder, readJobJson, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";

/*
  Editing the words of one short. The words come from the transcript (see transcribe), already placed on the short's own timeline.
  The user can fix what is written (a spelling mistake, a wrong name) but not when it is said, so the times always stay the ones the
  transcript measured. What the user typed is kept in captions-edit-<rank>.json as one text for each original word, and burnCaptions
  uses it instead of the transcript's text. The transcript itself is never changed, so "back to the original" is just deleting that file.
*/
export const getEditFileName = (rank) => `captions-edit-${rank}.json`;

const MAX_WORDS = 3000;
const MAX_WORD_LENGTH = 40;

/*
  `original`: [{ start, end, text }]. `texts`: what each word should say now (same length).
  - a text with several words ("New York") is split, and the word's time is shared between them evenly,
  - an empty text removes that word.
  Returns the new [{ start, end, text }].
*/
export function applyTextEdits(original, texts) {
  const result = [];
  original.forEach((word, index) => {
    const parts = String(texts[index] ?? word.text)
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part.slice(0, MAX_WORD_LENGTH));
    const step = (word.end - word.start) / (parts.length || 1);
    parts.forEach((text, i) => {
      result.push({ start: round(word.start + i * step), end: round(word.start + (i + 1) * step), text });
    });
  });
  return result;
}

// Is `texts` a usable list of edits for `original`? (checked before anything is saved)
export function isValidEdit(original, texts) {
  return Array.isArray(texts) && texts.length === original.length && original.length <= MAX_WORDS && texts.every((text) => typeof text === "string" && text.length <= 400);
}

// The words of the clip as the transcript has them, on the short's own timeline.
export async function readOriginalWords(jobId, rank) {
  const transcript = await readJobJsonIfExists(jobId, "transcript.json");
  if (!transcript?.words?.length) return [];
  const { clips } = await readJobJson(jobId, "clips.json");
  const clip = clips.find((candidate) => candidate.rank === rank);
  if (!clip) return [];
  const cuts = await readJobJsonIfExists(jobId, getCutsFileName(rank));
  return remapWordsToTightClip(transcript.words, cuts?.keep ?? [{ start: clip.start, end: clip.end }]);
}

// What the editor shows: [{ start, end, text (now), original }] and whether the user changed anything.
export async function readEditableWords(jobId, rank) {
  const original = await readOriginalWords(jobId, rank);
  const saved = await readJobJsonIfExists(jobId, getEditFileName(rank));
  const texts = saved && isValidEdit(original, saved.texts) ? saved.texts : null;
  return {
    edited: Boolean(texts),
    words: original.map((word, index) => ({ start: word.start, end: word.end, text: texts ? texts[index] : word.text, original: word.text })),
  };
}

/*
  Saves the user's texts, or (texts = null) goes back to the transcript. The videos that have the old captions on them are deleted, so the
  next run draws the new words. The vertical video is kept: only the captions are drawn again (and the hook and cover on top).
*/
export async function saveEditedWords(jobId, rank, texts) {
  const original = await readOriginalWords(jobId, rank);
  if (original.length === 0) throw new Error("This video has no word times, so its captions cannot be edited.");
  if (texts === null) await rm(path.join(getJobFolder(jobId), getEditFileName(rank)), { force: true });
  else if (!isValidEdit(original, texts)) throw new Error("Those captions could not be saved.");
  else await writeJobJson(jobId, getEditFileName(rank), { texts });
  for (const fileName of [`captioned-${rank}.mp4`, `final-${rank}.mp4`, `cover-${rank}.jpg`]) {
    await rm(path.join(getJobFolder(jobId), fileName), { force: true });
  }
}

const round = (seconds) => Math.round(seconds * 1000) / 1000;
