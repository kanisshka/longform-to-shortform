import { execFile } from "node:child_process";
import { stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { getClipFileName } from "../hook-overlay/cutClip.js";
import { getReframePlanFileName } from "./detectFaces.js";

const execFileAsync = promisify(execFile);

const OUTPUT_WIDTH = 720;
const OUTPUT_HEIGHT = 1280;

export function getReframeVideoFileName(rank) {
  return `reframe-${rank}.mp4`;
}

/*
  AI Reframe, Step 3: cut the 9:16 window out of the clip, following the planned path.

  - The whole picture is first scaled up by the amount the window will be scaled up anyway, so that the window is
    exactly 720 x 1280 (the tall size of Shorts, Reels and TikTok). Then "crop" cuts the window out.
    Doing it in this order matters: "crop" can only move in whole pixels, and in the big picture one pixel is a
    fraction of a pixel of the original, so the window glides instead of jumping a few pixels at a time.
  - A small command file ("sendcmd") tells "crop" where the window is for every picture of the video (the path has
    30 positions a second), so FFmpeg moves it along the path while it renders.
    With no face to follow, the window just stays in the centre.
  - The sound is copied as it is.
*/
export async function renderReframe(jobId, rank) {
  const plan = await readJobJson(jobId, getReframePlanFileName(rank));
  const jobFolder = getJobFolder(jobId);
  const clipFileName = getClipFileName(rank);
  const commandFileName = `reframe-${rank}.cmd`;
  const outputFileName = getReframeVideoFileName(rank);
  const [first, ...rest] = plan.keyframes;

  // The plan counts in pixels of the clip. The big picture is the clip scaled by the same amount as the window.
  const { width: clipWidth, height: clipHeight } = await readClipSize(path.join(jobFolder, clipFileName));
  const scaleX = OUTPUT_WIDTH / plan.crop.width;
  const scaleY = OUTPUT_HEIGHT / plan.crop.height;
  const bigWidth = Math.max(OUTPUT_WIDTH, Math.round(clipWidth * scaleX));
  const bigHeight = Math.max(OUTPUT_HEIGHT, Math.round(clipHeight * scaleY));
  const inBigPicture = ({ x, y }) => ({
    x: clamp(Math.round(x * scaleX), 0, bigWidth - OUTPUT_WIDTH),
    y: clamp(Math.round(y * scaleY), 0, bigHeight - OUTPUT_HEIGHT),
  });

  const filters = [`scale=${bigWidth}:${bigHeight}:flags=lanczos`];
  if (rest.length > 0) {
    // One line per moment: "<seconds> crop@window x <left>, crop@window y <top>;"
    const commands = rest
      .map((key) => ({ t: key.t, ...inBigPicture(key) }))
      .map(({ t, x, y }) => `${t} crop@window x ${x}, crop@window y ${y};`)
      .join("\n");
    await writeFile(path.join(jobFolder, commandFileName), commands, "utf8");
    filters.push(`sendcmd=f=${commandFileName}`);
  }
  const start = inBigPicture(first);
  filters.push(`crop@window=w=${OUTPUT_WIDTH}:h=${OUTPUT_HEIGHT}:x=${start.x}:y=${start.y}`, "setsar=1");

  try {
    // Run inside the job folder, so the file names need no folder path (and no drive letter, which FFmpeg filters dislike).
    await execFileAsync(
      "ffmpeg",
      [
        "-v", "error",
        "-y",
        "-i", clipFileName,
        "-vf", filters.join(","),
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
    throw new Error("The vertical video could not be made.", { cause: error });
  }

  const { size } = await stat(path.join(jobFolder, outputFileName));
  return { videoFileName: outputFileName, sizeBytes: size };
}

const clamp = (value, low, high) => Math.min(Math.max(value, low), high);

export async function readClipSize(clipPath) {
  const { stdout } = await execFileAsync("ffprobe", [
    "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", clipPath,
  ]).catch((error) => {
    throw new Error("The clip could not be read as a video.", { cause: error });
  });
  const [width, height] = stdout.trim().split(",").map(Number);
  if (!(width > 0 && height > 0)) throw new Error("The clip could not be read as a video.");
  return { width, height };
}
