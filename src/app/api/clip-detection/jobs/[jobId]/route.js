import { friendlyMessage } from "@/features/errors/friendlyMessage";
import { after } from "next/server";
import { currentUser } from "@/features/auth/serverAuth";
import { describeShortsBatch, makeAllShorts, markShortsComing } from "@/features/create-shorts/makeAllShorts";
import { readShortsSettings, saveShortsSettings } from "@/features/create-shorts/shortsSettings";
import { expireIfDue, isExpired } from "@/features/expiry/trialExpiry";
import { removeStoredFiles } from "@/features/library/files";
import { recordVideo } from "@/features/library/record";
import { removeVideo } from "@/features/library/videos";
import { PlanLimit, releaseHeld, startOnPlan } from "@/features/plans/account";
import { readStatus } from "@/features/viral-clip-detection/jobStatus";
import { deleteJob, findJob, readJobJson, readJobJsonIfExists } from "@/features/viral-clip-detection/jobStorage";
import { addViralScores, computeViralScores } from "@/features/viral-score/computeViralScores";
import { beginClipDetection, runClipDetection } from "@/features/viral-clip-detection/runClipDetection";

/*
  GET  /api/clip-detection/jobs/<jobId>
       What the video is doing, and, once it is done, the clips that were found.
       The results page asks this every second or two to show progress.

  POST /api/clip-detection/jobs/<jobId>
       Starts finding the clips. Also used to try again after a failure.
       Optional body { "captionStyle": "karaoke", "hookStyle": "word-pop" } is "Create shorts": the looks are saved with the
       video, and once the clips are found a short is made for every one of them (see create-shorts/makeAllShorts.js).
       A "Try again" without a body keeps the looks that were saved before.
       The video's minutes are held against the person's plan first (see plans/account.js); 403 when the plan does not allow it.
*/
export async function GET(_request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return videoNotFound();

  await expireIfDue(jobId); // a video whose time is over is deleted now
  return Response.json(await describeJob(jobId));
}

export async function POST(request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return videoNotFound();
  if (await expireIfDue(jobId)) return Response.json({ error: "This project has expired. Add the video again to make new shorts." }, { status: 410 });

  const looks = await request.json().catch(() => null);
  if (looks?.captionStyle !== undefined || looks?.hookStyle !== undefined) {
    try {
      await saveShortsSettings(jobId, looks);
    } catch (error) {
      console.error("Request refused:", error); // the real reason stays here, the page gets a plain sentence
      return Response.json({ error: friendlyMessage(error) }, { status: 400 });
    }
  }

  try {
    const user = await currentUser(); // proxy.js has already made sure the video is theirs
    await startOnPlan(jobId, user.id);
  } catch (error) {
    if (error instanceof PlanLimit) return Response.json({ error: error.message }, { status: 403 });
    console.error("The plan could not be checked:", error);
    return Response.json({ error: "We couldn't check your plan. Please try again." }, { status: 500 });
  }

  // Finding the clips takes minutes, so it carries on after this response is sent.
  // The page follows its progress through GET.
  if (await beginClipDetection(jobId)) {
    if (await readShortsSettings(jobId)) await markShortsComing(jobId);
    after(async () => {
      recordVideo(jobId); // to the database: the looks picked, and that the work has started
      await runClipDetection(jobId);
      recordVideo(jobId); // the shorts that were found
      await makeAllShorts(jobId, { onShort: () => recordVideo(jobId) }); // does nothing unless the video was started with "Create shorts"
      await recordVideo(jobId);
    });
  }
  return Response.json(await describeJob(jobId), { status: 202 });
}

/*
  DELETE /api/clip-detection/jobs/<jobId>
       Deletes the video and everything made from it (clips, shorts). A video that is still being worked on is refused (409): it
       can be deleted once it has finished.
*/
export async function DELETE(_request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return videoNotFound();

  const status = await readStatus(jobId);
  const shorts = await describeShortsBatch(jobId);
  if (status.state === "running" || shorts.state === "running") {
    return Response.json({ error: "This video is still being worked on. You can delete it when it has finished." }, { status: 409 });
  }

  await deleteJob(jobId);
  await removeVideo(jobId).catch((error) => console.error(error.message)); // the files are gone either way
  after(() => recordVideo(jobId, removeStoredFiles)); // the copies in storage go too, after any still on their way
  await releaseHeld(jobId).catch((error) => console.error(error.message)); // minutes of a video that gave no short
  return Response.json({ deleted: true });
}

async function describeJob(jobId) {
  if (await isExpired(jobId)) return { status: { state: "expired" }, result: null, shorts: null }; // its files are gone, only the card is left
  const status = await readStatus(jobId);
  if (status.state !== "done") return { status, result: null, shorts: await describeShortsBatch(jobId) };

  // Videos finished before Viral Score Analysis existed have no viral-score.json yet. It takes a second to make.
  const viralScore = (await readJobJsonIfExists(jobId, "viral-score.json")) ?? (await computeViralScores(jobId));
  return { status, result: addViralScores(await readJobJson(jobId, "clips.json"), viralScore), shorts: await describeShortsBatch(jobId) };
}

function videoNotFound() {
  return Response.json({ error: "This video was not found." }, { status: 404 });
}
