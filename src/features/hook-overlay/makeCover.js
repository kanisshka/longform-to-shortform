import { execFile } from "node:child_process";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { readClipSize } from "../reframe/renderReframe.js";
import { getReframePlanFileName } from "../reframe/detectFaces.js";
import { getHookPosition } from "./hookStyleChoice.js";
import { drawStill } from "../text-overlay/overlayImages.js";
import { renderHookFrame } from "../text-overlay/renderTextFrames.js";
import { hookBlock } from "../text-overlay/textBlocks.js";
import { getJobFolder, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { faceRectOnCover, hookHeightShare, pickCoverTime, placeHookAwayFromFace } from "./coverPlacement.js";
import { hookPositionPercent } from "./hookStylePresets.js";

const execFileAsync = promisify(execFile);

export const getCoverFileName = (rank) => `cover-${rank}.jpg`;

// The cover is laid over the first moments of the video, so the first frame of the file is the cover. It covers a bit more than one
// frame, because the first frame of a video can start slightly after 0 (and a video must not get longer, so nothing is inserted).
const COVER_SECONDS = 0.1;

/*
  The cover page of a short:
    1. the best moment of the clip is picked (a big, clear face; see pickCoverTime in coverPlacement.js),
    2. its picture is taken from `pictureFileName` (the vertical video WITHOUT captions: the cover has the hook only) and the hook is drawn on it, at the place the user chose (top, middle, bottom),
       moved off the speaker's face,
    3. that picture is saved as cover-<rank>.jpg and laid over the first 0.1 seconds of the video. The short then plays on with its
       own flow (captions only, no hook).
  `hookText` is null when there is no hook: the cover is then just the picture. The sound and the length of the video do not change.
*/
export async function makeCover(jobId, rank, { sourceFileName, pictureFileName = sourceFileName, outputFileName, hookLine, hookText }) {
  const jobFolder = getJobFolder(jobId);
  const work = path.join(jobFolder, `cover-work-${rank}`);
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  try {
    const plan = await readJobJsonIfExists(jobId, getReframePlanFileName(rank));
    const at = pickCoverTime(plan);
    const run = (args) => execFileAsync("ffmpeg", ["-v", "error", "-y", ...args], { cwd: jobFolder, maxBuffer: 10_000_000 });
    const dir = path.basename(work);
    await run(["-ss", String(at), "-i", pictureFileName, "-frames:v", "1", `${dir}/base.png`]);

    if (hookText) {
      const { width, height } = await readClipSize(path.join(jobFolder, pictureFileName));
      const wanted = hookPositionPercent(await getHookPosition(jobId, rank)) / 100;
      const block = hookBlock({ text: hookText, hookLine, width, height });
      const centre = placeHookAwayFromFace({ wanted, hookHeight: hookHeightShare(block, height), face: faceRectOnCover(plan, at) });
      const png = await renderHookFrame({ text: hookText, hookLine: { ...hookLine, topPercent: centre * 100 }, width, height });
      await writeFile(path.join(work, "hook.png"), png);
      await run(["-i", `${dir}/base.png`, "-i", `${dir}/hook.png`, "-filter_complex", "overlay=format=auto", "-frames:v", "1", `${dir}/cover.png`]);
    } else {
      await run(["-i", `${dir}/base.png`, "-frames:v", "1", `${dir}/cover.png`]);
    }
    await run(["-i", `${dir}/cover.png`, "-q:v", "2", getCoverFileName(rank)]);
    await drawStill({
      jobFolder,
      sourceFileName,
      outputFileName,
      workName: `cover-${rank}`,
      png: await readFile(path.join(work, "cover.png")),
      seconds: COVER_SECONDS,
      fadeIn: 0,
      fadeOut: 0,
    });
  } catch (error) {
    if (error.code === "ENOENT") throw new Error("ffmpeg was not found. Check that FFmpeg is installed and on the PATH.");
    throw new Error("The cover page could not be made.", { cause: error });
  } finally {
    await rm(work, { recursive: true, force: true });
  }
  const { size } = await stat(path.join(jobFolder, outputFileName));
  return { videoFileName: outputFileName, sizeBytes: size };
}
