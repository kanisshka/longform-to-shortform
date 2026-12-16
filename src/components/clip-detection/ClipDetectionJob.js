"use client";

import ClipResults from "./ClipResults";
import styles from "./ClipDetectionJob.module.css";
import RunProgress from "./RunProgress";
import { useClipDetectionJob } from "./useClipDetectionJob";

/*
  Everything the page shows about one video, depending on how far along it is:
  - not started, still working, or failed: the progress screen
  - finished: the video and the clips that were found
*/
export default function ClipDetectionJob({ jobId }) {
  const { job, startJob, startFailed } = useClipDetectionJob(jobId);

  if (!job) {
    return (
      <p className={styles.loading} role="status">
        Loading…
      </p>
    );
  }
  if (job.status.state === "done") {
    return <ClipResults jobId={jobId} result={job.result} shorts={job.shorts} />;
  }
  return <RunProgress status={job.status} onStart={startJob} startFailed={startFailed} />;
}
