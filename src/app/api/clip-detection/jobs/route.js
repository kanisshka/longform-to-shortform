import { checkNewVideo, RejectedVideo } from "@/features/add-video/checkNewVideo";
import { currentUser } from "@/features/auth/serverAuth";
import { claimVideo } from "@/features/library/videos";
import { accountFor } from "@/features/plans/account";
import { whyNot } from "@/features/plans/planRules";
import { saveUploadedVideo } from "@/features/viral-clip-detection/saveUploadedVideo";
import { getVideoFileError } from "@/features/viral-clip-detection/uploadRules";

/*
  POST /api/clip-detection/jobs
  Uploads a video and creates a new clip-detection job.

  The browser sends the video file itself as the request body (not inside a form),
  so the server can save it while it streams in.
  Headers: X-File-Name (the original name, URL-encoded) and Content-Length (bytes).
*/
export async function POST(request) {
  // proxy.js leaves this one route out (it would cut the video off at 10 MB), so the login is checked here
  const user = await currentUser();
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

  const originalFileName = readFileName(request);
  const sizeBytes = Number(request.headers.get("content-length"));

  if (!originalFileName || !sizeBytes || !request.body) {
    return Response.json({ error: "No video was received." }, { status: 400 });
  }

  const validationError = getVideoFileError(originalFileName, sizeBytes);
  if (validationError) {
    return Response.json({ error: validationError }, { status: 400 });
  }

  try {
    const account = await accountFor(user.id); // the trial used up, or no minutes left: said before the file is saved
    const refused = whyNot(account);
    if (refused) return Response.json({ error: refused }, { status: 403 });

    const jobId = await saveUploadedVideo({
      originalFileName,
      sizeBytes,
      videoStream: request.body,
    });
    // too short, too long for the plan, no sound, nobody speaking: refused here, with the reason
    await checkNewVideo(jobId, { planProblem: (seconds) => whyNot(account, seconds) });
    await claimVideo(jobId, user.id);
    return Response.json({ jobId }, { status: 201 });
  } catch (error) {
    if (error instanceof RejectedVideo) return Response.json({ error: error.message }, { status: 422 });
    console.error("Video upload failed:", error);
    return Response.json({ error: "The upload failed. Please try again." }, { status: 500 });
  }
}

// The browser URL-encodes the file name so any character survives inside a header.
function readFileName(request) {
  try {
    return decodeURIComponent(request.headers.get("x-file-name") ?? "");
  } catch {
    return "";
  }
}
