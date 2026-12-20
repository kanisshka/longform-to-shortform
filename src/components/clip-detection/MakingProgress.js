"use client";

import { processingPercent } from "@/features/dashboard/summarize";
import { useGlidingPercent } from "./useGlidingPercent";
import styles from "./MakingProgress.module.css";

/*
  The screen while a video is being worked on: one big percentage and a bar, and "This may take a few minutes". No steps, no spinner.
  The real progress (processingPercent: finding the clips is the first 60%, making the shorts the rest) arrives in jumps; the number
  shown glides toward it (see useGlidingPercent). When the work is finished it glides on to 100 and then calls `onFinished`.
*/
export default function MakingProgress({ job, finished, onFinished }) {
  const target = finished ? 100 : processingPercent(job.status, job.shorts);
  const shown = useGlidingPercent(target, onFinished);

  const whole = Math.floor(shown);
  return (
    <section className={styles.card} aria-labelledby="making-heading">
      <h2 id="making-heading" className={styles.heading}>
        Making your shorts
      </h2>
      <p className={styles.number} aria-hidden="true">
        {whole}
        <span>%</span>
      </p>
      <div className={styles.track} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={whole} aria-label="Making your shorts">
        <span className={styles.fill} style={{ width: `${shown}%` }} />
      </div>
      <p className={styles.note}>This may take a few minutes.</p>
    </section>
  );
}
