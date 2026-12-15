import { downloadVideoLink, LinkError } from "@/features/video-link/downloadVideoLink";

/*
  POST /api/clip-detection/jobs/from-link
  Body: { "url": "https://www.youtube.com/watch?v=..." }
  Downloads the video of a link into a new job folder and answers with its jobId, like an upload does.
  The answer comes when the download is finished, which can take a while for a long video.
*/
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.url !== "string") {
    return Response.json({ error: "No link was received." }, { status: 400 });
  }

  try {
    const jobId = await downloadVideoLink(body.url);
    return Response.json({ jobId }, { status: 201 });
  } catch (error) {
    if (error instanceof LinkError) {
      console.error("Video link failed:", error.message, error.cause?.stderr ?? "");
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Video link failed:", error);
    return Response.json({ error: "The video could not be downloaded. Please try again." }, { status: 500 });
  }
}
