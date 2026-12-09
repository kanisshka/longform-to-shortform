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

  - "crop" cuts the window out. A small command file ("sendcmd") tells it where the window is at each moment,
    so FFmpeg moves it along the path while it renders. With no face to follow, the window just stays in the centre.
  - The result is scaled to 720 x 1280 (the tall size of Shorts, Reels and TikTok). The sound is copied as it is.
*/
export async function renderReframe(jobId, rank) {
  const plan = await readJobJson(jobId, getReframePlanFileName(rank));
  const jobFolder = getJobFolder(jobId);
  const clipFileName = getClipFileName(rank);
  const commandFileName = `reframe-${rank}.cmd`;
  const outputFileName = getReframeVideoFileName(rank);
  const [first, ...rest] = plan.keyframes;

  const filters = [];
  if (rest.length > 0) {
    // One line per moment: "<seconds> crop@window x <left>, crop@window y <top>;"
    const commands = rest.map(({ t, x, y }) => `${t} crop@window x ${x}, crop@window y ${y};`).join("\n");
    await writeFile(path.join(jobFolder, commandFileName), commands, "utf8");
    filters.push(`sendcmd=f=${commandFileName}`);
  }
  filters.push(
    `crop@window=w=${plan.crop.width}:h=${plan.crop.height}:x=${first.x}:y=${first.y}`,
    `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:flags=lanczos`,
    "setsar=1",
  );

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
