"use client";

import { useEffect, useRef, useState } from "react";
import { PlayIcon } from "@/components/icons";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import FinalPanel from "./FinalPanel";
import ScoreBreakdown from "./ScoreBreakdown";
import { getViralColor, SCORE_TEXT_COLOR } from "./clipDisplay";
import styles from "./ClipDialog.module.css";

/*
  The detail window of one short: title, score, time, why the AI picked it, how the score is made, the original moment of the long
  video (plays only that part), and the finished short with its hook, captions and download.
  It is a native <dialog>, so Escape closes it, the keyboard stays inside it and screen readers know it is a window.
*/
export default function ClipDialog({ jobId, clip, job, makingShorts, onClose }) {
  const { position, title, start, end, viral, reason } = clip;
  const dialogRef = useRef(null);
  const [showOriginal, setShowOriginal] = useState(false);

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
          <span className={styles.score} style={{ backgroundColor: getViralColor(viral.score), color: SCORE_TEXT_COLOR }}>
            <span className="visually-hidden">Viral score </span>
            {viral.score}
            <span className={styles.scoreLabel}> {viral.label}</span>
          </span>
          <button type="button" className={styles.close} onClick={() => dialogRef.current.close()} aria-label="Close">
            ×
          </button>
        </header>

        <p className={styles.time}>
          {formatTime(start)} &ndash; {formatTime(end)} &middot; {Math.round(end - start)} s
        </p>
        <p className={styles.reason}>{reason}</p>
        <ScoreBreakdown viral={viral} />

        <button className={styles.playButton} type="button" onClick={() => setShowOriginal((shown) => !shown)} aria-expanded={showOriginal}>
          <PlayIcon size={16} />
          {showOriginal ? "Hide the original moment" : "Watch the original moment"}
        </button>
        {showOriginal && (
          // #t=start,end: the browser plays only this part of the long video
          <video
            className={styles.original}
            src={`/api/clip-detection/jobs/${jobId}/video#t=${start},${end}`}
            controls
            autoPlay
            preload="metadata"
          />
        )}

        <FinalPanel jobId={jobId} clip={clip} job={job} makingShorts={makingShorts} />
      </div>
    </dialog>
  );
}
