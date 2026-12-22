import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { getCoverFileName } from "@/features/hook-overlay/overlayHook";
import { smallCoverFileName } from "@/features/hook-overlay/smallCover";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getJobFolder, jobFileExists } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/final/cover
  The cover page of a finished short (its first frame, with the hook on it), a JPEG. 404 for a short made before covers existed.
  ?w=240 or ?w=480 asks for a smaller copy, for pages that show several shorts.
*/
export async function GET(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();
  if (!(await jobFileExists(clip.jobId, getCoverFileName(clip.rank)))) return new Response("This short has no cover.", { status: 404 });

  const query = new URL(request.url).searchParams;
  const fileName = await smallCoverFileName(clip.jobId, clip.rank, Number(query.get("w")));
  return new Response(await readFile(path.join(getJobFolder(clip.jobId), fileName)), {
    // A page that names the version (?v=) asks for a new address when the cover changes, so the browser may keep its copy.
    headers: { "Content-Type": "image/jpeg", "Cache-Control": query.has("v") ? "private, max-age=86400" : "no-store" },
  });
}
