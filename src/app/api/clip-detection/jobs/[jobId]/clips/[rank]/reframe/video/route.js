import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { getReframeVideoFileName } from "@/features/reframe/renderReframe";
import { createVideoResponse } from "@/features/viral-clip-detection/createVideoResponse";
import { jobFileExists } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/reframe/video
  The finished vertical video, for the preview and the download button.
  Add ?download=1 to make the browser save it as a file instead of just playing it.
*/
export async function GET(request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  const fileName = getReframeVideoFileName(clip.rank);
  if (!(await jobFileExists(clip.jobId, fileName))) {
    return new Response("This clip has no vertical video yet.", { status: 404 });
  }

  const response = await createVideoResponse(clip.jobId, request.headers.get("range"), fileName);
  response.headers.set("Cache-Control", "no-store"); // the file is replaced when the video is made again
  if (new URL(request.url).searchParams.has("download")) {
    response.headers.set("Content-Disposition", `attachment; filename="clip-${clip.rank}-vertical.mp4"`);
  }
  return response;
}
