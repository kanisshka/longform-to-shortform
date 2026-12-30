import { spawn } from "node:child_process";
import { readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import { lengthProblem } from "../add-video/videoRules.js";
import { expiryTimeFor } from "../expiry/trialExpiry.js";
import { keepYtDlpCurrent, prepareVideoTools, toolPath } from "../video-tools/videoTools.js";
import { createJobFolder, getJobFolder, writeJobJson } from "../viral-clip-detection/jobStorage.js";
import { ALLOWED_VIDEO_EXTENSIONS, getFileExtension } from "../viral-clip-detection/uploadRules.js";
import { makeProgressTracker, PROGRESS_TEMPLATE } from "./downloadProgress.js";
import { checkVideoLink } from "./linkRules.js";

// Same limits as an uploaded video: 1 minute to 2 hours (features/add-video/videoRules.js) and at most 4 GB.
const MAX_FILE_SIZE = "4G";
const MAX_FILE_BYTES = 4 * 1024 ** 3;
const LOOK_UP_TIMEOUT_MS = 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60 * 1000;

// Which files to take. FORMAT_ORDER is what counts as better: 1080p (never more if it can be helped), then H.264 (plays
// everywhere and is quick to read), then a plain file over a stream (smaller on YouTube, and its size is known, so the
// progress bar is right).
const FORMAT_ORDER = "res:1080,vcodec:h264,proto";

// Twitch and other streaming sites send 1080p at a very high bitrate, and --max-filesize cannot stop such a download.
// So when the length is known, we first ask only for pictures light enough (tbr = thousands of bits a second) to keep a
// video of that length under 4 GB.
export function formatFor(seconds) {
  const light = seconds > 0 ? `[tbr<=?${Math.floor((0.9 * MAX_FILE_BYTES * 8) / 1000 / seconds)}]` : "";
  return [
    `bv*[height<=1080]${light}+ba[ext=m4a]`, // picture and sound apart, as on YouTube
    `b[height<=1080]${light}`, // both in one, as on Twitch
    "bv*[height<=1080]+ba",
    "b[height<=1080]",
    "b",
  ].join("/");
}

/*
  Video link, Step 1: download the video of a link (YouTube, Twitch and the other sites in linkRules.js) into a new job folder,
  as if it had been uploaded. After this the normal clip detection runs, exactly as for an upload.

  1. The link is checked again (the browser's check can be skipped).
  2. yt-dlp (a free tool; the app downloads its own copy, see features/video-tools) is asked for the video's title and
     length, without downloading, so a video that is too short or too long, or a live stream, is refused in seconds.
  3. yt-dlp downloads it into the job folder as video.mp4. The arguments go in as a list, never one command
     string, so nothing in a link can change the command. If anything fails, the half-made folder is deleted.

  `onProgress(percent)` is called while downloading, with a number from 0 to 99 (the caller shows 100 when we return).
  `planProblem(seconds)` is the sentence for a video the person's plan does not allow (features/plans), or null.
  `runYtDlp` is only there so the automatic tests can use a fake downloader.
*/
export async function downloadVideoLink(link, { runYtDlp = defaultRunYtDlp, onProgress, planProblem = () => null } = {}) {
  const checked = checkVideoLink(link);
  if (checked.error) throw new LinkError(checked.error);

  const info = await lookUpVideo(checked.url, runYtDlp);
  if (info.is_live || info.live_status === "is_live") {
    throw new LinkError("This is a live stream. Please use it after the stream has ended.");
  }
  if (info._type === "playlist") {
    throw new LinkError("This link holds more than one video. Please paste the link of one video.");
  }
  // Some sites do not say how long a video is; then it is checked after the download (features/add-video/checkNewVideo.js).
  const seconds = Number(info.duration ?? NaN);
  const problem = lengthProblem(seconds) ?? planProblem(seconds);
  if (problem) throw new LinkError(problem);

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
      ["--no-playlist", "--no-warnings", "--newline", "--progress-template", PROGRESS_TEMPLATE, "-S", FORMAT_ORDER, "-f", formatFor(Number(info.duration)),
        "--merge-output-format", "mp4", "--max-filesize", MAX_FILE_SIZE, "-o", path.join(jobFolder, "video.%(ext)s"), "--", checked.url],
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
      expiresAt: expiryTimeFor(uploadedAt), // deleted after 24 hours (features/expiry); starting the work on a paid plan keeps it longer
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
  // With the same format rule, the answer describes the files we will really download (the progress bar needs that).
  const args = ["--dump-single-json", "--no-playlist", "--no-warnings", "-S", FORMAT_ORDER, "-f", formatFor(), "--", url];
  const output = await runYtDlp(args, LOOK_UP_TIMEOUT_MS).catch(explainFailure);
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

// The same behaviour on every computer:
// - "--ignore-config": settings someone made for their own yt-dlp are not used.
// - YouTube hides its video addresses behind JavaScript. yt-dlp needs a JavaScript engine to read them, so we give it the
//   Node that is running this app (nothing else to install).
// - "default,-generic": only the readers made for particular sites; never the one that fetches whatever page it is given.
const OWN_SETUP = ["--ignore-config", "--use-extractors", "default,-generic", "--no-js-runtimes", "--js-runtimes", `node:${process.execPath}`];

// Runs our yt-dlp and gives back what it printed. `onLine` (optional) is called with each line as it arrives, for the progress bar.
// On failure the error has `.stderr` (what yt-dlp complained about), `.code` ("ENOENT" = yt-dlp is missing) and `.killed` (timed out).
async function defaultRunYtDlp(args, timeoutMs, onLine) {
  await prepareVideoTools();
  await keepYtDlpCurrent();
  return new Promise((resolve, reject) => {
    const child = spawn(toolPath("yt-dlp"), [...OWN_SETUP, ...cookieArgs(), ...args], { windowsHide: true });
    let stdout = "";
    let stderr = "";
    let unfinishedLine = "";
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      stopProgram(child);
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
      reject(error); // for example ENOENT: yt-dlp is missing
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

// On Windows, yt-dlp.exe starts a second program that does the work. Ending only the first would leave the download
// running, so there "taskkill /t" ends both.
export function stopProgram(child) {
  if (process.platform !== "win32") return void child.kill();
  spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { windowsHide: true }).on("error", () => child.kill());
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
    [/(login required|log in to|logged[- ]in|sign in to view|you need to sign in|requires authentication|access denied|http error 401)/i, "This video can only be opened when signed in. Share it so anyone with the link can watch it, or upload the file."],
    [/unsupported url/i, "This link does not point to a video we can read."],
    [/larger than max-filesize|File is larger/i, "This video is larger than 4 GB."],
    // The website answered and said no. This must come before the next line: these messages also contain "unable to download".
    [/(http error (400|403|429)|page needs to be reloaded|requested format is not available)/i, "The website is not letting us download this video right now. Please upload the video file instead."],
    // Nothing is at that address: a wrong link, or a file that was removed or is not shared.
    [/http error (404|410)/i, "We could not find a video at this link. Check the link, and that anyone who has it can open it."],
    [/(unable to download|getaddrinfo|network|timed out|connection)/i, "The connection to the video's website failed. Check the internet and try again."],
  ].find(([pattern]) => pattern.test(text));
  throw new LinkError(known ? known[1] : "The video could not be downloaded. Please try again.", { cause: error });
}

// The title is only shown on the page (the files have names of our own), so it keeps its punctuation: "1:1", "24/7", "Why?".
// Only control characters and a few signs that no title needs are taken out, and it is kept short.
function cleanTitle(title) {
  const cleaned = String(title ?? "")
    .trim()
    .replace(/\.(mp4|mov|m4v|webm|mkv)$/i, "") // on Drive and Dropbox the title is a file name; our own ending is added
    .replace(/[\\<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return cleaned || "Video";
}
