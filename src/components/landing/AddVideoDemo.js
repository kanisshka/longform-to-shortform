"use client";

import { progressBetween, useDemoClock } from "./useDemoClock";
import styles from "./Landing.module.css";

const LINK = "youtube.com/watch?v=Q7mH2xT9aLc";
const TITLE = "Open Garden Mesh Networks";
// When each part of the loop happens (ms): the link is typed, the button is pressed, the video downloads, then it is ready.
const TYPE_END = 2200;
const PRESS_END = 2800;
const DOWNLOAD_END = 5200;
const TOTAL = 8000;

/* Card 1: adding a video, the way the product does it: a link is typed, "Add video" is pressed, a bar fills, "Ready" appears. It repeats. */
export default function AddVideoDemo() {
  const { ref, t } = useDemoClock(TOTAL, 6200);
  const typed = Math.round(progressBetween(t, 0, TYPE_END) * LINK.length);
  const pressed = t >= TYPE_END && t < PRESS_END;
  const downloading = t >= PRESS_END && t < DOWNLOAD_END;
  const ready = t >= DOWNLOAD_END;
  const percent = Math.round(progressBetween(t, PRESS_END, DOWNLOAD_END) * 100);

  return (
    <div ref={ref} className={styles.stepScreen} role="img" aria-label="Demo: a link is pasted, the video downloads, and it is ready.">
      <div className={styles.pasteRow} aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
          <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        </svg>
        <span className={styles.ellipsis}>
          {LINK.slice(0, ready || downloading || pressed ? LINK.length : typed)}
          {!(downloading || ready) && <span className={styles.caret} />}
        </span>
        <span className={styles.addButton} data-pressed={pressed}>
          {downloading ? "Downloading…" : "Add video"}
        </span>
      </div>

      <div className={styles.demoStatus} aria-hidden="true">
        {downloading && (
          <>
            <span className={styles.demoStatusText}>Downloading the video… {percent}%</span>
            <span className={styles.demoBar}>
              <span style={{ width: `${percent}%` }} />
            </span>
          </>
        )}
        {ready && (
          <span className={styles.readyLine}>
            <svg width="16" height="16" viewBox="0 0 20 20">
              <circle cx="10" cy="10" r="9" fill="#3ecf8e" />
              <path d="M6 10.2l2.6 2.6L14 7.6" fill="none" stroke="#100f0e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Ready: <strong>{TITLE}</strong>
          </span>
        )}
        {!downloading && !ready && <span className={styles.demoStatusText}>Paste a YouTube link and press Add video.</span>}
      </div>

      <div className={styles.orRow} aria-hidden="true">
        <span />
        <span>or</span>
        <span />
      </div>
      <div className={styles.dropBox} aria-hidden="true">
        <strong>Drop a recording here</strong>
        <span>MP4, MOV, M4V, WebM or MKV</span>
      </div>
    </div>
  );
}
