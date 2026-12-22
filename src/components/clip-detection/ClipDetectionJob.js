"use client";

import { useEffect, useState } from "react";
import { STAGES } from "@/features/viral-clip-detection/stages";
import ClipResults from "./ClipResults";
import DownloadAll from "./DownloadAll";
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
  Everything the page shows about one video. At the top its title (`heading`, from the page) and, once the shorts are made,
  "Download all as ZIP". Below, depending on how far along it is:
  - not started or failed: the start / try again screen
  - the clips are being found: the steps (ProcessingSteps), moved by what the server reports
  - the clips are found: their grid (ClipResults). With "Create shorts" it appears at once, and each card fills in as its short is
    made, so a finished one can be used without waiting for the rest. Without it, all the steps are ticked for a moment first
  - expired (the free 24 hours are over, the files are deleted): a short note, ExpiredProject
*/
export default function ClipDetectionJob({ jobId, openRank, heading }) {
  const { job, startJob, startFailed } = useClipDetectionJob(jobId);
  const [sawWork, setSawWork] = useState(false); // this visit watched the clips being found
  const [finishedShown, setFinishedShown] = useState(false); // the ticked steps were shown for a moment

  const finding = job?.status.state === "running";
  const withShorts = Boolean(job?.shorts) && job.shorts.state !== "idle";
  const finishing = sawWork && !withShorts && job.status.state === "done" && !finishedShown;
  if (finding && !sawWork) setSawWork(true);

  useEffect(() => {
    if (!finishing) return;
    const timer = setTimeout(() => setFinishedShown(true), FINISHED_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [finishing]);

  function screen() {
    if (!job) {
      return (
        <p className={styles.loading} role="status">
          Loading
        </p>
      );
    }
    if (job.status.state === "expired") return <ExpiredProject />;

    if (finding || finishing) {
      // The stage the server is in. A stage this page does not know yet keeps the first.
      const stage = finding ? Math.max(STAGES.findIndex((s) => s.key === job.status.stage), 0) : STAGES.length;
      return <ProcessingSteps steps={stepsFor(withShorts)} stage={stage} status={finishing ? "done" : "running"} />;
    }

    if (job.status.state === "done") {
      return <ClipResults jobId={jobId} result={job.result} shorts={job.shorts} openRank={openRank} />;
    }
    return <RunProgress status={job.status} onStart={startJob} startFailed={startFailed} />;
  }

  return (
    <>
      <header className={styles.header}>
        {heading}
        <DownloadAll jobId={jobId} job={job} />
      </header>
      {screen()}
    </>
  );
}
