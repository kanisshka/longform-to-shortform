import { jobFileExists } from "@/features/viral-clip-detection/jobStorage";
import { createVideoResponse } from "@/features/viral-clip-detection/createVideoResponse";
import { getHookVideoFileName } from "@/features/hook-overlay/overlayHook";
import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/hook/video
  The finished clip with its hook drawn on it, for the preview and the download button.
  Add ?download=1 to make the browser save it as a file instead of just playing it.
*/
export async function GET(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  const fileName = getHookVideoFileName(clip.rank);
  if (!(await jobFileExists(clip.jobId, fileName))) {
    return new Response("This clip has no hook video yet.", { status: 404 });
  }

  const response = await createVideoResponse(clip.jobId, request.headers.get("range"), fileName);
  // This file is replaced whenever another hook is chosen, so the browser must never keep a copy.
  response.headers.set("Cache-Control", "no-store");
  if (new URL(request.url).searchParams.has("download")) {
    response.headers.set("Content-Disposition", `attachment; filename="clip-${clip.rank}-with-hook.mp4"`);
  }
  return response;
}
