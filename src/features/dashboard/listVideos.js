import { readdir } from "node:fs/promises";
import { describeShortsBatch } from "../create-shorts/makeAllShorts.js";
import { expireIfDue } from "../expiry/trialExpiry.js";
import { readFavorites } from "../favorites/favorites.js";
import { finalStatusFileName, getFinalVideoFileName } from "../final-short/runFinalShort.js";
import { friendlyVideoTitle } from "../video-title/videoTitle.js";
import { readStatus } from "../viral-clip-detection/jobStatus.js";
import { JOB_ID_PATTERN, JOBS_FOLDER, jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { addViralScores } from "../viral-score/computeViralScores.js";
import { addedLabel, jobProgress, timeLeft, videoState } from "./summarize.js";

/*
  Everything the dashboard shows, read from the job folders of the person's own videos (`mine`, their ids: features/library).
  Only plain data comes out, so it can be sent to the page as it is:
    projects   one for each video that has something to show, newest first:
               { id, title, duration, added, deletesIn, image, href, shortCount, working?, problem? }
    job        the newest video being worked on, { title, percent, step, note? } (see Progress.jsx), or null
    returning  true when the person had videos before that have expired
    favorites  the shorts with their heart on, last marked first: { jobId, addedAt, clip: { rank, title, start, end, viral: { score } } }
*/
export async function getDashboard(mine, now = new Date()) {
  const ids = (await readdir(JOBS_FOLDER).catch(() => [])).filter((name) => JOB_ID_PATTERN.test(name) && mine.has(name));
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
    favorites: found.flatMap((video) => video.favorites ?? []).sort((a, b) => b.addedAt.localeCompare(a.addedAt)),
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
  const shortCount = clips ? await countShorts(jobId, clips.clips) : 0;
  // a video still being worked on gets its own card as soon as its first short can be used
  const project = working && !shortCount ? null : {
    id: jobId,
    title,
    duration: clips?.durationSeconds ?? null,
    added: addedLabel(job.uploadedAt, now),
    deletesIn: timeLeft(job.expiresAt, now),
    image: `/api/clip-detection/jobs/${jobId}/poster`,
    href: `/clip-detection/${jobId}`,
    shortCount,
    ...(working && { working }),
    ...(!shortCount && { problem: whyNoShorts(state, status, batch) }),
  };
  return { uploadedAt, project, favorites: await favoriteShorts(jobId), job: working ? { title, ...jobProgress(status, batch, short) } : null };
}

// The video's shorts that have their heart on. Only what a card needs is sent: this is asked for again and again.
async function favoriteShorts(jobId) {
  const marked = await readFavorites(jobId);
  if (!marked.length) return [];
  const [found, scores] = await Promise.all([readJobJsonIfExists(jobId, "clips.json"), readJobJsonIfExists(jobId, "viral-score.json")]);
  const clips = found ? addViralScores(found, scores).clips : [];
  return marked.flatMap(({ rank, addedAt }) => {
    const clip = clips.find((candidate) => candidate.rank === rank);
    if (!clip?.viral) return [];
    const { title, start, end, viral } = clip;
    return [{ jobId, addedAt, clip: { rank, title, start, end, viral: { score: viral.score } } }];
  });
}

// How many of the video's shorts are finished and can be used.
async function countShorts(jobId, clips) {
  const ready = await Promise.all(
    clips.map(async ({ rank }) => {
      const [status, hasVideo] = await Promise.all([readStatus(jobId, finalStatusFileName(rank)), jobFileExists(jobId, getFinalVideoFileName(rank))]);
      return status.state === "done" && hasVideo;
    }),
  );
  return ready.filter(Boolean).length;
}

// What to say under a video that has no finished short. Nothing: the page has its own words for "no shorts came out".
function whyNoShorts(state, status, batch) {
  if (state === "failed") return status.error ?? batch.error;
  if (batch.error) return batch.error;
  return batch.state === "done" ? "The shorts could not be made. Open the video to try again." : "No shorts are made yet. Open the video to make them.";
}
