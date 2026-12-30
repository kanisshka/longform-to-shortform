import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rename, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, jobFileExists, readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";

const execFileAsync = promisify(execFile);

/*
  The one small picture of a job's uploaded video (640 px wide, a few KB), made once with FFmpeg and kept in the job folder.
  A page shows it instead of downloading the video, so it stays light. It is taken where the first clip starts (clips.json),
  or at the very start.
*/
export const POSTER_FILE = "poster.jpg";

// True when the picture is there now, false when none can be made (no such job, or its video is gone).
export async function makePoster(jobId) {
  if (await jobFileExists(jobId, POSTER_FILE)) return true;

  const folder = getJobFolder(jobId);
  // made beside it first, so a second request never reads half a picture
  const part = path.join(folder, `${randomUUID()}.jpg`);
  try {
    const { videoFileName } = await readJobJsonIfExists(jobId, "job.json");
    const clips = await readJobJsonIfExists(jobId, "clips.json").catch(() => null);
    const second = Math.max(Math.floor(clips?.clips?.[0]?.start ?? 0), 0);
    await execFileAsync("ffmpeg", ["-y", "-ss", String(second), "-i", path.join(folder, videoFileName), "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "5", part]);
    await rename(part, path.join(folder, POSTER_FILE));
    return true;
  } catch (error) {
    await rm(part, { force: true });
    // another request may have made it meanwhile
    if (await jobFileExists(jobId, POSTER_FILE)) return true;
    console.error("Picture failed:", error.message);
    return false;
  }
}
