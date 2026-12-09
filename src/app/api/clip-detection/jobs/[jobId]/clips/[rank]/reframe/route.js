import { after } from "next/server";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { beginReframe, describeReframe, runReframe } from "@/features/reframe/runReframe";

/*
  GET  /api/clip-detection/jobs/<jobId>/clips/<rank>/reframe
       How far the clip's vertical video is: status, and how the speaker was followed.
       The clip card asks this every second or two while the video is being made.

  POST /api/clip-detection/jobs/<jobId>/clips/<rank>/reframe
       Makes the vertical video. Also used to try again after a failure.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  return Response.json(await describeReframe(clip.jobId, clip.rank));
}

export async function POST(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  // Making the video takes a while, so it carries on after this response is sent.
  if (await beginReframe(clip.jobId, clip.rank)) {
    after(() => runReframe(clip.jobId, clip.rank));
  }
  return Response.json(await describeReframe(clip.jobId, clip.rank), { status: 202 });
}
