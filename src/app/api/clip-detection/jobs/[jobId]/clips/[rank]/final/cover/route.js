import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { getCoverFileName } from "@/features/hook-overlay/overlayHook";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { getJobFolder, jobFileExists } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/final/cover
  The cover page of a finished short (its first frame, with the hook on it), a JPEG. 404 for a short made before covers existed.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();
  const fileName = getCoverFileName(clip.rank);
  if (!(await jobFileExists(clip.jobId, fileName))) return new Response("This short has no cover.", { status: 404 });
  return new Response(await readFile(path.join(getJobFolder(clip.jobId), fileName)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" },
  });
}
