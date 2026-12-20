"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import styles from "./Home.module.css";

const TrashIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3" />
  </svg>
);

/*
  "Delete" for one video. The first click asks "Delete this video and its shorts?"; the second one deletes it for good (the folder with
  the video, the clips and the shorts) and the page drops it straight away (onDeleted), without a reload. A video still being worked on is refused by the server with a plain sentence.
*/
export default function DeleteVideoButton({ jobId, title, compact = false, onDeleted }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/clip-detection/jobs/${jobId}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "The video could not be deleted. Please try again.");
      }
      onDeleted?.(jobId); // the page removes it at once, no reload needed
      router.refresh();
      setBusy(false); // the button is used again for the next video that takes this place
      setAsking(false);
    } catch (problem) {
      setError(problem.message);
      setBusy(false);
      setAsking(false);
    }
  }

  const question = (
    <span className={`${styles.confirm} ${styles.confirmPopup}`} role="group" aria-label={`Delete ${title}?`}>
      <span>Delete this video?</span>
      <button type="button" className={styles.confirmYes} disabled={busy} onClick={remove}>
        Delete
      </button>
      <button type="button" className={styles.confirmNo} disabled={busy} onClick={() => setAsking(false)}>
        Keep
      </button>
    </span>
  );

  return (
    <span className={styles.deleteWrap}>
      <button type="button" className={styles.deleteButton} onClick={() => setAsking(true)} aria-label={`Delete ${title}`} aria-expanded={asking}>
        <TrashIcon />
        {!compact && "Delete video"}
      </button>
      {asking && question}
      {error && (
        <span className={styles.deleteError} role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
