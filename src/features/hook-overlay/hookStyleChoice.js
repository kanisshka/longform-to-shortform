import { rm } from "node:fs/promises";
import path from "node:path";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { readShortsSettings } from "../create-shorts/shortsSettings.js";
import { getJobFolder, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";

/*
  Which look the hook line of one clip has. The user picks it on the clip's card (see FinalPanel) and it is saved in
  final-<rank>-hookstyle.json, so every clip can have its own look and the choice survives a reload.
  The looks are the "hookLine" parts of the caption style presets, so the hook can match the captions.
*/
export const DEFAULT_HOOK_STYLE = "bold-highlight";

export const getHookStyleFileName = (rank) => `final-${rank}-hookstyle.json`;

export const isHookStyle = (value) => CAPTION_STYLE_PRESETS.some((preset) => preset.id === value);

// The id of the look in use for this clip: its own pick, else the one picked for the whole video on the home page, else the default.
export async function getHookStyleId(jobId, rank) {
  const saved = await readJobJsonIfExists(jobId, getHookStyleFileName(rank));
  if (isHookStyle(saved?.style)) return saved.style;
  return (await readShortsSettings(jobId))?.hookStyle ?? DEFAULT_HOOK_STYLE;
}

// Saves the user's pick. The videos that have the old hook on them are deleted (like in chooseHook), so the next run draws the new one.
export async function chooseHookStyle(jobId, rank, style) {
  if (!isHookStyle(style)) throw new Error("That hook style does not exist.");
  await writeJobJson(jobId, getHookStyleFileName(rank), { style });
  for (const fileName of [`hook-${rank}.mp4`, `final-${rank}.mp4`]) {
    await rm(path.join(getJobFolder(jobId), fileName), { force: true });
  }
}
