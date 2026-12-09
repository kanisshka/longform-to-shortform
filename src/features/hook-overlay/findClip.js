import { findJob } from "../viral-clip-detection/jobStorage.js";
import { clipExists } from "./runHookOverlay.js";

// Reads the job id and clip number from a URL. Gives null when there is no such video or clip,
// so a made-up number or id can never reach a file.
export async function findClip(params) {
  const { jobId, rank: rankText } = await params;
  if (!/^\d{1,3}$/.test(rankText) || !(await findJob(jobId))) return null;

  const rank = Number(rankText);
  return (await clipExists(jobId, rank)) ? { jobId, rank } : null;
}

export function clipNotFound() {
  return Response.json({ error: "This clip was not found." }, { status: 404 });
}
