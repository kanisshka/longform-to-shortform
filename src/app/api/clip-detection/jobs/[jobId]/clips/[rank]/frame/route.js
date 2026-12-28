import { clipNotFound, findClip } from "@/features/hook-overlay/findClip";
import { stillResponse } from "@/features/video-tools/still";
import { findJob, readJobJson } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/clips/<rank>/frame
  The wide picture of the long video where this clip starts, for the dashboard.
*/
export async function GET(_request, { params }) {
  const clip = await findClip(params);
  if (!clip) return clipNotFound();

  const [job, { clips }] = await Promise.all([findJob(clip.jobId), readJobJson(clip.jobId, "clips.json")]);
  const second = Math.max(Math.floor(clips.find(({ rank }) => rank === clip.rank)?.start ?? 0), 0);
  // the second is in the file name: clips found again get new pictures
  return stillResponse(clip.jobId, { videoFileName: job.videoFileName, second, width: 960, fileName: `frame-${clip.rank}-${second}.jpg` });
}
