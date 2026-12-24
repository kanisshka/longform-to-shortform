import { rm } from "node:fs/promises";
import path from "node:path";
import { readShortsSettings } from "../create-shorts/shortsSettings.js";
import { getJobFolder, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { currentHookStyleId, DEFAULT_HOOK_POSITION, DEFAULT_HOOK_STYLE, isHookPick, isHookPosition } from "./hookStylePresets.js";

/*
  Which look the hook line of one clip has. The user picks it on the clip's card (see FinalPanel) and it is saved in
  final-<rank>-hookstyle.json, so every clip can have its own look and the choice survives a reload.
  The looks are the ones in hookStylePresets.js, separate from the caption styles. Old ids (from before the hook had its own list)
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

// Where the hook sits on the cover of this clip: its own pick, else the one for the whole video, else the default.
export async function getHookPosition(jobId, rank) {
  const saved = await readJobJsonIfExists(jobId, getHookStyleFileName(rank));
  if (isHookPosition(saved?.position)) return saved.position;
  return (await readShortsSettings(jobId))?.hookPosition ?? DEFAULT_HOOK_POSITION;
}

// Saves the user's place for the hook on the cover. The short is made again (only the cover step), so its old videos are deleted.
export async function chooseHookPosition(jobId, rank, position) {
  if (!isHookPosition(position)) throw new Error("That hook position does not exist.");
  const saved = (await readJobJsonIfExists(jobId, getHookStyleFileName(rank))) ?? {};
  await writeJobJson(jobId, getHookStyleFileName(rank), { ...saved, position });
  await removeOutputs(jobId, rank);
}

async function removeOutputs(jobId, rank) {
  for (const fileName of [`hook-${rank}.mp4`, `final-${rank}.mp4`, `cover-${rank}.jpg`]) {
    await rm(path.join(getJobFolder(jobId), fileName), { force: true });
  }
}

// Saves the user's pick. The videos that have the old hook on them are deleted (like in chooseHook), so the next run draws the new one.
export async function chooseHookStyle(jobId, rank, style) {
  if (!isHookStyle(style)) throw new Error("That hook style does not exist.");
  const saved = (await readJobJsonIfExists(jobId, getHookStyleFileName(rank))) ?? {};
  await writeJobJson(jobId, getHookStyleFileName(rank), { ...saved, style: currentHookStyleId(style) });
  await removeOutputs(jobId, rank);
}
