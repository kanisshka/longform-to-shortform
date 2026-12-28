import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFile, rename, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder, jobFileExists } from "../viral-clip-detection/jobStorage.js";

const execFileAsync = promisify(execFile);

/*
  One picture from a job's video, made once with FFmpeg and kept in the job folder, as the answer to a request for it.
  A page shows these instead of downloading the video, so it stays light.
*/
export async function stillResponse(jobId, { videoFileName, second, width, fileName }) {
  const folder = getJobFolder(jobId);
  const target = path.join(folder, fileName);

  if (!(await jobFileExists(jobId, fileName))) {
    // made beside it first, so a second request never reads half a picture
    const part = path.join(folder, `${randomUUID()}.jpg`);
    try {
      await execFileAsync("ffmpeg", ["-y", "-ss", String(second), "-i", path.join(folder, videoFileName), "-frames:v", "1", "-vf", `scale=${width}:-2`, "-q:v", "5", part]);
      await rename(part, target);
    } catch (error) {
      await rm(part, { force: true });
      // another request may have made it meanwhile
      if (!(await jobFileExists(jobId, fileName))) {
        console.error("Picture failed:", error.message);
        return new Response("No picture could be made.", { status: 404 });
      }
    }
  }

  return new Response(await readFile(target), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" } });
}
