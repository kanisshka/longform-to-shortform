import { createWriteStream } from "node:fs";
import { rm, stat } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { expiryTimeFor } from "../expiry/trialExpiry.js";
import { createJobFolder, getJobFolder, writeJobJson } from "./jobStorage.js";
import { getFileExtension } from "./uploadRules.js";

/*
  Step 1: save an uploaded video into a new job folder.

  The video is written to disk piece by piece as it arrives,
  so even a file of several gigabytes never has to fit in memory.
*/
export async function saveUploadedVideo({ originalFileName, sizeBytes, videoStream }) {
  const jobId = await createJobFolder();
  const jobFolder = getJobFolder(jobId);

  // We choose the file name ourselves; names typed by users can contain unsafe characters.
  const videoFileName = `video${getFileExtension(originalFileName)}`;
  const videoPath = path.join(jobFolder, videoFileName);

  try {
    await pipeline(videoStream, createWriteStream(videoPath));

    const { size } = await stat(videoPath);
    if (size !== sizeBytes) {
      throw new Error(`Upload incomplete: expected ${sizeBytes} bytes, received ${size}`);
    }

    const uploadedAt = new Date().toISOString();
    await writeJobJson(jobId, "job.json", {
      jobId,
      originalFileName,
      videoFileName,
      sizeBytes,
      uploadedAt,
      expiresAt: expiryTimeFor(uploadedAt), // deleted after 24 hours (features/expiry); starting the work on a paid plan keeps it longer
    });

    return jobId;
  } catch (error) {
    // Don't leave a half-saved upload behind.
    await rm(jobFolder, { recursive: true, force: true });
    throw error;
  }
}
