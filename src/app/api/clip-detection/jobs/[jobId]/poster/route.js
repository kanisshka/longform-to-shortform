import { readFile } from "node:fs/promises";
import path from "node:path";
import { stillResponse } from "@/features/video-tools/still";
import { findJob, getJobFolder } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/poster
  One small picture (a still, 640 px wide, a few KB) of the uploaded video (see video-tools/still.js).
  The second of the still is the start of the first clip (the job's clips.json), or the very start.
*/
export async function GET(_request, { params }) {
  const { jobId } = await params;
  const job = await findJob(jobId);
  if (!job) return new Response("This video was not found.", { status: 404 });

  let second = 0;
  try {
    const clips = JSON.parse(await readFile(path.join(getJobFolder(jobId), "clips.json"), "utf8"));
    second = Math.max(Math.floor(clips.clips?.[0]?.start ?? 0), 0);
  } catch {
    // no clips yet: the first second of the video
  }
  return stillResponse(jobId, { videoFileName: job.videoFileName, second, width: 640, fileName: "poster.jpg" });
}
