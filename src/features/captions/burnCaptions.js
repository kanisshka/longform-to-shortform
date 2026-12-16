import { execFile } from "node:child_process";
import { stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getCutsFileName } from "../hook-overlay/cutClip.js";
import { remapWordsToTightClip } from "../hook-overlay/tightenClip.js";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { getReframeVideoFileName, readClipSize } from "../reframe/renderReframe.js";
import { getJobFolder, readJobJson, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { buildAss } from "./buildAss.js";
import { CAPTIONS_OFF, getCaptionStyleId } from "./captionChoice.js";
import { getFontsDirOption } from "./fontsFolder.js";

const execFileAsync = promisify(execFile);

export function getCaptionedVideoFileName(rank) {
  return `captioned-${rank}.mp4`;
}

/*
  Word-by-word captions, Step 3: burn the captions into the vertical video.

  1. The words spoken in the clip are taken from transcript.json and moved onto the clip's own timeline
     (the clip may have had silences cut out, see hook-overlay/tightenClip.js and clip-<rank>-cuts.json).
  2. buildAss.js writes captions-<rank>.ass with the chosen style.
  3. FFmpeg draws it onto the video with its "ass" filter, using the free fonts in the project's "fonts" folder,
     so the captions look the same on every computer. The sound is copied as it is.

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
  const assFileName = `captions-${rank}.ass`;
  await writeFile(path.join(jobFolder, assFileName), buildAss({ words, preset, width, height }), "utf8");

  // FFmpeg runs inside the job folder, so the file names need no folder path.
  const outputFileName = getCaptionedVideoFileName(rank);
  try {
    await execFileAsync(
      "ffmpeg",
      [
        "-v", "error",
        "-y",
        "-i", sourceFileName,
        "-vf", `ass=${assFileName}:${getFontsDirOption(jobFolder)}`,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-movflags", "+faststart",
        outputFileName,
      ],
      { cwd: jobFolder },
    );
  } catch (error) {
    if (error.code === "ENOENT") {
      throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    }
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
