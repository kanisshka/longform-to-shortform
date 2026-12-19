import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { findJob, getJobFolder, jobFileExists } from "@/features/viral-clip-detection/jobStorage";

const execFileAsync = promisify(execFile);

/*
  GET /api/clip-detection/jobs/<jobId>/poster
  One small picture (a still, about 640 px wide, a few KB) of the uploaded video, made once with FFmpeg and kept in the job folder.
  The video cards show it instead of downloading the video, so the page stays light on a slow connection.
  The second of the still is the start of the first clip (the job's clips.json), or the very start.
*/
const POSTER = "poster.jpg";

export async function GET(_request, { params }) {
  const { jobId } = await params;
  const job = await findJob(jobId);
  if (!job) return new Response("This video was not found.", { status: 404 });

  const folder = getJobFolder(jobId);
  if (!(await jobFileExists(jobId, POSTER))) {
    let second = 0;
    try {
      const clips = JSON.parse(await readFile(path.join(folder, "clips.json"), "utf8"));
      second = Math.max(Math.floor(clips.clips?.[0]?.start ?? 0), 0);
    } catch {
      // no clips yet: the first second of the video
    }
    try {
      await execFileAsync("ffmpeg", ["-y", "-ss", String(second), "-i", path.join(folder, job.videoFileName), "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "5", path.join(folder, POSTER)]);
    } catch (error) {
      console.error("Poster failed:", error.message);
      return new Response("No picture could be made.", { status: 404 });
    }
  }

  const picture = await readFile(path.join(folder, POSTER));
  return new Response(picture, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } });
}
