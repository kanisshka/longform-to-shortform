/*
  How long a video must be to be accepted: long enough to cut shorts from, and short enough for the free speech-to-text allowance.
  Used by the browser (to refuse a file before uploading it) and by the server (which decides), so it has no server imports.
*/
export const MIN_VIDEO_SECONDS = 60;
export const MAX_VIDEO_SECONDS = 2 * 60 * 60;

// The message for a video of this length, or null when the length is fine (or not known).
export function lengthProblem(seconds) {
  if (!Number.isFinite(seconds)) return null;
  if (Math.round(seconds) < MIN_VIDEO_SECONDS) {
    return "This video is shorter than 1 minute. Shorts are cut from long videos, so please add one that is at least 1 minute long.";
  }
  if (seconds > MAX_VIDEO_SECONDS) return "This video is longer than 2 hours. Please use a shorter one.";
  return null;
}
