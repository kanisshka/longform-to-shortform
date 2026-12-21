import { friendlyVideoTitle } from "@/features/video-title/videoTitle";

/*
  Putting a video on the server, from a link or from a file. Used by the landing page and by the tool's first step, so both behave the
  same. Neither function starts any work: they give back `{ jobId, label }` (a short readable title) when the video is on the server,
  or throw an Error whose text is already plain language, ready to show.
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

// `url` must already be checked (checkVideoLink). `onProgress(percent)` is called as the download moves.
export async function addVideoFromLink(url, onProgress = () => {}) {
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

// `file` must already be checked (getVideoFileError).
export async function addVideoFile(file) {
  let response;
  try {
    response = await fetch("/api/clip-detection/jobs", {
      method: "POST",
      headers: { "X-File-Name": encodeURIComponent(file.name) },
      body: file, // the file itself, so the server can save it while it streams in
    });
  } catch {
    throw new Error(UPLOAD_OFFLINE);
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? UPLOAD_FAILED);
  return { jobId: result.jobId, label: friendlyVideoTitle(file.name, Infinity) };
}
