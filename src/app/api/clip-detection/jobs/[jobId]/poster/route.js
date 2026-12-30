import { readFile } from "node:fs/promises";
import path from "node:path";
import { makePoster, POSTER_FILE } from "@/features/video-tools/still";
import { findJob, getJobFolder } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/poster
  One small picture of the uploaded video (see video-tools/still.js).
*/
export async function GET(_request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return new Response("This video was not found.", { status: 404 });
  if (!(await makePoster(jobId))) return new Response("No picture could be made.", { status: 404 });

  return new Response(await readFile(path.join(getJobFolder(jobId), POSTER_FILE)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
