import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { getJobFolder } from "../viral-clip-detection/jobStorage.js";
import { getCoverFileName } from "./makeCover.js";

const execFileAsync = promisify(execFile);

// The widths a page may ask for: a thumbnail on Home, a card on the project page. Any other number gets the full cover.
export const SMALL_COVER_WIDTHS = [240, 480];

/*
  A smaller copy of a short's cover, so that a page with several shorts stays light (the full cover is about 150 KB).
  It is made once with FFmpeg and kept in the job folder, and made again when the cover has changed since. Gives back the
  name of the file to send: the small copy, or the full cover if the copy could not be made.
*/
export async function smallCoverFileName(jobId, rank, width) {
  const cover = getCoverFileName(rank);
  if (!SMALL_COVER_WIDTHS.includes(width)) return cover;

  const folder = getJobFolder(jobId);
  const small = `cover-${rank}-${width}.jpg`;
  const work = path.join(folder, `cover-${rank}-${width}-${randomUUID()}.jpg`); // written aside first, so a half-made picture is never sent
  try {
    const coverChanged = (await stat(path.join(folder, cover))).mtimeMs;
    const smallMade = await stat(path.join(folder, small)).then((file) => file.mtimeMs, () => 0);
    if (smallMade >= coverChanged) return small;

    await execFileAsync("ffmpeg", ["-v", "error", "-y", "-i", path.join(folder, cover), "-vf", `scale=${width}:-2`, "-q:v", "4", work]);
    await rename(work, path.join(folder, small));
    return small;
  } catch (error) {
    console.error("Small cover failed:", error.message);
    await rm(work, { force: true });
    return cover;
  }
}
