"use client";

import { useEffect, useRef } from "react";
import FinalPanel from "./FinalPanel";
import styles from "./ClipDialog.module.css";

/*
  The edit window of one short: its title, and the short itself on the right with the looks to change on the left (FinalPanel): the hook text,
  the hook style, the caption style, and download.
  It is a native <dialog>, so Escape closes it, the keyboard stays inside it and screen readers know it is a window.
*/
export default function ClipDialog({ jobId, clip, job, makingShorts, onClose }) {
  const { position, title } = clip;
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; // the page behind does not scroll
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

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
          <span className={styles.rank} aria-hidden="true">
            {position}
          </span>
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
