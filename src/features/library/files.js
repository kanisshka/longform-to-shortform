/*
  The copies in Supabase Storage: each finished short with its cover, and one picture of the long video. The long video itself
  is never sent. The bucket is private: only the app's server, with the secret key, can read or write it. The folder on this
  machine stays the real copy, which the app shows and downloads from.

  A video's files are under <owner>/<video>/:  cover.jpg, short-<rank>-<when made>.mp4 and .jpg
*/
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getFinalVideoFileName } from "../final-short/runFinalShort.js";
import { getCoverFileName } from "../hook-overlay/makeCover.js";
import { makePoster, POSTER_FILE } from "../video-tools/still.js";
import { getJobFolder, jobFileExists } from "../viral-clip-detection/jobStorage.js";
import { adminSupabase, checked } from "./videos.js";

export const BUCKET = "media";
const BUCKET_RULES = { public: false, fileSizeLimit: "50MB", allowedMimeTypes: ["video/mp4", "image/jpeg"] };
const COVER_NAME = "cover.jpg";

// Sends one file of the job's folder. The bucket is made the first time it is missing (a new Supabase project).
async function upload(db, jobId, fileName, asName) {
  const contentType = asName.endsWith(".mp4") ? "video/mp4" : "image/jpeg";
  const body = await readFile(path.join(getJobFolder(jobId), fileName));
  const send = () => db.storage.from(BUCKET).upload(asName, body, { contentType, upsert: true });
  let { error } = await send();
  if (/bucket not found/i.test(error?.message)) {
    await db.storage.createBucket(BUCKET, BUCKET_RULES);
    ({ error } = await send());
  }
  if (error) throw new Error(`${fileName} could not be uploaded: ${error.message}`);
}

/*
  Sends whatever is new since the last time. `video` is its row (owner_id, cover_path), `shorts` is what the folder says now
  (see record.js). A short that cannot be sent does not stop the others; the next save tries it again.
*/
export async function saveFiles(jobId, video, shorts, db) {
  const folder = `${video.owner_id}/${jobId}`;

  if (!video.cover_path && (await makePoster(jobId))) {
    await upload(db, jobId, POSTER_FILE, `${folder}/${COVER_NAME}`);
    checked(await db.from("videos").update({ cover_path: `${folder}/${COVER_NAME}` }).eq("id", jobId));
  }

  const ready = shorts.filter((short) => short.state === "ready");
  if (!ready.length) return;
  const rows = checked(await db.from("shorts").select("rank, video_path, cover_path").eq("video_id", jobId));
  let failure;
  for (const { rank, made_at } of ready) {
    // the name changes when a short is made again, so an old copy is never taken for the new one
    const name = `${folder}/short-${rank}-${Date.parse(made_at)}`;
    const stored = rows.find((row) => row.rank === rank);
    if (stored?.video_path === `${name}.mp4`) continue;
    try {
      await upload(db, jobId, getFinalVideoFileName(rank), `${name}.mp4`);
      const hasCover = await jobFileExists(jobId, getCoverFileName(rank));
      if (hasCover) await upload(db, jobId, getCoverFileName(rank), `${name}.jpg`);
      checked(await db.from("shorts").update({ video_path: `${name}.mp4`, cover_path: hasCover ? `${name}.jpg` : null }).eq("video_id", jobId).eq("rank", rank));
      const old = [stored?.video_path, stored?.cover_path].filter(Boolean);
      if (old.length) checked(await db.storage.from(BUCKET).remove(old));
    } catch (error) {
      // gone from the folder: it is being made again, and the save that follows sends the new one
      if (error.code !== "ENOENT") failure = error;
    }
  }
  if (failure) throw failure;
}

// Takes a video's copies out of storage. `keepCover` leaves the picture of the long video.
export async function removeStoredFiles(jobId, db = adminSupabase(), { keepCover = false } = {}) {
  const video = checked(await db.from("videos").select("owner_id").eq("id", jobId).maybeSingle());
  if (!video) return;
  const folder = `${video.owner_id}/${jobId}`;
  const found = checked(await db.storage.from(BUCKET).list(folder, { limit: 1000 })) ?? [];
  const gone = found.filter(({ name }) => !(keepCover && name === COVER_NAME)).map(({ name }) => `${folder}/${name}`);
  if (gone.length) checked(await db.storage.from(BUCKET).remove(gone));
  checked(await db.from("shorts").update({ video_path: null, cover_path: null }).eq("video_id", jobId));
  if (!keepCover) checked(await db.from("videos").update({ cover_path: null }).eq("id", jobId));
}
