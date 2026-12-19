"use client";

import { useState } from "react";
import ClipResults from "./ClipResults";
import styles from "./ClipDetectionJob.module.css";
import MakingProgress from "./MakingProgress";
import RunProgress from "./RunProgress";
import { useClipDetectionJob } from "./useClipDetectionJob";

/*
  Everything the page shows about one video, depending on how far along it is:
  - not started or failed: the start / try again screen
  - being worked on (finding the clips, making the shorts): one smooth percentage (MakingProgress), which glides to 100% when it ends
  - finished: the shorts that were made
*/
export default function ClipDetectionJob({ jobId }) {
  const { job, startJob, startFailed } = useClipDetectionJob(jobId);
  const [sawWork, setSawWork] = useState(false); // this visit watched the video being worked on
  const [finishedShown, setFinishedShown] = useState(false); // the percentage has reached 100

  if (!job) {
    return (
      <p className={styles.loading} role="status">
        Loading
      </p>
    );
  }

  const working = job.status.state === "running" || (job.status.state === "done" && job.shorts?.state === "running");
  if (working && !sawWork) setSawWork(true);

  const finishing = sawWork && !working && job.status.state === "done" && !finishedShown;
  if (working || finishing) return <MakingProgress job={job} finished={!working} onFinished={() => setFinishedShown(true)} />;

  if (job.status.state === "done") {
    return <ClipResults jobId={jobId} result={job.result} shorts={job.shorts} />;
  }
  return <RunProgress status={job.status} onStart={startJob} startFailed={startFailed} />;
}
