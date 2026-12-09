import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { findJob, getJobFolder } from "./jobStorage.js";
import { getFileExtension } from "./uploadRules.js";

const VIDEO_TYPES = {
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska",
};

/*
  Sends a job's uploaded video to the browser, for the player on the results page.

  A video player doesn't download the whole file before playing. It asks for pieces
  ("send me the bytes from 5,000,000 on"), so it can start at once and jump to any moment.
  That is called a Range request. Answering it is what lets a click on a clip jump the video there.

  Returns a standard Response, or null when there is no such job.
*/
// `fileName` is the uploaded video unless the caller names another file of the job (a made clip).
// Callers must build that name themselves, never take it from the request.
export async function createVideoResponse(jobId, rangeHeader, fileName) {
  const job = await findJob(jobId);
  if (!job) return null;

  const videoFileName = fileName ?? job.videoFileName;
  const filePath = path.join(getJobFolder(jobId), videoFileName);
  const { size } = await stat(filePath);
  const headers = {
    "Content-Type": VIDEO_TYPES[getFileExtension(videoFileName)] ?? "application/octet-stream",
    "Accept-Ranges": "bytes",
  };

  const range = parseByteRange(rangeHeader, size);
  if (range?.unsatisfiable) {
    return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
  }

  const { start, end } = range ?? { start: 0, end: size - 1 };
  headers["Content-Length"] = String(end - start + 1);
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;

  // The file is sent piece by piece as it is read, so even a big video never has to fit in memory.
  const body = Readable.toWeb(createReadStream(filePath, { start, end }));
  return new Response(body, { status: range ? 206 : 200, headers });
}

/*
  Reads a Range header: "bytes=1000-1999", "bytes=1000-" (up to the end) or "bytes=-500" (the last 500 bytes).

  Returns { start, end } (both bytes included),
  or { unsatisfiable: true } when the range lies outside the file,
  or null when there is no usable range, which means: send the whole file.
*/
export function parseByteRange(rangeHeader, fileSize) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader ?? "");
  if (!match || (!match[1] && !match[2])) return null;

  const [, first, last] = match;
  const start = first ? Number(first) : Math.max(fileSize - Number(last), 0);
  const end = first && last ? Math.min(Number(last), fileSize - 1) : fileSize - 1;

  return start > end ? { unsatisfiable: true } : { start, end };
}
