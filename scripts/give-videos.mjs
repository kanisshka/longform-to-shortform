/*
  Videos in storage/jobs that no account owns (added before there was sign-in, or before a move to a new Supabase project) are
  given to one account. Nothing is changed or deleted on disk, and a video that has an owner keeps it.
      node scripts/give-videos.mjs you@example.com
*/
import "./loadEnv.mjs";
import { readdir } from "node:fs/promises";
import { addVideo, adminSupabase } from "../src/features/library/videos.js";
import { JOB_ID_PATTERN, JOBS_FOLDER, readJobJsonIfExists } from "../src/features/viral-clip-detection/jobStorage.js";

function stop(message) {
  console.error(message);
  process.exit(1);
}

const email = process.argv[2];
if (!email) stop("Say which account: node scripts/give-videos.mjs you@example.com");

const db = adminSupabase();
const { data: person } = await db.from("profiles").select("id").eq("email", email.toLowerCase()).maybeSingle();
if (!person) stop("No account with that email has signed in yet.");
const { data: rows, error } = await db.from("videos").select("id");
if (error) stop(`The list of videos could not be read: ${error.message}`);

const owned = new Set(rows.map((row) => row.id));
let given = 0;
for (const id of await readdir(JOBS_FOLDER)) {
  if (!JOB_ID_PATTERN.test(id) || owned.has(id) || !(await readJobJsonIfExists(id, "job.json"))) continue;
  await addVideo(id, person.id, db);
  given++;
}
console.log(`${given} video${given === 1 ? "" : "s"} given to that account.`);
