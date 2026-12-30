import { myPlan } from "@/features/plans/myPlan";
import { whyNot } from "@/features/plans/planRules";
import { friendlyVideoTitle } from "@/features/video-title/videoTitle";
import { lengthProblem } from "./videoRules";

/*
  Putting a video on the server, from a link or from a file. Used by the landing page and by the tool's first step, so both behave the
  same. Neither function starts any work: they give back `{ jobId, label }` (a short readable title) when the video is on the server
  and has passed the checks (length, sound, speech), or throw an Error whose text is already plain language, ready to show.
*/
export const LINK_FAILED = "We couldn't download your video. Please try again.";
export const LINK_OFFLINE = "We couldn't download your video. Please check your internet connection and try again.";
export const UPLOAD_FAILED = "We couldn't upload your video. Please try again.";
export const UPLOAD_OFFLINE = "We couldn't upload your video. Please check your internet connection and try again.";

// Reads a streamed answer and calls `onMessage` with each line, turned from JSON text into an object.
async function readLines(body, onMessage) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let unfinished = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (unfinished + decoder.decode(value, { stream: true })).split("\n");
    unfinished = lines.pop(); // the last piece may be half a line
    for (const line of lines) {
      if (line.trim() !== "") onMessage(JSON.parse(line));
    }
  }
  if (unfinished.trim() !== "") onMessage(JSON.parse(unfinished));
}

// The length of a chosen file, read by the browser itself, so a video that is too short is refused before it is uploaded.
// null when the browser cannot tell (some .mkv and .mov files); the server checks every video again anyway.
function readLengthInBrowser(file) {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const address = URL.createObjectURL(file);
    const done = (seconds) => {
      clearTimeout(timer);
      video.removeAttribute("src"); // let go of the file before its address is cancelled, or the browser reports it missing
      video.load();
      URL.revokeObjectURL(address);
      resolve(seconds);
    };
    const timer = setTimeout(() => done(null), 5000);
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = () => done(null);
    video.src = address;
  });
}

// `url` must already be checked (checkVideoLink). `onProgress(percent)` is called as the download moves, and `onChecking()` once it
// is downloaded and being looked at.
export async function addVideoFromLink(url, onProgress = () => {}, onChecking = () => {}) {
  let response;
  try {
    response = await fetch("/api/clip-detection/jobs/from-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
  } catch {
    throw new Error(LINK_OFFLINE);
  }
  if (!response.ok || !response.body) {
    const result = await response.json().catch(() => ({}));
    throw new Error(result.error ?? LINK_FAILED);
  }

  // The server sends one JSON message per line: {progress}, then {jobId, title} or {error} as the last ones.
  let jobId = null;
  let title = null;
  let failure = null;
  try {
    await readLines(response.body, (message) => {
      if (typeof message.progress === "number") onProgress(message.progress);
      if (message.checking) onChecking();
      if (message.jobId) jobId = message.jobId;
      if (message.title) title = message.title;
      if (message.error) failure = message.error;
    });
  } catch {
    throw new Error(LINK_OFFLINE);
  }
  if (failure || !jobId) throw new Error(failure ?? LINK_FAILED);
  return { jobId, label: title ?? "Your video" };
}

// Sends the file and gives back the server's answer. XMLHttpRequest, because fetch cannot tell how much of a file has gone.
function sendFile(file, onProgress, onChecking) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/clip-detection/jobs");
    request.setRequestHeader("X-File-Name", encodeURIComponent(file.name));
    request.responseType = "json";
    request.upload.onprogress = (event) => event.lengthComputable && onProgress(Math.floor((event.loaded / event.total) * 100));
    request.upload.onload = () => onChecking();
    request.onload = () => resolve({ ok: request.status >= 200 && request.status < 300, result: request.response ?? {} });
    request.onerror = () => reject(new Error(UPLOAD_OFFLINE));
    request.send(file); // the file itself, so the server can save it while it streams in
  });
}

// `file` must already be checked (getVideoFileError). `onProgress(percent)` is called as the file is sent, and `onChecking()`
// once it has arrived and is being looked at.
export async function addVideoFile(file, onProgress = () => {}, onChecking = () => {}) {
  const seconds = (await readLengthInBrowser(file)) ?? NaN;
  // what the plan does not allow is said before the file is sent (the server decides again)
  const problem = lengthProblem(seconds) ?? whyNot((await myPlan()).account, seconds);
  if (problem) throw new Error(problem);

  const { ok, result } = await sendFile(file, onProgress, onChecking);
  if (!ok) throw new Error(result.error ?? UPLOAD_FAILED);
  return { jobId: result.jobId, label: friendlyVideoTitle(file.name, Infinity) };
}
