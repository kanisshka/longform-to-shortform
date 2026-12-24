import { readdir, stat } from "node:fs/promises";
import path from "node:path";
import { expireIfDue } from "../expiry/trialExpiry.js";
import { describeShortsBatch } from "../create-shorts/makeAllShorts.js";
import { readStatus } from "../viral-clip-detection/jobStatus.js";
import { JOB_ID_PATTERN, JOBS_FOLDER, getJobFolder, jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { friendlyVideoTitle } from "../video-title/videoTitle.js";
import { addViralScores, computeViralScores } from "../viral-score/computeViralScores.js";
import { addedLabel, headerLine, processingPercent, sourceOf, statusText, topClips, videoState } from "./summarize.js";

const FEATURED_CLIPS = 4;
const SHORTS_ON_HOME = 4;

/*
  Everything the dashboard shows, read from the job folders (there is no database): one summary per video, the newest video whose
  clips are ready ("featured": its best clips, for "Ready to review"), and the videos being worked on right now.
  Only plain data comes out, so it can be sent to the page as it is.
*/
export async function getDashboard(now = new Date()) {
  const ids = (await readdir(JOBS_FOLDER).catch(() => [])).filter((name) => JOB_ID_PATTERN.test(name));

  const videos = [];
  for (const jobId of ids) {
    const job = await readJobJsonIfExists(jobId, "job.json");
    if (!job) continue;
    if (await expireIfDue(jobId, now)) {
      // Its files were deleted after the free 24 hours. Only the card is left, marked Expired.
      videos.push({
        jobId,
        title: friendlyVideoTitle(job.originalFileName, Infinity),
        source: sourceOf(job),
        uploadedAt: job.uploadedAt,
        added: addedLabel(job.uploadedAt, now),
        state: "expired",
        statusText: "Expired",
        percent: 0,
        stage: null,
        shortsRunning: false,
        shortsDone: 0,
        shortsTotal: 0,
        error: null,
        durationSeconds: null,
        moments: null,
        previewStart: 0,
      });
      continue;
    }
    const status = await readStatus(jobId);
    const shorts = await describeShortsBatch(jobId);
    const state = videoState(status, shorts);
    const clipsResult = status.state === "done" ? await readJobJsonIfExists(jobId, "clips.json") : null;
    videos.push({
      jobId,
      title: friendlyVideoTitle(job.originalFileName, Infinity), // the Videos list shows the whole title
      source: sourceOf(job),
      uploadedAt: job.uploadedAt,
      added: addedLabel(job.uploadedAt, now),
      state,
      statusText: statusText(state, status, shorts),
      percent: processingPercent(status, shorts),
      stage: status.stage ?? null,
      shortsRunning: shorts.state === "running",
      shortsDone: shorts.done,
      shortsTotal: shorts.total,
      error: state === "failed" ? status.error ?? shorts.error ?? "This video could not be finished." : null,
      expiresAt: job.expiresAt ?? null,
      durationSeconds: clipsResult?.durationSeconds ?? null,
      moments: clipsResult?.clips.length ?? null,
      previewStart: clipsResult?.clips[0]?.start ?? 0, // the card plays from the first clip
    });
  }
  videos.sort((a, b) => String(b.uploadedAt).localeCompare(String(a.uploadedAt)));

  const featured = await buildFeatured(videos.find((video) => video.moments > 0));
  const processing = videos.filter((video) => video.state === "processing");
  return {
    headerLine: headerLine({ now, clipsToReview: featured?.clips.length ?? 0, processing: processing.length }),
    videos,
    processing: processing.slice(0, 1),
    processingCount: processing.length,
    featured,
    latestShorts: await readyShorts(videos[0]),
    now: now.getTime(),
  };
}

// The newest video's best finished shorts, for the row beside "Latest project" on Home. None while it is still being worked on.
async function readyShorts(video) {
  if (video?.state !== "ready") return [];
  const clipsResult = await readJobJsonIfExists(video.jobId, "clips.json");
  const viralScore = await readJobJsonIfExists(video.jobId, "viral-score.json");
  if (!clipsResult || !viralScore) return [];

  const shorts = [];
  for (const clip of topClips(addViralScores(clipsResult, viralScore).clips, Infinity)) {
    if (shorts.length === SHORTS_ON_HOME) break;
    const status = await readStatus(video.jobId, `final-${clip.rank}-status.json`);
    if (status.state !== "done" || !(await jobFileExists(video.jobId, `cover-${clip.rank}.jpg`))) continue;
    const made = await stat(path.join(getJobFolder(video.jobId), `final-${clip.rank}.mp4`)).catch(() => null);
    if (made) shorts.push({ rank: clip.rank, title: clip.title, score: clip.viral.score, version: Math.round(made.mtimeMs) });
  }
  return shorts;
}

// The best clips of one video, with the score details for the "Why" panel and whether each short is finished.
async function buildFeatured(video) {
  if (!video) return null;
  const clipsResult = await readJobJsonIfExists(video.jobId, "clips.json");
  let viralScore = await readJobJsonIfExists(video.jobId, "viral-score.json");
  if (!viralScore) viralScore = await computeViralScores(video.jobId).catch(() => null);
  if (!clipsResult || !viralScore) return null;

  const scored = addViralScores(clipsResult, viralScore);
  const clips = [];
  for (const clip of topClips(scored.clips, FEATURED_CLIPS)) {
    const finalStatus = await readStatus(video.jobId, `final-${clip.rank}-status.json`);
    const ready = finalStatus.state === "done" && (await jobFileExists(video.jobId, `final-${clip.rank}.mp4`));
    clips.push({
      rank: clip.rank,
      title: clip.title,
      reason: clip.reason,
      start: clip.start,
      end: clip.end,
      viral: clip.viral,
      shortReady: ready,
    });
  }
  return {
    jobId: video.jobId,
    title: video.title,
    durationSeconds: scored.durationSeconds,
    moments: scored.clips.map((clip) => ({ rank: clip.rank, start: clip.start, end: clip.end })), // all candidates, for the timeline
    clips,
  };
}
