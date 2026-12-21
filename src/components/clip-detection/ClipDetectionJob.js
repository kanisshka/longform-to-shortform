"use client";

import { useEffect, useState } from "react";
import { STAGES } from "@/features/viral-clip-detection/stages";
import ClipResults from "./ClipResults";
import ExpiredProject from "./ExpiredProject";
import ProcessingSteps from "./ProcessingSteps";
import styles from "./ClipDetectionJob.module.css";
import RunProgress from "./RunProgress";
import { useClipDetectionJob } from "./useClipDetectionJob";

const FINISHED_PAUSE_MS = 1200; // every step ticked, shown for a moment before the shorts appear

// The steps as the server really does the work (viral-clip-detection/stages.js), then making the shorts.
// A short name for the circle and one sentence for the line under the row.
const WORDS = {
  extracting: { label: "Prepare video", sentence: "Preparing your video…" },
  transcribing: { label: "Transcribe", sentence: "Listening to every word…" },
  finding: { label: "Find moments", sentence: "Finding the best moments…" },
  rating: { label: "Pick the best", sentence: "Picking the strongest ones…" },
  analyzing: { label: "Check them", sentence: "Checking how they will do…" },
  shorts: { label: "Make shorts", sentence: "Making your shorts…" },
};
const stepsFor = (withShorts) => [...STAGES.map(({ key }) => key), ...(withShorts ? ["shorts"] : [])].map((key) => ({ key, ...WORDS[key] }));

/*
  Everything the page shows about one video, depending on how far along it is:
  - not started or failed: the start / try again screen
  - being worked on (finding the clips, making the shorts): the steps (ProcessingSteps), moved by what the server reports. When the work
    ends, all the steps are ticked for a moment
  - finished: the shorts that were made
  - expired (the free 24 hours are over, the files are deleted): a short note, ExpiredProject
*/
export default function ClipDetectionJob({ jobId }) {
  const { job, startJob, startFailed } = useClipDetectionJob(jobId);
  const [sawWork, setSawWork] = useState(false); // this visit watched the video being worked on
  const [finishedShown, setFinishedShown] = useState(false); // the ticked steps were shown for a moment

  const working = Boolean(job) && (job.status.state === "running" || (job.status.state === "done" && job.shorts?.state === "running"));
  const finishing = Boolean(job) && sawWork && !working && job.status.state === "done" && !finishedShown;
  if (working && !sawWork) setSawWork(true);

  useEffect(() => {
    if (!finishing) return;
    const timer = setTimeout(() => setFinishedShown(true), FINISHED_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [finishing]);

  if (!job) {
    return (
      <p className={styles.loading} role="status">
        Loading
      </p>
    );
  }
  if (job.status.state === "expired") return <ExpiredProject />;

  if (working || finishing) {
    const withShorts = Boolean(job.shorts) && job.shorts.state !== "idle";
    const steps = stepsFor(withShorts);
    // Finding the clips: the stage the server is in. Making the shorts: the last step. A stage this page does not know yet keeps the first.
    const stage = job.status.state === "running" ? Math.max(STAGES.findIndex((s) => s.key === job.status.stage), 0) : STAGES.length;
    const { done = 0, total = 0 } = job.shorts ?? {};
    const detail = stage === STAGES.length && total > 0 ? `${Math.min(done + 1, total)} of ${total}` : undefined;
    return <ProcessingSteps steps={steps} stage={stage} status={finishing ? "done" : "running"} detail={detail} />;
  }

  if (job.status.state === "done") {
    return <ClipResults jobId={jobId} result={job.result} shorts={job.shorts} />;
  }
  return <RunProgress status={job.status} onStart={startJob} startFailed={startFailed} />;
}
