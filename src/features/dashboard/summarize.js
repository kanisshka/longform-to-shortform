/*
  The dashboard's small calculations, kept apart from the file reading (listVideos.js) so they are easy to test.
  A video is in one of four states:
    "new"         never started
    "processing"  finding the clips, or making the shorts
    "ready"       the clips were found (the shorts may still be being made, then it is "processing")
    "failed"      it stopped with an error
  (An expired video is set aside by listVideos.js before this.)
*/
export function videoState(status, shorts) {
  if (status.state === "failed") return "failed";
  if (status.state === "running" || shorts?.state === "running") return "processing";
  if (status.state === "done") return "ready";
  return "new";
}

// Where each stage sits on the dashboard's progress bar, which starts "finding moments" at 30% and "cutting the shorts" at 72%.
const SPANS = { extracting: [0, 0], transcribing: [0, 30], finding: [30, 44], rating: [44, 58], analyzing: [58, 72] };
const CUTTING = [72, 100];
const share = (done = 0, total = 0) => (total > 0 ? Math.min(done / total, 1) : 0);

// How far a video being worked on is, from what the server has really finished: { percent, label? }.
export function jobProgress(status, shorts) {
  const finding = status.state === "running";
  const [from, to] = finding ? (SPANS[status.stage] ?? SPANS.extracting) : CUTTING;
  const inside = finding ? share(status.detail?.done, status.detail?.total) : share(shorts.done, shorts.total);
  return { percent: Math.round(from + (to - from) * inside), ...(!finding && { label: "Cutting the shorts" }) };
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

// How long until a video's files are deleted: "3 hours". Rounded down, so it never promises more time than there is.
// Null when the video has no expiry date, or the time has passed.
export function timeLeft(expiresAt, now = new Date()) {
  const minutes = Math.floor((Date.parse(expiresAt) - now.getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes < 2) return "about a minute";
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  return `${hours} ${hours === 1 ? "hour" : "hours"}`;
}

// Best viral score first; equal or missing scores keep the order clip detection gave them.
export const bestFirst = (clips) => [...clips].sort((a, b) => (b.viral?.score ?? 0) - (a.viral?.score ?? 0) || a.rank - b.rank);
