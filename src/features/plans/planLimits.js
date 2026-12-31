/*
  What one video gets while it is being made: how many shorts at most, and whether they carry our logo. It is written into the
  video's job.json when the work starts (see account.js), so the video keeps it even if the plan or the person's plan changes.
*/
import { readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";

// For a video with nothing written: added before plans existed, or the plans table has not been set up.
export const DEFAULT_LIMITS = { maxShortsPerVideo: 10, watermark: false };

export const getJobLimits = async (jobId) => ({ ...DEFAULT_LIMITS, ...(await readJobJsonIfExists(jobId, "job.json"))?.limits });
