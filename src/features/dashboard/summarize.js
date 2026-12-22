import { STAGES } from "../viral-clip-detection/stages.js";

/*
  The dashboard's small calculations, kept apart from the file reading (listVideos.js) so they are easy to test.
  A video is in one of four states:
    "new"         never started
    "processing"  finding the clips, or making the shorts
    "ready"       the clips were found (the shorts may still be being made, then it is "processing")
    "failed"      it stopped with an error
    "expired"     the free 24 hours are over and its files were deleted (set in listVideos.js)
*/
export function videoState(status, shorts) {
  if (status.state === "failed") return "failed";
  if (status.state === "running" || shorts?.state === "running") return "processing";
  if (status.state === "done") return "ready";
  return "new";
}

// 0 to 100: the stages of finding the clips are the first 60%, making the shorts the rest.
export function processingPercent(status, shorts) {
  if (status.state === "running") {
    const index = Math.max(STAGES.findIndex((stage) => stage.key === status.stage), 0);
    const { done = 0, total = 0 } = status.detail ?? {};
    const inside = total > 0 ? Math.min(done / total, 1) : 0;
    return Math.round(((index + inside) / STAGES.length) * 60);
  }
  if (shorts?.state === "running") return 60 + (shorts.total > 0 ? Math.round((shorts.done / shorts.total) * 40) : 0);
  return status.state === "done" ? 100 : 0;
}

// The words for the status column and the "Processing now" card.
export function statusText(state, status, shorts) {
  if (state === "expired") return "Expired";
  if (state === "failed") return "Could not finish";
  if (state === "ready") return "Ready to review";
  if (state === "new") return "Not started";
  if (status.state === "running") {
    const label = STAGES.find((stage) => stage.key === status.stage)?.label ?? "Working on it";
    return `${label} · ${processingPercent(status, shorts)}%`;
  }
  return shorts?.total > 0 ? `Making shorts · ${shorts.done} of ${shorts.total}` : "Making shorts";
}

// "today", "yesterday" or "12 Dec"
export function addedLabel(isoDate, now = new Date()) {
  const added = new Date(isoDate);
  if (Number.isNaN(added.getTime())) return "";
  const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((startOfDay(now) - startOfDay(added)) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return added.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export const sourceOf = (job) => (job.sourceUrl ? "YouTube" : "Upload");

// How long until a video's files are deleted: "Deletes in 3 hours". Rounded down, so it never promises more time than there is.
// Null when the video has no expiry date, or the time has passed.
export function deletesInLabel(expiresAt, now = new Date()) {
  const minutes = Math.floor((Date.parse(expiresAt) - now.getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 2) return "Deletes in about a minute";
  if (minutes < 60) return `Deletes in ${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  return `Deletes in ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

// The clips with a score, best first, at most `count`. Clips without a score are left out.
export function topClips(clips, count = 4) {
  return clips
    .filter((clip) => clip.viral)
    .sort((a, b) => b.viral.score - a.viral.score || a.rank - b.rank)
    .slice(0, count);
}

// "Fri 18 Dec · 4 clips to review · 1 video processing"
export function headerLine({ now = new Date(), clipsToReview, processing }) {
  const day = now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  const parts = [day.replace(",", "")];
  if (clipsToReview > 0) parts.push(`${clipsToReview} ${clipsToReview === 1 ? "clip" : "clips"} to review`);
  if (processing > 0) parts.push(`${processing} ${processing === 1 ? "video" : "videos"} processing`);
  return parts.join(" · ");
}
