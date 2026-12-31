/*
  Whose video is whose (the `videos` table). The files themselves stay in storage/jobs.
  Writing needs the secret key, which may write anything: only server code uses this, and it says whose the row is.
*/
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "../auth/supabaseConfig.js";
import { deleteJob, readJobJson } from "../viral-clip-detection/jobStorage.js";

export function adminSupabase() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is missing from .env.local (see supabase/README.md)");
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// The data of a Supabase answer. A refusal is thrown, so that it is not mistaken for "nothing there".
export function checked({ data, error }) {
  if (error) throw new Error(error.message);
  return data;
}

// Writes down that a video is this person's. Never touches the files.
export async function addVideo(jobId, ownerId, db = adminSupabase()) {
  const job = await readJobJson(jobId, "job.json");
  const { error } = await db.from("videos").insert({
    id: jobId,
    owner_id: ownerId,
    title: job.originalFileName,
    source_url: job.sourceUrl ?? null,
    created_at: job.uploadedAt,
    expires_at: job.expiresAt ?? null,
  });
  if (error) throw new Error(`The video could not be saved: ${error.message}`);
}

// For a video that was just added: if its owner cannot be written down its files go too, as nobody could ever see it.
export async function claimVideo(jobId, ownerId, db) {
  try {
    await addVideo(jobId, ownerId, db);
  } catch (error) {
    await deleteJob(jobId);
    throw error;
  }
}

// The row stays, marked as deleted: minutes used are counted later from what was once added.
export async function removeVideo(jobId, db = adminSupabase()) {
  const { error } = await db.from("videos").update({ deleted_at: new Date().toISOString() }).eq("id", jobId);
  if (error) throw new Error(`The video could not be marked as deleted: ${error.message}`);
}
