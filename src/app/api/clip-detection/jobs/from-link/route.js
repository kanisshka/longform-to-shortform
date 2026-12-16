import { downloadVideoLink, LinkError } from "@/features/video-link/downloadVideoLink";

/*
  POST /api/clip-detection/jobs/from-link
  Body: { "url": "https://www.youtube.com/watch?v=..." }
  Downloads the video of a link into a new job folder, like an upload does.

  The answer is not one block but a stream of lines (one small JSON object per line), so the page can show a
  progress bar while the download is running:
      {"progress": 37}                       (many times, 0 to 99)
      {"jobId": "..."}                       (the last line when it worked: the video is saved)
      {"error": "This video is private."}    (the last line when it did not work)
  The answer always has status 200, because the status is sent before the download starts; a failure is the "error" line.
*/
export async function POST(request) {
  const body = await request.json().catch(() => null);
  if (typeof body?.url !== "string") {
    return Response.json({ error: "No link was received." }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (message) => controller.enqueue(encoder.encode(`${JSON.stringify(message)}\n`));
      try {
        const jobId = await downloadVideoLink(body.url, { onProgress: (percent) => send({ progress: percent }) });
        send({ jobId });
      } catch (error) {
        if (error instanceof LinkError) {
          console.error("Video link failed:", error.message, error.cause?.stderr ?? "");
          send({ error: error.message });
        } else {
          console.error("Video link failed:", error);
          send({ error: "The video could not be downloaded. Please try again." });
        }
      }
      controller.close();
    },
  });

  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
