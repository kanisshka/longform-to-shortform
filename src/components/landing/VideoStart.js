"use client";

import { useRef, useState } from "react";
import LoadingBar from "@/components/LoadingBar";
import { useAddVideo } from "@/components/useAddVideo";
import { ALLOWED_VIDEO_EXTENSIONS } from "@/features/viral-clip-detection/uploadRules";
import styles from "./Landing.module.css";

/*
  Where a visitor adds a video on the landing page: a link box and "Upload a file".
  The video is added right here (see useAddVideo): a loading bar shows the download or upload, and when the video is on the server the
  visitor goes straight to the tool's "choose the look" step, so nothing is asked twice.
  `id` is the input's id, `fieldClassName` gives the box its look (dark in the hero, white in the orange band at the bottom),
  `showUpload` turns the "Upload a file" row on or off.
*/
export default function VideoStart({ id, fieldClassName = "", showUpload = true }) {
  const fileInputRef = useRef(null);
  const [link, setLink] = useState("");
  const { state, busy, addLink, addFile, clearError } = useAddVideo();

  function handleFileChosen(event) {
    const file = event.target.files[0];
    event.target.value = ""; // lets the same file be chosen again later
    addFile(file);
  }

  return (
    <>
      <form
        className={`${styles.field} ${fieldClassName}`}
        onSubmit={(event) => {
          event.preventDefault();
          addLink(link);
        }}
        noValidate
      >
        <label htmlFor={id} className={styles.visuallyHidden}>
          Video link
        </label>
        <input
          id={id}
          className={styles.fieldInput}
          type="url"
          placeholder="Paste a YouTube link"
          value={link}
          disabled={busy}
          onChange={(event) => {
            setLink(event.target.value);
            clearError();
          }}
          aria-describedby={state.message ? `${id}-status` : undefined}
        />
        <button type="submit" className={styles.fieldButton} disabled={busy}>
          {busy ? "Working…" : "Find my clips"}
        </button>
      </form>

      {showUpload && (
        <div className={styles.uploadRow}>
          <input ref={fileInputRef} type="file" accept={ALLOWED_VIDEO_EXTENSIONS.join(",")} onChange={handleFileChosen} hidden />
          <button type="button" className={styles.uploadLink} disabled={busy} onClick={() => fileInputRef.current.click()}>
            Upload a file
          </button>
          <span>MP4, MOV, M4V, WebM or MKV, up to 4 GB</span>
        </div>
      )}

      {busy && (
        <div className={styles.startProgress}>
          <LoadingBar percent={state.percent} label="Progress" />
        </div>
      )}
      {state.message && (
        <p id={`${id}-status`} className={state.status === "error" ? styles.linkError : styles.startMessage} role={state.status === "error" ? "alert" : "status"}>
          {state.message}
        </p>
      )}
    </>
  );
}
