import { stat } from "node:fs/promises";
import path from "node:path";
import { getCutsFileName } from "../hook-overlay/cutClip.js";
import { remapWordsToTightClip } from "../hook-overlay/tightenClip.js";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { getReframeVideoFileName, readClipSize } from "../reframe/renderReframe.js";
import { buildCaptionTimeline } from "../text-overlay/captionTimeline.js";
import { drawFrames } from "../text-overlay/overlayImages.js";
import { renderBlankFrame, renderCaptionFrame } from "../text-overlay/renderTextFrames.js";
import { getJobFolder, readJobJson, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { CAPTIONS_OFF, getCaptionStyleId } from "./captionChoice.js";

export function getCaptionedVideoFileName(rank) {
  return `captioned-${rank}.mp4`;
}

/*
  Word-by-word captions, Step 3: burn the captions into the vertical video.

  1. The words spoken in the clip are taken from transcript.json and moved onto the clip's own timeline
     (the clip may have had silences cut out, see hook-overlay/tightenClip.js and clip-<rank>-cuts.json).
  2. text-overlay/captionTimeline.js decides which caption picture is shown when, and renderTextFrames.js draws each picture
     (a see-through PNG) with the chosen style and the free fonts in the project's "fonts" folder.
  3. FFmpeg lays the pictures over the video with its plain "overlay" filter (text-overlay/overlayImages.js). Nothing needs
     FFmpeg's subtitle feature, so it works with any FFmpeg, and the captions look the same on every computer.
     The sound is copied as it is.

  The look is the one the user picked for this clip in the page (see captionChoice.js, which also explains the settings
  CAPTIONS=off and CAPTION_STYLE in .env.local): bold-highlight (default), word-pop, karaoke, highlight-box or clean-minimal.

  Returns { captioned: true, videoFileName } or { captioned: false, reason } when there is nothing to draw: captions are
  off, or the video was made before word times were saved (upload it again to get captions).
*/
export async function burnCaptions(jobId, rank, { sourceFileName = getReframeVideoFileName(rank) } = {}) {
  const styleId = await getCaptionStyleId(jobId, rank);
  if (styleId === CAPTIONS_OFF) return { captioned: false, reason: "Captions are turned off." };
  const preset = getStyle(styleId);
  const jobFolder = getJobFolder(jobId);

  const transcript = await readJobJsonIfExists(jobId, "transcript.json");
  if (!transcript?.words?.length) {
    return { captioned: false, reason: "This video has no word times, so it cannot be captioned. Upload it again." };
  }
  const { clips } = await readJobJson(jobId, "clips.json");
  const clip = clips.find((candidate) => candidate.rank === rank);
  if (!clip) throw new Error(`This video has no clip number ${rank}.`);
  const cuts = await readJobJsonIfExists(jobId, getCutsFileName(rank));
  const words = remapWordsToTightClip(transcript.words, cuts?.keep ?? [{ start: clip.start, end: clip.end }]);
  if (words.length === 0) return { captioned: false, reason: "Nobody speaks in this clip." };

  const { width, height } = await readClipSize(path.join(jobFolder, sourceFileName));
  const { lines, frames } = buildCaptionTimeline({ words, preset, width, height });

  const outputFileName = getCaptionedVideoFileName(rank);
  try {
    await drawFrames({
      jobFolder,
      sourceFileName,
      outputFileName,
      workName: `captions-${rank}`,
      blank: await renderBlankFrame({ width, height }),
      frames: await Promise.all(
        frames.map(async (frame) => ({
          start: frame.start,
          end: frame.end,
          png: await renderCaptionFrame({ preset, line: lines[frame.lineIndex], wordIndex: frame.wordIndex, scale: frame.scale, width, height }),
        })),
      ),
    });
  } catch (error) {
    if (/ffmpeg was not found/.test(error.message)) throw error;
    throw new Error("The captions could not be added to the video.", { cause: error });
  }

  await stat(path.join(jobFolder, outputFileName));
  return { captioned: true, videoFileName: outputFileName };
}

function getStyle(id) {
  const preset = CAPTION_STYLE_PRESETS.find((candidate) => candidate.id === id);
  if (!preset) {
    const names = CAPTION_STYLE_PRESETS.map((candidate) => candidate.id).join(", ");
    throw new Error(`CAPTION_STYLE "${id}" is not a caption style. Choose one of: ${names}.`);
  }
  return preset;
}
