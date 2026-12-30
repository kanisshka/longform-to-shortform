import { friendlyMessage } from "@/features/errors/friendlyMessage";
import { after } from "next/server";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import {
  beginHookOverlay,
  describeHook,
  runHookOverlay,
} from "@/features/hook-overlay/runHookOverlay";
import { getJobLimits } from "@/features/plans/planLimits";

/*
  GET  /api/clip-detection/jobs/<jobId>/clips/<rank>/hook
       How far the clip's hook video is: status, the hooks that were written, and which one is drawn.
       The clip card asks this every second or two while the video is being made.

  POST /api/clip-detection/jobs/<jobId>/clips/<rank>/hook
       Makes the hook video. Also used to try again after a failure.
       Optional body { "choice": 1 } switches to another written hook and draws it.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  return Response.json(await describeHook(clip.jobId, clip.rank));
}

export async function POST(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  // this older, wide video carries no logo, so a free trial does not get it
  if ((await getJobLimits(clip.jobId)).watermark) return Response.json({ error: "This is not part of the free trial." }, { status: 403 });

  const { choice } = await request.json().catch(() => ({}));
  if (choice !== undefined && !Number.isInteger(choice)) {
    return Response.json({ error: "That hook does not exist." }, { status: 400 });
  }

  let started;
  try {
    started = await beginHookOverlay(clip.jobId, clip.rank, choice);
  } catch (error) {
    console.error("Request refused:", error); // the real reason stays here, the page gets a plain sentence
    return Response.json({ error: friendlyMessage(error) }, { status: 400 });
  }

  // Making the video takes a while, so it carries on after this response is sent.
  if (started) after(() => runHookOverlay(clip.jobId, clip.rank));
  return Response.json(await describeHook(clip.jobId, clip.rank), { status: 202 });
}
