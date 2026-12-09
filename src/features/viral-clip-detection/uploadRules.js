/*
  Which videos can be uploaded.

  Used in two places:
  - the browser, to show an error before a big file starts uploading;
  - the server, which is the check that really counts (browser checks can be skipped).

  The browser uses this file too, so it must not import anything server-only (like `fs`).
*/

export const ALLOWED_VIDEO_EXTENSIONS = [".mp4", ".mov", ".m4v", ".webm", ".mkv"];

const MAX_VIDEO_SIZE_GB = 4;
const MAX_VIDEO_SIZE_BYTES = MAX_VIDEO_SIZE_GB * 1024 ** 3;

// "My Talk.MP4" -> ".mp4"
export function getFileExtension(fileName) {
  const dotIndex = fileName.lastIndexOf(".");
  return dotIndex === -1 ? "" : fileName.slice(dotIndex).toLowerCase();
}

// Returns an error message, or null when the file can be uploaded.
export function getVideoFileError(fileName, sizeBytes) {
  if (!ALLOWED_VIDEO_EXTENSIONS.includes(getFileExtension(fileName))) {
    return `Please choose a video file (${ALLOWED_VIDEO_EXTENSIONS.join(", ")}).`;
  }
  if (sizeBytes === 0) {
    return "This file is empty.";
  }
  if (sizeBytes > MAX_VIDEO_SIZE_BYTES) {
    return `This video is larger than ${MAX_VIDEO_SIZE_GB} GB.`;
  }
  return null;
}
