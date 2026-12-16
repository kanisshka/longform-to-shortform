import { PlayIcon } from "@/components/icons";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import FinalPanel from "./FinalPanel";
import { getViralColor } from "./clipDisplay";
import ScoreBreakdown from "./ScoreBreakdown";
import styles from "./ClipCard.module.css";

/* One top clip: its rank, title, score, time, the AI's reason, a button that plays it, and the final short (vertical, with captions and a hook).
   The score is the viral score (0 to 100, see features/viral-score); the breakdown shows what it is made of. */
export default function ClipCard({ jobId, clip, onPlay, makingShorts = false }) {
  const { position, title, start, end, viral, reason } = clip;

  return (
    <article className={styles.card}>
      <span className={styles.rank} aria-hidden="true">
        {position}
      </span>
      <h3 className={styles.title}>
        <span className="visually-hidden">Clip {position}: </span>
        {title}
      </h3>
      <span className={styles.score} style={{ backgroundColor: getViralColor(viral.score) }}>
        <span className="visually-hidden">Viral score </span>
        {viral.score}
        <span className={styles.scoreLabel}> {viral.label}</span>
      </span>
      <p className={styles.time}>
        {formatTime(start)} &ndash; {formatTime(end)} &middot; {Math.round(end - start)} s
      </p>
      <p className={styles.reason}>{reason}</p>
      <div className={styles.breakdown}>
        <ScoreBreakdown viral={viral} />
      </div>
      <button className={styles.playButton} type="button" onClick={() => onPlay(clip)}>
        <PlayIcon size={16} />
        Play clip
        <span className="visually-hidden">
          {" "}
          {position}: {title}
        </span>
      </button>
      <div className={styles.hook}>
        <FinalPanel jobId={jobId} clip={clip} makingShorts={makingShorts} />
      </div>
    </article>
  );
}
