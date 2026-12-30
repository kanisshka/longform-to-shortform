"use client";

import FinalPanel from "./FinalPanel";
import ScoreBadge from "./ScoreBadge";
import styles from "./ClipDialog.module.css";
import { useModal } from "./useModal";

/*
  The edit window of one short: its title, and the short itself on the right with the looks to change on the left (FinalPanel): the hook text,
  the hook style, the caption style, and download.
  It is a native <dialog>, so Escape closes it, the keyboard stays inside it and screen readers know it is a window.
*/
export default function ClipDialog({ jobId, clip, job, makingShorts, onClose }) {
  const { title } = clip;
  const dialogRef = useModal();

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={`clip-title-${clip.rank}`}
      onClose={onClose}
      onClick={(event) => event.target === dialogRef.current && dialogRef.current.close()} // a click on the dark backdrop
    >
      <div className={styles.content}>
        <header className={styles.header}>
          <ScoreBadge score={clip.viral.score} />
          <h2 id={`clip-title-${clip.rank}`} className={styles.title}>
            {title}
          </h2>
          <button type="button" className={styles.close} onClick={() => dialogRef.current.close()} aria-label="Close">
            ×
          </button>
        </header>

        <FinalPanel jobId={jobId} clip={clip} job={job} makingShorts={makingShorts} />
      </div>
    </dialog>
  );
}
