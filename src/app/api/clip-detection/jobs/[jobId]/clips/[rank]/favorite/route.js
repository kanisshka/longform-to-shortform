import { after } from "next/server";
import { setFavorite } from "@/features/favorites/favorites";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { recordVideo } from "@/features/library/record";

/*
  PUT     /api/clip-detection/jobs/<jobId>/clips/<rank>/favorite   the heart is on: this short is kept under Favorites
  DELETE  the same address                                          the heart is off
*/
export async function PUT(_request, { params }) {
  return mark(params, true);
}

export async function DELETE(_request, { params }) {
  return mark(params, false);
}

async function mark(params, favorite) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  await setFavorite(clip.jobId, clip.rank, favorite);
  after(() => recordVideo(clip.jobId)); // to the database, once the heart has its answer
  return Response.json({ favorite });
}
