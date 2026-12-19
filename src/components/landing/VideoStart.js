"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { savePendingVideo } from "@/features/add-video/pendingVideo";
import { checkVideoLink } from "@/features/video-link/linkRules";
import styles from "./Landing.module.css";

/*
  Where a visitor starts on the landing page: a link box and "Upload a file". Nothing is processed here. The link is checked, remembered,
  and the visitor goes to the login page; after signing in the dashboard starts the video and shows every step (see pendingVideo.js).
  `id` is the input's id, `fieldClassName` gives the box its look (dark in the hero, the same in the closing band at the bottom),
  `showUpload` turns the "Upload a file" row on or off.
*/
export default function VideoStart({ id, fieldClassName = "", showUpload = true }) {
  const router = useRouter();
  const [link, setLink] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const checked = checkVideoLink(link);
    if (checked.error) {
      setError(checked.error);
      return;
    }
    savePendingVideo({ kind: "link", url: checked.url });
    router.push("/login");
  }

  function handleUpload() {
    savePendingVideo({ kind: "file" });
    router.push("/login");
  }

  return (
    <>
      <form className={`${styles.field} ${fieldClassName}`} onSubmit={handleSubmit} noValidate>
        <label htmlFor={id} className={styles.visuallyHidden}>
          Video link
        </label>
        <input
          id={id}
          className={styles.fieldInput}
          type="url"
          placeholder="Paste a YouTube link"
          value={link}
          onChange={(event) => {
            setLink(event.target.value);
            setError("");
          }}
          aria-describedby={error ? `${id}-status` : undefined}
        />
        <button type="submit" className={styles.fieldButton}>
          Find my clips
        </button>
      </form>

      {showUpload && (
        <div className={styles.uploadRow}>
          <button type="button" className={styles.uploadLink} onClick={handleUpload}>
            Upload a file
          </button>
          <span>MP4, MOV, M4V, WebM or MKV, up to 4 GB</span>
        </div>
      )}

      {error && (
        <p id={`${id}-status`} className={styles.linkError} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
