import { CAPTION_STYLE_PRESETS, DEFAULT_CAPTION_POSITION, isCaptionPosition } from "../caption-styles/captionStylePresets.js";
import { currentHookStyleId, DEFAULT_HOOK_POSITION, isHookPick, isHookPosition } from "../hook-overlay/hookStylePresets.js";
import { readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";

/*
  The looks the user picked on the home page, before pressing "Create shorts": one caption style (or "off" for no captions)
  and one hook style (or "off" for no hook). They are saved with the video in shorts-settings.json and become the default of every clip of that video.
  A clip can still get its own look later (see captionChoice.js and hookStyleChoice.js, which are asked first).

  A video that has this file was started with "Create shorts", so once its clips are found, a short is made for every one of them
  (see makeAllShorts.js). A video without it (started the old way) is not made into shorts by itself.
*/
export const SETTINGS_FILE = "shorts-settings.json";

const isCaptionStyle = (value) => value === "off" || CAPTION_STYLE_PRESETS.some((preset) => preset.id === value);
const isHookStyle = isHookPick; // "off" (no hook) is a valid pick too

// Checks the two picks and saves them. Throws a plain-English error when one does not exist.
export async function saveShortsSettings(jobId, { captionStyle, hookStyle, hookPosition = DEFAULT_HOOK_POSITION, captionPosition = DEFAULT_CAPTION_POSITION }) {
  if (!isCaptionStyle(captionStyle)) throw new Error("That caption style does not exist.");
  if (!isHookStyle(hookStyle)) throw new Error("That hook style does not exist.");
  if (!isHookPosition(hookPosition)) throw new Error("That hook position does not exist.");
  if (!isCaptionPosition(captionPosition)) throw new Error("That caption position does not exist.");
  await writeJobJson(jobId, SETTINGS_FILE, { captionStyle, hookStyle: currentHookStyleId(hookStyle), hookPosition, captionPosition });
}

// { captionStyle, hookStyle, hookPosition, captionPosition }, or null when the video was not started with "Create shorts".
export async function readShortsSettings(jobId) {
  const saved = await readJobJsonIfExists(jobId, SETTINGS_FILE);
  if (!saved || !isCaptionStyle(saved.captionStyle) || !isHookStyle(saved.hookStyle)) return null;
  return {
    captionStyle: saved.captionStyle,
    hookStyle: currentHookStyleId(saved.hookStyle),
    hookPosition: isHookPosition(saved.hookPosition) ? saved.hookPosition : DEFAULT_HOOK_POSITION,
    captionPosition: isCaptionPosition(saved.captionPosition) ? saved.captionPosition : DEFAULT_CAPTION_POSITION,
  };
}
