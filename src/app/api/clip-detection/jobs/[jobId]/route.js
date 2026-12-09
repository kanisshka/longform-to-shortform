import { after } from "next/server";
import { readStatus } from "@/features/viral-clip-detection/jobStatus";
import { findJob, readJobJson, readJobJsonIfExists } from "@/features/viral-clip-detection/jobStorage";
import { addViralScores, computeViralScores } from "@/features/viral-score/computeViralScores";
import { beginClipDetection, runClipDetection } from "@/features/viral-clip-detection/runClipDetection";

/*
  GET  /api/clip-detection/jobs/<jobId>
       What the video is doing, and, once it is done, the clips that were found.
       The results page asks this every second or two to show progress.

  POST /api/clip-detection/jobs/<jobId>
       Starts finding the clips. Also used to try again after a failure.
*/
export async function GET(_request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return videoNotFound();

  return Response.json(await describeJob(jobId));
}

export async function POST(_request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return videoNotFound();

  // Finding the clips takes minutes, so it carries on after this response is sent.
  // The page follows its progress through GET.
  if (await beginClipDetection(jobId)) {
    after(() => runClipDetection(jobId));
  }
  return Response.json(await describeJob(jobId), { status: 202 });
}

async function describeJob(jobId) {
  const status = await readStatus(jobId);
  if (status.state !== "done") return { status, result: null };

  // Videos finished before Viral Score Analysis existed have no viral-score.json yet. It takes a second to make.
  const viralScore = (await readJobJsonIfExists(jobId, "viral-score.json")) ?? (await computeViralScores(jobId));
  return { status, result: addViralScores(await readJobJson(jobId, "clips.json"), viralScore) };
}

function videoNotFound() {
  return Response.json({ error: "This video was not found." }, { status: 404 });
}
