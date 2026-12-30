import { checkNewVideo, RejectedVideo } from "@/features/add-video/checkNewVideo";
import { currentUser } from "@/features/auth/serverAuth";
import { claimVideo } from "@/features/library/videos";
import { accountFor } from "@/features/plans/account";
import { whyNot } from "@/features/plans/planRules";
import { downloadVideoLink, LinkError } from "@/features/video-link/downloadVideoLink";
import { friendlyVideoTitle } from "@/features/video-title/videoTitle";
import { findJob } from "@/features/viral-clip-detection/jobStorage";

/*
  POST /api/clip-detection/jobs/from-link
  Body: { "url": "https://www.youtube.com/watch?v=..." }
  Downloads the video of a link into a new job folder, like an upload does.

  The answer is not one block but a stream of lines (one small JSON object per line), so the page can show a
  progress bar while the download is running:
      {"progress": 37}                       (many times, 0 to 99)
      {"checking": true}                     (downloaded; now it is looked at: length, sound, speech)
      {"jobId": "...", "title": "..."}       (the last line when it worked: the video is saved, with a short readable title)
      {"error": "This video is private."}    (the last line when it did not work)
  The answer always has status 200, because the status is sent before the download starts; a failure is the "error" line.
*/
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.url !== "string") {
    return Response.json({ error: "No link was received." }, { status: 400 });
  }

  const user = await currentUser(); // asked before the answer starts: the cookies cannot be read after that
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

  let account;
  try {
    account = await accountFor(user.id);
  } catch (error) {
    console.error(error.message);
    return Response.json({ error: "We couldn't check your plan. Please try again." }, { status: 500 });
  }
  const refused = whyNot(account); // the trial used up, or no minutes left: nothing is downloaded
  if (refused) return Response.json({ error: refused }, { status: 403 });
  const planProblem = (seconds) => whyNot(account, seconds);

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (message) => controller.enqueue(encoder.encode(`${JSON.stringify(message)}\n`));
      try {
        const jobId = await downloadVideoLink(body.url, { onProgress: (percent) => send({ progress: percent }), planProblem });
        send({ checking: true });
        await checkNewVideo(jobId, { planProblem });
        await claimVideo(jobId, user.id);
        const job = await findJob(jobId);
        send({ jobId, title: friendlyVideoTitle(job?.originalFileName, Infinity) });
      } catch (error) {
        // The real reason stays in the server log. A LinkError is already a plain sentence made for the user; anything else becomes a general one.
        console.error("Video link failed:", error.message, error.cause?.stderr || error.cause?.message || "");
        const forUser = error instanceof LinkError || error instanceof RejectedVideo;
        send({ error: forUser ? error.message : "The video could not be downloaded. Please try again." });
      }
      controller.close();
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
