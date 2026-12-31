import { after } from "next/server";
import { friendlyMessage } from "@/features/errors/friendlyMessage";
import { readEditableWords, saveEditedWords } from "@/features/captions/editWords";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { recordVideo } from "@/features/library/record";
import { readStatus } from "@/features/viral-clip-detection/jobStatus";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/transcript
      The words of the short with their times: { edited, words: [{ start, end, text, original }] }. `text` is what is written now,
      `original` what the transcript heard.

  PUT /api/clip-detection/jobs/<jobId>/clips/<rank>/transcript
      Body { "texts": ["Hello", "world", ...] }, one text for each word in the order GET gave them (the times cannot be changed), or
      { "texts": null } to go back to the original. The captions of the short are then deleted, so the page asks for the short to be
      made again (POST .../final), which draws the new words. Refused (409) while the short is being made.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();
  return Response.json(await readEditableWords(clip.jobId, clip.rank));
}

export async function PUT(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();
  if ((await readStatus(clip.jobId, `final-${clip.rank}-status.json`)).state === "running") {
    return Response.json({ error: "This short is being made right now. Try again when it is ready." }, { status: 409 });
  }
  const body = await request.json().catch(() => null);
  if (!body || !("texts" in body)) return Response.json({ error: "Those captions could not be saved." }, { status: 400 });
  try {
    await saveEditedWords(clip.jobId, clip.rank, body.texts);
  } catch (error) {
    console.error("Request refused:", error);
    return Response.json({ error: friendlyMessage(error) }, { status: 400 });
  }
  after(() => recordVideo(clip.jobId));
  return Response.json(await readEditableWords(clip.jobId, clip.rank));
}
