import { copyFile, stat } from "node:fs/promises";
import path from "node:path";
import { getReframeVideoFileName, readClipSize } from "../reframe/renderReframe.js";
import { drawStill } from "../text-overlay/overlayImages.js";
import { renderHookFrame } from "../text-overlay/renderTextFrames.js";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { getClipFileName } from "./cutClip.js";
import { getHookStyleId } from "./hookStyleChoice.js";
import { getCoverFileName, makeCover } from "./makeCover.js";
import { HOOK_OFF, hookPresetOf } from "./hookStylePresets.js";
import { getHooksFileName } from "./writeHooks.js";

export { getCoverFileName };

export function getHookVideoFileName(rank) {
  return `hook-${rank}.mp4`;
}

/*
  Hook Overlay, Step 3: draw the chosen hook.

  - The hook is drawn by our own code as one see-through picture (text-overlay/renderTextFrames.js) and FFmpeg lays it over the video
    with its plain "overlay" filter. The look (font, colour, box) is one of the styles the user picks (see hookStyleChoice.js), the fonts
    are the free ones in the project's "fonts" folder. Sizes are a percentage of the video, so it looks the same on any size.
  - On the plain clip (the old Hook Overlay feature) the hook stays `seconds` seconds, fading in and out.
  - With `cover: true` (the final short) the hook is not shown while the short plays. It is only on the cover page, which is the
    first frame of the video (see makeCover.js).
  - The sound is copied as it is. Only the picture is re-encoded.
*/
export async function overlayHook(jobId, rank, { sourceFileName = getClipFileName(rank), outputFileName = getHookVideoFileName(rank), cover = false } = {}) {
  const jobFolder = getJobFolder(jobId);
  // These files are made while the app runs. Without the note the build cannot tell which are meant and packs the whole project.
  const inJob = (name) => path.join(/*turbopackIgnore: true*/ jobFolder, name);
  const styleId = await getHookStyleId(jobId, rank);
  if (cover) {
    // no hook look picked: the cover is the best picture without text
    const hookLine = hookPresetOf(styleId);
    const hooks = hookLine ? await readJobJson(jobId, getHooksFileName(rank)) : null;
    return makeCover(jobId, rank, { sourceFileName, pictureFileName: getReframeVideoFileName(rank), outputFileName, hookLine, hookText: hooks ? hooks.hooks[hooks.chosen] : null });
  }
  if (styleId === HOOK_OFF) {
    // "No hook": nothing is drawn, the video is passed on as it is.
    await copyFile(inJob(sourceFileName), inJob(outputFileName));
    const { size } = await stat(inJob(outputFileName));
    return { videoFileName: outputFileName, sizeBytes: size };
  }
  const { hooks, chosen } = await readJobJson(jobId, getHooksFileName(rank));
  const hookLine = hookPresetOf(styleId); // the look has the font, colours, position and seconds of a hook line

  const { width, height } = await readClipSize(inJob(sourceFileName));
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

  const { size } = await stat(inJob(outputFileName));
  return { videoFileName: outputFileName, sizeBytes: size };
}
