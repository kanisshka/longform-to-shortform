import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { getFinalVideoFileName } from "@/features/final-short/runFinalShort";
import { createVideoResponse } from "@/features/viral-clip-detection/createVideoResponse";
import { jobFileExists } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/final/video
  The finished short, for the preview and the download button. Add ?download=1 to save it as a file.
*/
export async function GET(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  const fileName = getFinalVideoFileName(clip.rank);
  if (!(await jobFileExists(clip.jobId, fileName))) {
    return new Response("This clip has no final short yet.", { status: 404 });
  }

  const response = await createVideoResponse(clip.jobId, request.headers.get("range"), fileName);
  response.headers.set("Cache-Control", "no-store"); // the file is replaced when another hook is chosen
  if (new URL(request.url).searchParams.has("download")) {
    response.headers.set("Content-Disposition", `attachment; filename="clip-${clip.rank}-short.mp4"`);
  }
  return response;
}
