import { FINAL_SHORT_STAGES } from "../final-short/runFinalShort.js";
import { RATING_ROUNDS } from "../viral-clip-detection/stages.js";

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

/*
  The loading screen (components/app/Progress.jsx) has four steps: 0 Listening (from 0%), 1 Finding moments (from 30%),
  2 Cutting shorts (from 72%) and 3 Adding captions (from 90%). The percent only counts what the server has really finished.
*/
const SPANS = { extracting: [0, 0], transcribing: [0, 30], finding: [30, 44], rating: [44, 58], analyzing: [58, 72] };
const CUTTING = [72, 90];
const CAPTIONS = [90, 100];
const share = (done = 0, total = 0) => (total > 0 ? Math.min(done / total, 1) : 0);
const along = ([from, to], part) => Math.round(from + (to - from) * part);

/*
  How far a video being worked on is: { percent, step, note? }. `status` is the finding of the clips, `shorts` the making of all
  the shorts (describeShortsBatch), `short` the status of the short being made right now.
*/
export function jobProgress(status, shorts, short) {
  return status.state === "running" ? findingProgress(status) : makingProgress(shorts, short);
}

function findingProgress({ stage, detail = {} }) {
  const step = stage === "finding" || stage === "rating" || stage === "analyzing" ? 1 : 0;
  let [from, to] = SPANS[stage] ?? SPANS.extracting;
  if (stage === "rating") {
    const size = (to - from) / RATING_ROUNDS.length;
    from += size * Math.max(0, RATING_ROUNDS.indexOf(detail.label));
    to = from + size;
  }
  // while listening, the server's own words tell more than "Working on it" (which part, or why it is waiting)
  return { percent: along([from, to], share(detail.done, detail.total)), step, ...(step === 0 && detail.label && { note: detail.label }) };
}

/*
  Each short is cut and captioned before the next one is started, so "Cutting shorts" lasts until the last short reaches its
  captions, and only then is it "Adding captions". That way a finished step never opens again.
*/
function makingProgress({ done = 0, total = 0 }, short) {
  if (!total) return { percent: CUTTING[0], step: 2 };
  const jobs = FINAL_SHORT_STAGES.length;
  const captions = FINAL_SHORT_STAGES.indexOf("captioning");
  // how many of the jobs on the current short are finished
  const finished =
    short?.state === "running" ? Math.max(0, FINAL_SHORT_STAGES.indexOf(short.stage)) : short?.state === "done" || short?.state === "failed" ? jobs : 0;

  if (done >= total - 1 && finished >= captions) return { percent: along(CAPTIONS, (finished - captions) / (jobs - captions)), step: 3 };
  return {
    percent: along(CUTTING, share(done * jobs + finished, (total - 1) * jobs + captions)),
    step: 2,
    note: `Short ${Math.min(done + 1, total)} of ${total}`,
  };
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
