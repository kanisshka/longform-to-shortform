import { rm } from "node:fs/promises";
import path from "node:path";
import { CAPTION_STYLE_PRESETS, DEFAULT_CAPTION_POSITION, isCaptionPosition } from "../caption-styles/captionStylePresets.js";
import { readShortsSettings } from "../create-shorts/shortsSettings.js";
import { getJobFolder, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";

/*
  Which caption style one clip gets. The user picks it on the clip's card (see FinalPanel), and the choice is saved in
  final-<rank>-captions.json, so every clip can have its own look, and the choice survives a page reload.

  The style in use is, in this order:
  1. the clip's own choice (a style id, or "off" for no captions),
  2. the look picked for the whole video on the home page (see create-shorts/shortsSettings.js),
  3. CAPTIONS=off in .env.local (no captions at all),
  4. CAPTION_STYLE in .env.local,
  5. the default, "bold-highlight".
*/
export const CAPTIONS_OFF = "off";
export const DEFAULT_CAPTION_STYLE = "bold-highlight";

export const getCaptionChoiceFileName = (rank) => `final-${rank}-captions.json`;

export function isCaptionChoice(value) {
  return value === CAPTIONS_OFF || CAPTION_STYLE_PRESETS.some((preset) => preset.id === value);
}

export async function readCaptionChoice(jobId, rank) {
  const saved = await readJobJsonIfExists(jobId, getCaptionChoiceFileName(rank));
  return isCaptionChoice(saved?.style) ? saved.style : null;
}

// The style id that is in use for this clip, or "off". (An unknown CAPTION_STYLE is returned as it is, so burnCaptions can report it.)
export async function getCaptionStyleId(jobId, rank) {
  const own = await readCaptionChoice(jobId, rank);
  if (own) return own;
  const forTheVideo = await readShortsSettings(jobId);
  if (forTheVideo) return forTheVideo.captionStyle;
  if (["off", "false", "no", "0"].includes((process.env.CAPTIONS ?? "").trim().toLowerCase())) return CAPTIONS_OFF;
  return (process.env.CAPTION_STYLE ?? "").trim().toLowerCase() || DEFAULT_CAPTION_STYLE;
}

/*
  Saves the user's choice for one clip. The videos that have the old captions on them (the captioned vertical video and the
  final short) are deleted, so the next run draws the new look and nothing out of date is left to show. The vertical video
  itself is kept: only the captions and the hook are drawn again, which takes seconds.
*/
export async function chooseCaptionStyle(jobId, rank, style) {
  if (!isCaptionChoice(style)) throw new Error("That caption style does not exist.");
  const saved = (await readJobJsonIfExists(jobId, getCaptionChoiceFileName(rank))) ?? {};
  await writeJobJson(jobId, getCaptionChoiceFileName(rank), { ...saved, style });
  await removeCaptionedVideos(jobId, rank);
}

// Where the captions sit on this clip: its own pick, else the one for the whole video, else the bottom.
export async function getCaptionPosition(jobId, rank) {
  const saved = await readJobJsonIfExists(jobId, getCaptionChoiceFileName(rank));
  if (isCaptionPosition(saved?.position)) return saved.position;
  return (await readShortsSettings(jobId))?.captionPosition ?? DEFAULT_CAPTION_POSITION;
}

// Saves the user's place for the captions of one clip; the captioned videos are deleted so the next run draws them there.
export async function chooseCaptionPosition(jobId, rank, position) {
  if (!isCaptionPosition(position)) throw new Error("That caption position does not exist.");
  const saved = (await readJobJsonIfExists(jobId, getCaptionChoiceFileName(rank))) ?? {};
  await writeJobJson(jobId, getCaptionChoiceFileName(rank), { ...saved, position });
  await removeCaptionedVideos(jobId, rank);
}

async function removeCaptionedVideos(jobId, rank) {
  for (const fileName of [`captioned-${rank}.mp4`, `final-${rank}.mp4`, `cover-${rank}.jpg`]) {
    await rm(path.join(getJobFolder(jobId), fileName), { force: true });
  }
}
