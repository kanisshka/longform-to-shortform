import { execFile } from "node:child_process";
import { access, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { getClipFileName } from "./cutClip.js";
import { getHooksFileName } from "./writeHooks.js";
import { wrapHook } from "./hookText.js";

const execFileAsync = promisify(execFile);

const HOOK_SECONDS = 3; // how long the text stays on screen
const FONT_PATH = process.env.HOOK_FONT || path.join(process.env.SystemRoot || "C:\\Windows", "Fonts", "arialbd.ttf");

export function getHookVideoFileName(rank) {
  return `hook-${rank}.mp4`;
}

/*
  Hook Overlay, Step 3: draw the chosen hook on the first 3 seconds of the clip.

  - The text is written to a small text file and FFmpeg reads it from there ("textfile"),
    so quotes, colons or percent signs in a hook can never break the FFmpeg command.
  - The size of everything is worked out from the video's width, so the hook looks the
    same on a small and a big video: white bold text, a black outline and a dark box behind it,
    centred near the top.
  - The sound is copied as it is. Only the picture is re-encoded.
  - By default it draws on the plain clip. The final short (see features/final-short) draws on the vertical video instead,
    and says so with `sourceFileName` and `outputFileName`.
*/
export async function overlayHook(jobId, rank, { sourceFileName = getClipFileName(rank), outputFileName = getHookVideoFileName(rank) } = {}) {
  const { hooks, chosen } = await readJobJson(jobId, getHooksFileName(rank));
  const jobFolder = getJobFolder(jobId);
  const textFileName = `hook-${rank}.txt`;

  await access(FONT_PATH).catch(() => {
    throw new Error(`The font file for the hook text was not found (${FONT_PATH}).`);
  });

  const width = await readVideoWidth(path.join(jobFolder, sourceFileName));
  const fontSize = Math.max(14, Math.round(width / 20));
  const charsPerLine = 26;

  await writeFile(path.join(jobFolder, textFileName), wrapHook(hooks[chosen], charsPerLine), "utf8");

  const filter = [
    // ":" separates options, so the drive letter's colon must be escaped. FFmpeg reads escapes
    // twice (once for the filter, once for the option), so the backslash is doubled: C\\:/...
    `drawtext=fontfile=${FONT_PATH.replace(/\\/g, "/").replace(":", "\\\\:")}`,
    `textfile=${textFileName}`,
    "expansion=none", // draw the text exactly as written
    `fontsize=${fontSize}`,
    "fontcolor=white",
    `borderw=${Math.max(1, Math.round(fontSize / 12))}`,
    "bordercolor=black",
    "box=1",
    "boxcolor=black@0.45",
    `boxborderw=${Math.round(fontSize / 2)}`,
    `line_spacing=${Math.round(fontSize / 5)}`,
    "x=(w-text_w)/2",
    "y=h*0.1",
    `enable='between(t,0,${HOOK_SECONDS})'`,
  ].join(":");

  try {
    // Run inside the job folder, so the file names above need no folder path.
    await execFileAsync(
      "ffmpeg",
      [
        "-v", "error",
        "-y",
        "-i", sourceFileName,
        "-vf", filter,
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p",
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
    throw new Error("The hook could not be drawn on the clip.", { cause: error });
  }

  const { size } = await stat(path.join(jobFolder, outputFileName));
  return { videoFileName: outputFileName, sizeBytes: size };
}

async function readVideoWidth(videoPath) {
  try {
    const { stdout } = await execFileAsync("ffprobe", [
      "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width", "-of", "csv=p=0", videoPath,
    ]);
    const width = Number(stdout.trim());
    if (width > 0) return width;
  } catch {
    // fall through to the message below
  }
  throw new Error("The clip could not be read as a video.");
}
