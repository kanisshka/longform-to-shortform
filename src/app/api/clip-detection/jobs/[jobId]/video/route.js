import { createVideoResponse } from "@/features/viral-clip-detection/createVideoResponse";

/*
  GET /api/clip-detection/jobs/<jobId>/video
  The uploaded video, for the player on the results page.
  The browser can't open files from the storage folder itself, so the server sends them.
*/
export async function GET(request, { params }) {
  const { jobId } = await params;
  const response = await createVideoResponse(jobId, request.headers.get("range"));

  return response ?? new Response("This video was not found.", { status: 404 });
}
