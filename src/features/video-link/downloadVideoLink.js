import { spawn } from "node:child_process";
import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { expiryTimeFor } from "../expiry/trialExpiry.js";
import { createJobFolder, getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { ALLOWED_VIDEO_EXTENSIONS, getFileExtension } from "../viral-clip-detection/uploadRules.js";
import { makeProgressTracker, PROGRESS_TEMPLATE } from "./downloadProgress.js";
import { checkVideoLink } from "./linkRules.js";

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

  `onProgress(percent)` is called while downloading, with a number from 0 to 99 (the caller shows 100 when we return).
  `runYtDlp` is only there so the automatic tests can use a fake downloader.
*/
export async function downloadVideoLink(link, { runYtDlp = defaultRunYtDlp, onProgress } = {}) {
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
    // yt-dlp prints a progress line every moment (--newline = one line each); the tracker turns them into a percentage.
    const trackProgress = makeProgressTracker(info);
    let lastPercent = -1;
    const onLine = (line) => {
      const percent = trackProgress(line);
      if (percent !== null && percent !== lastPercent) {
        lastPercent = percent;
        onProgress?.(percent);
      }
    };
    await runYtDlp(
      ["--no-playlist", "--no-warnings", "--newline", "--progress-template", PROGRESS_TEMPLATE, "-f", FORMAT, "--merge-output-format", "mp4",
        "--max-filesize", MAX_FILE_SIZE, "-o", path.join(jobFolder, "video.%(ext)s"), "--", checked.url],
      DOWNLOAD_TIMEOUT_MS,
      onLine,
    ).catch(explainFailure);

    const videoFileName = (await readdir(jobFolder)).find(
      (name) => name.startsWith("video.") && ALLOWED_VIDEO_EXTENSIONS.includes(getFileExtension(name)),
    );
    if (!videoFileName) throw new LinkError("The video could not be downloaded. Please try again.");
    const { size } = await stat(path.join(jobFolder, videoFileName));

    const uploadedAt = new Date().toISOString();
    await writeJobJson(jobId, "job.json", {
      jobId,
      originalFileName: `${cleanTitle(info.title)}${getFileExtension(videoFileName)}`,
      videoFileName,
      sizeBytes: size,
      uploadedAt,
      expiresAt: expiryTimeFor(uploadedAt), // free trial: deleted after 24 hours (features/expiry)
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

// YouTube sometimes refuses a computer ("Sign in to confirm you're not a bot"). The free fix is to let yt-dlp use the cookies of a
// browser where the owner is signed in to YouTube, set in .env.local (see .env.example). Nothing is set by default.
const COOKIE_BROWSERS = ["firefox", "edge", "chrome", "chromium", "brave", "opera", "vivaldi", "safari"];
export function cookieArgs(env = process.env) {
  const file = (env.YTDLP_COOKIES_FILE ?? "").trim();
  if (file) return ["--cookies", file];
  const browser = (env.YTDLP_COOKIES_FROM_BROWSER ?? "").trim().toLowerCase();
  return COOKIE_BROWSERS.includes(browser) ? ["--cookies-from-browser", browser] : [];
}

// Runs yt-dlp and gives back what it printed. `onLine` (optional) is called with each line as it arrives, for the progress bar.
// On failure the error has `.stderr` (what yt-dlp complained about), `.code` ("ENOENT" = yt-dlp is not installed) and `.killed` (timed out).
function defaultRunYtDlp(args, timeoutMs, onLine) {
  return new Promise((resolve, reject) => {
    const child = spawn("yt-dlp", [...cookieArgs(), ...args], { windowsHide: true });
    let stdout = "";
    let stderr = "";
    let unfinishedLine = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      child.kill();
    }, timeoutMs);

    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      if (!onLine) {
        stdout += chunk; // the look-up answer (JSON) is read from here
        return;
      }
      // A chunk can end in the middle of a line: keep the unfinished part for the next chunk.
      const lines = (unfinishedLine + chunk).split(/\r?\n/);
      unfinishedLine = lines.pop();
      lines.forEach(onLine);
    });
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-20000); // only the end matters, and memory stays small
    });

    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error); // for example ENOENT: yt-dlp is not installed
    });
    child.on("close", (exitCode) => {
      clearTimeout(timer);
      if (exitCode === 0) return resolve(stdout);
      const error = new Error(`yt-dlp stopped with code ${exitCode}`);
      error.stderr = stderr;
      error.killed = timedOut;
      reject(error);
    });
  });
}

// Turns what went wrong with yt-dlp into a sentence for the user. The technical error stays in the server log.
export function explainFailure(error) {
  if (error instanceof LinkError) throw error;
  if (error.code === "ENOENT") {
    throw new LinkError("Adding a video from a link isn't available right now. Please upload your video file instead.", { cause: error });
  }
  if (error.killed || error.signal) {
    throw new LinkError("The download took too long and was stopped. Please try again.", { cause: error });
  }

  const text = String(error.stderr ?? error.message);
  const known = [
    [/private video/i, "This video is private."],
    [/(confirm your age|age-restricted|age restricted)/i, "This video is age-restricted, so it cannot be downloaded."],
    [/(sign in to confirm|not a bot)/i, "YouTube is not letting us download this video right now. Please upload the video file instead."],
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
