/*
  Keeps Supabase up to date with what a video's folder holds: the video's details and one row for each of its shorts, with its
  heart, then copies of the finished files (files.js). The folder is still the real copy (the app reads from it). This is done
  after a change, never while someone is waiting for an answer.

  Every write sends the whole picture, so one that was missed (no connection, the server stopped) is put right by the next.
*/
import { stat } from "node:fs/promises";
import path from "node:path";
import { getCaptionPosition, getCaptionStyleId } from "../captions/captionChoice.js";
import { getEditFileName } from "../captions/editWords.js";
import { getInsightFileName } from "../clip-insight/explainClip.js";
import { describeShortsBatch } from "../create-shorts/makeAllShorts.js";
import { readShortsSettings } from "../create-shorts/shortsSettings.js";
import { videoState } from "../dashboard/summarize.js";
import { isExpired } from "../expiry/trialExpiry.js";
import { readFavorites } from "../favorites/favorites.js";
import { finalStatusFileName, getFinalVideoFileName } from "../final-short/runFinalShort.js";
import { getCutsFileName } from "../hook-overlay/cutClip.js";
import { getHookPosition, getHookStyleId } from "../hook-overlay/hookStyleChoice.js";
import { getHooksFileName } from "../hook-overlay/writeHooks.js";
import { settleUsage } from "../plans/account.js";
import { readStatus } from "../viral-clip-detection/jobStatus.js";
import { findJob, getJobFolder, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";
import { addViralScores } from "../viral-score/computeViralScores.js";
import { removeStoredFiles, saveFiles } from "./files.js";
import { adminSupabase, checked } from "./videos.js";

// What the folder says now, as { video, shorts } in the database's column names. Null when this machine has no such folder.
export async function readVideoRecord(jobId) {
  if (!(await findJob(jobId))) return null;
  if (await isExpired(jobId)) return { video: { state: "expired" }, shorts: [] }; // its files are gone: the rows keep what they had

  const [status, batch, looks, audio, found, scores, favorites] = await Promise.all([
    readStatus(jobId),
    describeShortsBatch(jobId),
    readShortsSettings(jobId),
    readJobJsonIfExists(jobId, "audio.json"),
    readJobJsonIfExists(jobId, "clips.json"),
    readJobJsonIfExists(jobId, "viral-score.json"),
    readFavorites(jobId),
  ]);
  const state = videoState(status, batch);
  const hearts = new Map(favorites.map(({ rank, addedAt }) => [rank, addedAt || new Date().toISOString()]));
  const clips = found ? addViralScores(found, scores).clips : [];
  return {
    video: {
      state: state === "new" ? "added" : state,
      error_message: state === "failed" ? (status.error ?? batch.error ?? null) : null,
      duration_seconds: found?.durationSeconds ?? audio?.durationSeconds ?? null,
      looks,
    },
    shorts: await Promise.all(clips.map((clip) => readShort(jobId, clip, hearts.get(clip.rank) ?? null))),
  };
}

async function readShort(jobId, { rank, title, reason, start, end, viral }, favoritedAt) {
  const [status, madeAt, cuts, written, insight, edit, captionStyle, hookStyle, hookPosition, captionPosition] = await Promise.all([
    readStatus(jobId, finalStatusFileName(rank)),
    changedAt(jobId, getFinalVideoFileName(rank)),
    readJobJsonIfExists(jobId, getCutsFileName(rank)),
    readJobJsonIfExists(jobId, getHooksFileName(rank)),
    readJobJsonIfExists(jobId, getInsightFileName(rank)),
    readJobJsonIfExists(jobId, getEditFileName(rank)),
    getCaptionStyleId(jobId, rank),
    getHookStyleId(jobId, rank),
    getHookPosition(jobId, rank),
    getCaptionPosition(jobId, rank),
  ]);
  return {
    rank,
    title,
    reason: reason ?? null,
    start_seconds: start,
    end_seconds: end,
    length_seconds: cuts ? cuts.keep.reduce((sum, part) => sum + part.end - part.start, 0) : null,
    score: viral ? Math.round(viral.score) : null,
    score_details: viral ?? null,
    insight,
    hooks: written?.hooks ?? null,
    chosen_hook: written?.chosen ?? 0,
    looks: { captionStyle, hookStyle, hookPosition, captionPosition },
    caption_words: edit?.texts ?? null,
    made_at: madeAt,
    state: shortState(status.state, madeAt),
    error_message: status.error ?? null,
    favorited_at: favoritedAt,
  };
}

// A short whose finished video was removed by a change of look or words is waiting again.
function shortState(state, madeAt) {
  if (state === "running") return "making";
  if (state === "failed") return "failed";
  return state === "done" && madeAt ? "ready" : "waiting";
}

const changedAt = (jobId, fileName) =>
  stat(path.join(getJobFolder(jobId), fileName)).then(
    (file) => file.mtime.toISOString(),
    () => null,
  );

// Writes the folder's picture into the tables, settles the minutes held for it, then sends new files. A video with no row
// (added before sign-in existed) is left alone.
export async function writeVideoRecord(jobId, db = adminSupabase(), sendFiles = saveFiles, settle = settleUsage) {
  const record = await readVideoRecord(jobId);
  if (!record) return;
  const [video] = checked(await db.from("videos").update(record.video).eq("id", jobId).select("owner_id, cover_path, expires_at"));
  if (!video) return;

  if (record.shorts.length) {
    const rows = record.shorts.map((short) => ({ video_id: jobId, owner_id: video.owner_id, ...short }));
    checked(await db.from("shorts").upsert(rows, { onConflict: "video_id,rank" }));
  }
  await settle(jobId, record, db);
  // files are sent once there is something to show, and not after the video's time is up
  const over = video.expires_at && Date.parse(video.expires_at) <= Date.now();
  if (!over && (record.shorts.length || record.video.state === "failed")) await sendFiles(jobId, video, record.shorts, db);
}

const queue = new Map(); // job id -> the last write asked for

// What the app calls after a change. It never fails the caller: a problem is only logged. The writes for one video are made
// one after another, so an older picture of it can never land on top of a newer one.
export function recordVideo(jobId, write = writeVideoRecord) {
  const next = (queue.get(jobId) ?? Promise.resolve())
    .then(() => write(jobId))
    .catch((error) => console.error(`[${jobId}] could not be saved to Supabase:`, error.message))
    .finally(() => queue.get(jobId) === next && queue.delete(jobId));
  queue.set(jobId, next);
  return next;
}

// Goes with the half-hourly clean-up.
export async function tidyRecords(db = adminSupabase(), now = new Date()) {
  // videos whose time is over are marked so
  checked(await db.from("videos").update({ state: "expired" }).lt("expires_at", now.toISOString()).neq("state", "expired").is("deleted_at", null));

  // and their files leave storage, as do a deleted video's. An expired one keeps its picture, as it does on this machine.
  const stored = checked(await db.from("shorts").select("video_id, videos!inner(state, deleted_at)").not("video_path", "is", null));
  for (const [id, video] of new Map(stored.map((short) => [short.video_id, short.videos]))) {
    if (video.deleted_at || video.state === "expired") await recordVideo(id, (jobId) => removeStoredFiles(jobId, db, { keepCover: !video.deleted_at }));
  }

  // anything left half done (the server stopped, or there was no connection) is written again
  const working = checked(await db.from("videos").select("id").eq("state", "processing").is("deleted_at", null));
  const unsent = checked(
    await db.from("shorts").select("video_id, videos!inner(state, deleted_at)").eq("state", "ready").is("video_path", null).neq("videos.state", "expired").is("videos.deleted_at", null),
  );
  for (const id of new Set([...working.map((video) => video.id), ...unsent.map((short) => short.video_id)])) {
    await recordVideo(id, (jobId) => writeVideoRecord(jobId, db));
  }
}
