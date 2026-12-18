"use client";

import { useRef, useState } from "react";
import LoadingBar from "@/components/LoadingBar";
import { useAddVideo } from "@/components/useAddVideo";
import { ALLOWED_VIDEO_EXTENSIONS } from "@/features/viral-clip-detection/uploadRules";
import styles from "./Home.module.css";

// The dark bar at the top: paste a link or upload a file; the video is added here, then the visitor chooses the look (see useAddVideo).
export default function AddVideoBar() {
  const fileInputRef = useRef(null);
  const [link, setLink] = useState("");
  const { state, busy, addLink, addFile, clearError } = useAddVideo();

  return (
    <section className={styles.bar} aria-label="Add a video">
      <form
        className={styles.barRow}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          addLink(link);
        }}
      >
        <label htmlFor="home-link" className="visually-hidden">
          Video link
        </label>
        <input
          id="home-link"
          className={styles.barInput}
          type="url"
          placeholder="Paste a YouTube link to start a new video"
          value={link}
          disabled={busy}
          onChange={(event) => {
            setLink(event.target.value);
            clearError();
          }}
          aria-describedby="home-status"
        />
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_VIDEO_EXTENSIONS.join(",")}
          hidden
          onChange={(event) => {
            const file = event.target.files[0];
            event.target.value = "";
            addFile(file);
          }}
        />
        <button type="button" className={styles.barUpload} disabled={busy} onClick={() => fileInputRef.current.click()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
          </svg>
          Upload
        </button>
        <button type="submit" className={styles.barGo} disabled={busy}>
          {busy ? "Working…" : "Find clips"}
          {!busy && (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          )}
        </button>
      </form>

      {busy && <LoadingBar percent={state.percent} label="Progress" />}

      <div className={styles.barFoot}>
        <ul className={styles.chips} aria-label="What will be used">
          <li>
            <span>Clip length</span> <strong>Auto</strong>
          </li>
          <li>
            <span>Format</span> <strong>9:16</strong>
          </li>
          <li>
            <span>Captions</span> <strong>On</strong>
          </li>
          <li>
            <span>Hook overlay</span> <strong>On</strong>
          </li>
        </ul>
        <p id="home-status" className={styles.barNote} data-error={state.status === "error"} role={state.status === "error" ? "alert" : "status"}>
          {state.message || "You choose the hook and caption look in the next step."}
        </p>
      </div>
    </section>
  );
}
