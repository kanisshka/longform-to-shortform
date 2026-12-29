import { friendlyMessage } from "@/features/errors/friendlyMessage";
import { isFavorite } from "@/features/favorites/favorites";
import { after } from "next/server";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { beginFinalShort, describeFinalShort, runFinalShort } from "@/features/final-short/runFinalShort";
import { recordVideo } from "@/features/library/record";

/*
  GET  /api/clip-detection/jobs/<jobId>/clips/<rank>/final
       How far the clip's final short is: status, the hooks that were written, and which one is drawn. favorite: its heart is on.

  POST /api/clip-detection/jobs/<jobId>/clips/<rank>/final
       Makes the final short (vertical, with the hook). Also used to try again after a failure.
       Optional body { "choice": 1 } switches to another written hook and draws it.
       Optional body { "captionStyle": "karaoke" } (or "off") switches the caption look and draws it again.
       Optional body { "hookStyle": "word-pop" } switches the look of the hook line and draws it again.
       Optional body { "hookPosition": "top" | "middle" | "bottom" } moves the hook on the cover page and draws it again.
       Optional body { "captionPosition": "top" | "middle" | "bottom" } moves the captions and draws them again.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  return Response.json(await describe(clip));
}

export async function POST(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  const { choice, captionStyle, hookStyle, hookPosition, captionPosition } = await request.json().catch(() => ({}));
  if (choice !== undefined && !Number.isInteger(choice)) {
    return Response.json({ error: "That hook does not exist." }, { status: 400 });
  }

  let started;
  try {
    started = await beginFinalShort(clip.jobId, clip.rank, choice, captionStyle, hookStyle, hookPosition, captionPosition);
  } catch (error) {
    console.error("Request refused:", error); // the real reason stays here, the page gets a plain sentence
    return Response.json({ error: friendlyMessage(error) }, { status: 400 });
  }

  // Making the video takes a while, so it carries on after this response is sent.
  if (started) {
    after(async () => {
      await runFinalShort(clip.jobId, clip.rank);
      await recordVideo(clip.jobId); // the new look, hook or words go to the database too
    });
  }
  return Response.json(await describe(clip), { status: 202 });
}

async function describe({ jobId, rank }) {
  return { ...(await describeFinalShort(jobId, rank)), favorite: await isFavorite(jobId, rank) };
}
