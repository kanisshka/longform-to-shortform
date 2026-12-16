import { execFile } from "node:child_process";
import { stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { CAPTION_STYLE_PRESETS } from "../caption-styles/captionStylePresets.js";
import { getFontsDirOption } from "../captions/fontsFolder.js";
import { readClipSize } from "../reframe/renderReframe.js";
import { getJobFolder, readJobJson } from "../viral-clip-detection/jobStorage.js";
import { buildHookAss } from "./buildHookAss.js";
import { getClipFileName } from "./cutClip.js";
import { getHookStyleId } from "./hookStyleChoice.js";
import { getHooksFileName } from "./writeHooks.js";

const execFileAsync = promisify(execFile);

export function getHookVideoFileName(rank) {
  return `hook-${rank}.mp4`;
}

/*
  Hook Overlay, Step 3: draw the chosen hook on the first seconds of the clip.

  - The hook is written as a subtitle file (hook-<rank>.ass, see buildHookAss.js) and FFmpeg draws it with its "ass" filter.
    So the text of every line is centred, its quotes, colons or percent signs can never break the FFmpeg command,
    and the look (font, colour, box, position, how long it stays) is one of the styles the user picks on the clip's card
    (see hookStyleChoice.js). The fonts are the free ones in the project's "fonts" folder, the same on every computer.
  - The size of everything is a percentage of the video's size, so the hook looks the same on a small and a big video.
  - The sound is copied as it is. Only the picture is re-encoded.
  - By default it draws on the plain clip. The final short (see features/final-short) draws on the vertical video instead,
    and says so with `sourceFileName` and `outputFileName`.
*/
export async function overlayHook(jobId, rank, { sourceFileName = getClipFileName(rank), outputFileName = getHookVideoFileName(rank) } = {}) {
  const { hooks, chosen } = await readJobJson(jobId, getHooksFileName(rank));
  const jobFolder = getJobFolder(jobId);
  const styleId = await getHookStyleId(jobId, rank);
  const { hookLine } = CAPTION_STYLE_PRESETS.find((preset) => preset.id === styleId);

  const { width, height } = await readClipSize(path.join(jobFolder, sourceFileName));
  const assFileName = `hook-${rank}.ass`;
  await writeFile(path.join(jobFolder, assFileName), buildHookAss({ text: hooks[chosen], hookLine, width, height }), "utf8");

  try {
    // Run inside the job folder, so the file names need no folder path.
    await execFileAsync(
      "ffmpeg",
      [
        "-v", "error",
        "-y",
        "-i", sourceFileName,
        "-vf", `ass=${assFileName}:${getFontsDirOption(jobFolder)}`,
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
