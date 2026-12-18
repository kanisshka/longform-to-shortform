import { rm } from "node:fs/promises";
import path from "node:path";
import { readShortsSettings } from "../create-shorts/shortsSettings.js";
import { getJobFolder, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { currentHookStyleId, DEFAULT_HOOK_STYLE, isHookPick } from "./hookStylePresets.js";

/*
  Which look the hook line of one clip has. The user picks it on the clip's card (see FinalPanel) and it is saved in
  final-<rank>-hookstyle.json, so every clip can have its own look and the choice survives a reload.
  The looks are the ten in hookStylePresets.js, separate from the caption styles. Old ids (from before the hook had its own list)
  are still understood and turned into the matching new look.
*/
export { DEFAULT_HOOK_STYLE };

export const getHookStyleFileName = (rank) => `final-${rank}-hookstyle.json`;

export const isHookStyle = isHookPick; // "off" (no hook) counts too

// The id of the look in use for this clip: its own pick, else the one picked for the whole video on the home page, else the default.
export async function getHookStyleId(jobId, rank) {
  const saved = await readJobJsonIfExists(jobId, getHookStyleFileName(rank));
  if (isHookStyle(saved?.style)) return currentHookStyleId(saved.style);
  return (await readShortsSettings(jobId))?.hookStyle ?? DEFAULT_HOOK_STYLE;
}

// Saves the user's pick. The videos that have the old hook on them are deleted (like in chooseHook), so the next run draws the new one.
export async function chooseHookStyle(jobId, rank, style) {
  if (!isHookStyle(style)) throw new Error("That hook style does not exist.");
  await writeJobJson(jobId, getHookStyleFileName(rank), { style: currentHookStyleId(style) });
  for (const fileName of [`hook-${rank}.mp4`, `final-${rank}.mp4`]) {
    await rm(path.join(getJobFolder(jobId), fileName), { force: true });
  }
}
