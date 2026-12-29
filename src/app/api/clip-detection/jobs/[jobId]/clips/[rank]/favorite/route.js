import { setFavorite } from "@/features/favorites/favorites";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";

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
  return Response.json({ favorite });
}
