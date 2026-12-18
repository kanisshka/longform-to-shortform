import { copyFile, stat } from "node:fs/promises";
import path from "node:path";
import { readClipSize } from "../reframe/renderReframe.js";
import { drawStill } from "../text-overlay/overlayImages.js";
import { renderHookFrame } from "../text-overlay/renderTextFrames.js";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { getClipFileName } from "./cutClip.js";
import { getHookStyleId } from "./hookStyleChoice.js";
import { HOOK_OFF, hookPresetOf } from "./hookStylePresets.js";
import { getHooksFileName } from "./writeHooks.js";

export function getHookVideoFileName(rank) {
  return `hook-${rank}.mp4`;
}

/*
  Hook Overlay, Step 3: draw the chosen hook on the first seconds of the clip.

  - The hook is drawn by our own code as one see-through picture (text-overlay/renderTextFrames.js) and FFmpeg lays it over the
    first seconds with its plain "overlay" filter, fading it in and out. No FFmpeg subtitle or font feature is needed, every line
    is centred, quotes, colons or percent signs can never break the FFmpeg command, and the look (font, colour, box, position,
    how long it stays) is one of the styles the user picks on the clip's card (see hookStyleChoice.js). The fonts are the free
    ones in the project's "fonts" folder, the same on every computer.
  - The size of everything is a percentage of the video's size, so the hook looks the same on a small and a big video.
  - The sound is copied as it is. Only the picture is re-encoded.
  - By default it draws on the plain clip. The final short (see features/final-short) draws on the vertical video instead,
    and says so with `sourceFileName` and `outputFileName`.
*/
export async function overlayHook(jobId, rank, { sourceFileName = getClipFileName(rank), outputFileName = getHookVideoFileName(rank) } = {}) {
  const jobFolder = getJobFolder(jobId);
  const styleId = await getHookStyleId(jobId, rank);
  if (styleId === HOOK_OFF) {
    // "No hook": nothing is drawn, the video is passed on as it is.
    await copyFile(path.join(jobFolder, sourceFileName), path.join(jobFolder, outputFileName));
    const { size } = await stat(path.join(jobFolder, outputFileName));
    return { videoFileName: outputFileName, sizeBytes: size };
  }
  const { hooks, chosen } = await readJobJson(jobId, getHooksFileName(rank));
  const hookLine = hookPresetOf(styleId); // the look has the font, colours, position and seconds of a hook line

  const { width, height } = await readClipSize(path.join(jobFolder, sourceFileName));
  try {
    await drawStill({
      jobFolder,
      sourceFileName,
      outputFileName,
      workName: `hook-${rank}`,
      png: await renderHookFrame({ text: hooks[chosen], hookLine, width, height }),
      seconds: hookLine.seconds,
    });
  } catch (error) {
    if (/ffmpeg was not found/.test(error.message)) throw error;
    throw new Error("The hook could not be drawn on the clip.", { cause: error });
  }

  const { size } = await stat(path.join(jobFolder, outputFileName));
  return { videoFileName: outputFileName, sizeBytes: size };
}
