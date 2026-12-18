import { friendlyMessage } from "../errors/friendlyMessage.js";
import { readJobJsonIfExists, writeJobJson } from "./jobStorage.js";

/*
  status.json tells what a video is doing right now. The results page reads it to show progress.

    { state: "running", stage: "rating", detail: { label: "Rating the best clips", done: 3, total: 16 } }
    { state: "failed",  stage: "rating", error: "<what really went wrong, for us>" }
    { state: "done" }

  A video that was never started has no status.json, so its state is "idle".
  (`stage` is one of the keys in stages.js. `detail` is only there while a step has progress to show.)

  What really went wrong is kept in the file (and in the server log), but readStatus gives the page a plain sentence instead
  (see errors/friendlyMessage.js), so no technical message ever reaches the screen.
*/
// `fileName` is only different for other kinds of work on the same video (Hook Overlay keeps one per clip).
export async function readStatus(jobId, fileName = "status.json") {
  const saved = await readJobJsonIfExists(jobId, fileName);
  if (!saved) return { state: "idle" };

  const { pid, ...status } = saved;

  // The work runs inside the server. If the server stopped (it was restarted, or it crashed),
  // nobody is working on this video any more, so it must not stay "running" forever.
  if (status.state === "running" && !isProcessAlive(pid)) {
    return {
      state: "failed",
      stage: status.stage,
      error: friendlyMessage("The server stopped before this finished.", { stage: status.stage }),
    };
  }
  if (status.error !== undefined) return { ...status, error: friendlyMessage(status.error, { stage: status.stage }) };
  return status;
}

// Saves the status, together with the id of the server process doing the work (see readStatus).
export async function writeStatus(jobId, status, fileName = "status.json") {
  if (status.error) console.error(`[${jobId}] ${fileName} failed at "${status.stage}":`, status.error); // for us, never for the page
  await writeJobJson(jobId, fileName, { ...status, pid: process.pid });
}

// Signal 0 doesn't send anything: it only checks that the process exists.
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM"; // EPERM: the process exists but belongs to someone else
  }
}
