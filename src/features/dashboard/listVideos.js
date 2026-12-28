import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { describeShortsBatch } from "../create-shorts/makeAllShorts.js";
import { expireIfDue } from "../expiry/trialExpiry.js";
import { finalStatusFileName, getFinalVideoFileName } from "../final-short/runFinalShort.js";
import { getCoverFileName } from "../hook-overlay/makeCover.js";
import { friendlyVideoTitle } from "../video-title/videoTitle.js";
import { readStatus } from "../viral-clip-detection/jobStatus.js";
import { JOB_ID_PATTERN, JOBS_FOLDER, getJobFolder, jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { getRecommendation } from "../viral-score/combine.js";
import { addViralScores } from "../viral-score/computeViralScores.js";
import { addedLabel, bestFirst, jobProgress, timeLeft, videoState } from "./summarize.js";

/*
  Everything the dashboard shows, read from the job folders (there is no database). Only plain data comes out, so it can be
  sent to the page as it is:
    projects   one for each video that has something to show, newest first:
               { id, title, duration, added, deletesIn, image, href, shorts: [{ id, start, length, score, title, image, small?, frame }], problem? }
    job        the newest video being worked on, { title, percent, step, note? } (see Progress.jsx), or null
    returning  true when the person had videos before that have expired
*/
export async function getDashboard(now = new Date()) {
  const ids = (await readdir(JOBS_FOLDER).catch(() => [])).filter((name) => JOB_ID_PATTERN.test(name));
  const videos = await Promise.all(
    ids.map((jobId) =>
      // one damaged folder must not take the whole dashboard down
      readVideo(jobId, now).catch((error) => {
        console.error(`[${jobId}] could not be shown on the dashboard:`, error);
        return null;
      }),
    ),
  );
  const found = videos.filter(Boolean).sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  return {
    projects: found.map((video) => video.project).filter(Boolean),
    job: found.find((video) => video.job)?.job ?? null,
    returning: found.some((video) => video.expired),
    now: now.getTime(),
  };
}

// One video folder, or null when there is nothing to show for it.
async function readVideo(jobId, now) {
  const job = await readJobJsonIfExists(jobId, "job.json");
  if (!job) return null;
  const uploadedAt = String(job.uploadedAt);
  if (await expireIfDue(jobId, now)) return { uploadedAt, expired: true }; // the free 24 hours are over, its files are deleted

  const [status, batch] = await Promise.all([readStatus(jobId), describeShortsBatch(jobId)]);
  const state = videoState(status, batch);
  if (state === "new") return null; // added, but never started

  const working = state === "processing";
  const title = friendlyVideoTitle(job.originalFileName, Infinity);
  const short = batch.current === undefined ? undefined : await readStatus(jobId, finalStatusFileName(batch.current));
  const clips = status.state === "done" ? await readJobJsonIfExists(jobId, "clips.json") : null;
  const shorts = clips ? await readShorts(jobId, clips) : [];
  // a video still being worked on gets its own place as soon as its first short can be used
  const project = working && !shorts.length ? null : {
    id: jobId,
    title,
    duration: clips?.durationSeconds ?? null,
    added: addedLabel(job.uploadedAt, now),
    deletesIn: timeLeft(job.expiresAt, now),
    image: `/api/clip-detection/jobs/${jobId}/poster`,
    href: `/clip-detection/${jobId}`,
    shorts,
    ...(!shorts.length && { problem: whyNoShorts(state, status, batch) }),
  };
  return { uploadedAt, project, job: working ? { title, ...jobProgress(status, batch, short) } : null };
}

// The finished shorts of a video, best first.
async function readShorts(jobId, clipsResult) {
  const scores = await readJobJsonIfExists(jobId, "viral-score.json");
  const clips = bestFirst(addViralScores(clipsResult, scores).clips);
  return (await Promise.all(clips.map((clip) => readShort(jobId, clip)))).filter(Boolean);
}

async function readShort(jobId, { rank, title, start, end, viral }) {
  const [status, video, hasCover] = await Promise.all([
    readStatus(jobId, finalStatusFileName(rank)),
    stat(path.join(getJobFolder(jobId), getFinalVideoFileName(rank))).catch(() => null),
    jobFileExists(jobId, getCoverFileName(rank)),
  ]);
  if (status.state !== "done" || !video) return null;

  const address = `/api/clip-detection/jobs/${jobId}/clips/${rank}`;
  const frame = `${address}/frame?v=${Math.floor(start)}`;
  const cover = (width) => `${address}/final/cover?w=${width}&v=${Math.round(video.mtimeMs)}`;
  return {
    id: rank,
    start,
    length: end - start,
    score: viral ? getRecommendation(viral.score).name : "",
    title,
    image: hasCover ? cover(480) : frame,
    ...(hasCover && { small: cover(240) }), // enough for an ordinary screen
    frame,
  };
}

// What to say under a video that has no finished short. Nothing: the page has its own words for "no shorts came out".
function whyNoShorts(state, status, batch) {
  if (state === "failed") return status.error ?? batch.error;
  if (batch.error) return batch.error;
  return batch.state === "done" ? "The shorts could not be made. Open the video to try again." : "No shorts are made yet. Open the video to make them.";
}
