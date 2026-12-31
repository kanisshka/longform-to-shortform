/*
  What each kind of account may do. There are no accounts yet, so every video is on "free".

  When subscriptions come: add the paid plans here, and save the user's plan name as `plan` in the video's
  job.json when it is added. Nothing else has to change.
*/
import { readJobJsonIfExists } from "../viral-clip-detection/jobStorage.js";

export const PLANS = {
  // 10 shorts take about 10 to 30 minutes to make and use about 25 of the free AI's 100 requests a day.
  free: { maxShortsPerVideo: 10 },
};

// A plan that does not exist gets the free limits, never no limit.
export const getPlan = (name) => (Object.hasOwn(PLANS, name ?? "") ? PLANS[name] : PLANS.free);

// The limits for one video.
export const getJobPlan = async (jobId) => getPlan((await readJobJsonIfExists(jobId, "job.json"))?.plan);
