import { execFile } from "node:child_process";
import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { createJobFolder, getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { ALLOWED_VIDEO_EXTENSIONS, getFileExtension } from "../viral-clip-detection/uploadRules.js";
import { checkVideoLink } from "./linkRules.js";

const execFileAsync = promisify(execFile);

// Same limits as an uploaded video: at most 2 hours (what the free speech-to-text allowance can handle) and 4 GB.
const MAX_VIDEO_SECONDS = 2 * 60 * 60;
const MAX_FILE_SIZE = "4G";
const LOOK_UP_TIMEOUT_MS = 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60 * 1000;

// Up to 1080p, and H.264 + AAC when YouTube has it (plays everywhere); otherwise the best there is.
const FORMAT =
  "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/bv*[height<=1080]+ba/b[height<=1080]/b";

/*
  Video link, Step 1: download the video of a YouTube link into a new job folder, as if it had been uploaded.
  After this the normal clip detection runs, exactly as for an upload.

  1. The link is checked again (the browser's check can be skipped).
  2. yt-dlp (a free tool, like FFmpeg it must be installed) is asked for the video's title and length, without
     downloading, so a video that is too long, or a live stream, is refused in seconds.
  3. yt-dlp downloads it into the job folder as video.mp4. The arguments go in as a list, never one command
     string, so nothing in a link can change the command. If anything fails, the half-made folder is deleted.

  `runYtDlp` is only there so the automatic tests can use a fake downloader.
*/
export async function downloadVideoLink(link, { runYtDlp = defaultRunYtDlp } = {}) {
  const checked = checkVideoLink(link);
  if (checked.error) throw new LinkError(checked.error);

  const info = await lookUpVideo(checked.url, runYtDlp);
  if (info.is_live || info.live_status === "is_live") {
    throw new LinkError("This is a live stream. Please use it after the stream has ended.");
  }
  if (info.duration > MAX_VIDEO_SECONDS) {
    throw new LinkError("This video is longer than 2 hours. Please use a shorter one.");
  }

  const jobId = await createJobFolder();
  const jobFolder = getJobFolder(jobId);
  try {
    await runYtDlp(
      ["--no-playlist", "--no-warnings", "--no-progress", "-f", FORMAT, "--merge-output-format", "mp4", "--max-filesize", MAX_FILE_SIZE,
        "-o", path.join(jobFolder, "video.%(ext)s"), "--", checked.url],
      DOWNLOAD_TIMEOUT_MS,
    ).catch(explainFailure);

    const videoFileName = (await readdir(jobFolder)).find(
      (name) => name.startsWith("video.") && ALLOWED_VIDEO_EXTENSIONS.includes(getFileExtension(name)),
    );
    if (!videoFileName) throw new LinkError("The video could not be downloaded. Please try again.");
    const { size } = await stat(path.join(jobFolder, videoFileName));

    await writeJobJson(jobId, "job.json", {
      jobId,
      originalFileName: `${cleanTitle(info.title)}${getFileExtension(videoFileName)}`,
      videoFileName,
      sizeBytes: size,
      uploadedAt: new Date().toISOString(),
      sourceUrl: checked.url,
    });
    return jobId;
  } catch (error) {
    await rm(jobFolder, { recursive: true, force: true }); // don't leave a half-downloaded video behind
    throw error;
  }
}

// An error whose message is meant to be shown to the user as it is.
export class LinkError extends Error {}

async function lookUpVideo(url, runYtDlp) {
  const output = await runYtDlp(["--dump-single-json", "--no-playlist", "--no-warnings", "--", url], LOOK_UP_TIMEOUT_MS).catch(explainFailure);
  try {
    return JSON.parse(output);
  } catch {
    throw new LinkError("This video could not be read. Please try again.");
  }
}

async function defaultRunYtDlp(args, timeoutMs) {
  const { stdout } = await execFileAsync("yt-dlp", args, { timeout: timeoutMs, maxBuffer: 50 * 1024 * 1024, encoding: "utf8" });
  return stdout;
}

// Turns what went wrong with yt-dlp into a sentence for the user. The technical error stays in the server log.
export function explainFailure(error) {
  if (error instanceof LinkError) throw error;
  if (error.code === "ENOENT") {
    throw new LinkError("yt-dlp was not found. Install it (see the README) and restart the app.", { cause: error });
  }
  if (error.killed || error.signal) {
    throw new LinkError("The download took too long and was stopped. Please try again.", { cause: error });
  }

  const text = String(error.stderr ?? error.message);
  const known = [
    [/private video/i, "This video is private."],
    [/(confirm your age|age-restricted|age restricted)/i, "This video is age-restricted, so it cannot be downloaded."],
    [/(sign in to confirm|not a bot)/i, "YouTube asked this computer to prove it is not a robot, so the video cannot be downloaded right now."],
    [/(not available in your country|blocked it in your country|geo)/i, "This video is not available in your country."],
    [/(video (is )?unavailable|has been removed|does not exist|no longer available)/i, "This video is unavailable. It may have been removed."],
    [/larger than max-filesize|File is larger/i, "This video is larger than 4 GB."],
    [/(unable to download|getaddrinfo|network|timed out|connection)/i, "The connection to YouTube failed. Check the internet and try again."],
  ].find(([pattern]) => pattern.test(text));
  throw new LinkError(known ? known[1] : "The video could not be downloaded. Please try again.", { cause: error });
}

// A title is only used for display, but keep it short and free of characters that are unsafe in file names.
function cleanTitle(title) {
  const cleaned = String(title ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return cleaned || "YouTube video";
}
