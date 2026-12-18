import Link from "next/link";
import { STAGES } from "@/features/viral-clip-detection/stages";
import styles from "./Home.module.css";

const SHORT_LABELS = { extracting: "Prepare", transcribing: "Listen", finding: "Find moments", rating: "Pick", analyzing: "Check" };

// "Processing now": the video being worked on, its stages, and a bar. When nothing is running it says so.
export default function ProcessingCard({ video }) {
  if (!video) {
    return (
      <section className={styles.card} aria-labelledby="processing-heading">
        <p id="processing-heading" className={styles.cardLabel}>
          Processing now
        </p>
        <p className={styles.empty}>Nothing is being worked on right now. Add a video above to start.</p>
      </section>
    );
  }

  const stageIndex = STAGES.findIndex((stage) => stage.key === video.stage);
  const detecting = stageIndex !== -1; // otherwise the clips are found and the shorts are being made
  return (
    <section className={styles.card} aria-labelledby="processing-heading">
      <p id="processing-heading" className={styles.cardLabel}>
        <span className={styles.liveDot} />
        Processing now
      </p>
      <h3 className={styles.cardTitle}>{video.title}</h3>

      <div className={styles.progress} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={video.percent} aria-label="Progress">
        <span style={{ width: `${video.percent}%` }} />
      </div>

      <ul className={styles.pills}>
        {STAGES.map((stage, index) => {
          const state = !detecting || index < stageIndex ? "done" : index === stageIndex ? "current" : "next";
          return (
            <li key={stage.key} data-state={state}>
              {state === "done" && "✓ "}
              {SHORT_LABELS[stage.key]}
              {state === "current" && ` · ${video.percent}%`}
            </li>
          );
        })}
        <li data-state={detecting ? "next" : "current"}>
          {video.shortsTotal > 0 ? `Shorts · ${video.shortsDone} of ${video.shortsTotal}` : "Shorts"}
        </li>
      </ul>

      <p className={styles.cardText}>{video.statusText}. It keeps working on our side if you leave this page.</p>
      <Link className={styles.outlineButton} href={`/clip-detection/${video.jobId}`}>
        Open this video
      </Link>
    </section>
  );
}
