"use client";

import { useState } from "react";
import { LinkIcon } from "@/components/icons";
import { checkVideoLink } from "@/features/video-link/linkRules";
import styles from "./VideoInput.module.css";

const NOTE_ID = "link-input-note";
const HELP = "Paste a YouTube link and press Add video. The video is downloaded; then you choose the look and create the shorts.";

// Reads a streamed answer and calls `onMessage` with each line, turned from JSON text into an object.
async function readLines(body, onMessage) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let unfinished = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (unfinished + decoder.decode(value, { stream: true })).split("\n");
    unfinished = lines.pop(); // the last piece may be half a line
    for (const line of lines) {
      if (line.trim() !== "") onMessage(JSON.parse(line));
    }
  }
  if (unfinished.trim() !== "") onMessage(JSON.parse(unfinished));
}

/*
  The link field: paste a YouTube link and press "Add video".
  The link is checked here first, then the server downloads the video into a new job folder (like an upload).
  It does NOT start anything: it tells the parent the video is ready (`onReady({ jobId, label })`), and the user starts the
  work with "Create shorts" after choosing the caption and hook styles (see CreateShorts).
*/
export default function LinkVideoForm({ onReady, disabled = false }) {
  const [link, setLink] = useState("");
  // status: "idle" | "downloading" | "done" | "error"
  const [state, setState] = useState({ status: "idle", message: HELP });

  async function handleSubmit(event) {
    event.preventDefault();

    const checked = checkVideoLink(link);
    if (checked.error) {
      setState({ status: "error", message: checked.error });
      return;
    }

    setState({ status: "downloading", message: "Looking up the video…", percent: null });
    try {
      const response = await fetch("/api/clip-detection/jobs/from-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: checked.url }),
      });
      if (!response.ok || !response.body) {
        const result = await response.json().catch(() => ({}));
        setState({ status: "error", message: result.error ?? "The download failed. Please try again." });
        return;
      }

      // The server sends one JSON message per line: {progress}, then {jobId} or {error} as the last one.
      let jobId = null;
      let failure = null;
      await readLines(response.body, (message) => {
        if (typeof message.progress === "number") {
          setState({ status: "downloading", message: `Downloading the video… ${message.progress}%`, percent: message.progress });
        }
        if (message.jobId) jobId = message.jobId;
        if (message.error) failure = message.error;
      });
      if (failure || !jobId) {
        setState({ status: "error", message: failure ?? "The download failed. Please try again." });
        return;
      }

      setState({ status: "done", message: "" }); // the "Ready" box of the page says what is next
      onReady({ jobId, label: checked.url });
    } catch {
      setState({ status: "error", message: "The download failed. Check that the app is running and try again." });
    }
  }

  const isDownloading = state.status === "downloading";

  return (
    <>
      <form className={styles.linkForm} onSubmit={handleSubmit} noValidate>
        <LinkIcon className={styles.linkIcon} size={18} />
        <input
          className={styles.linkInput}
          type="url"
          name="videoUrl"
          placeholder="Paste your YouTube link here..."
          aria-label="Video link"
          aria-describedby={NOTE_ID}
          value={link}
          onChange={(event) => setLink(event.target.value)}
          disabled={isDownloading || disabled}
        />
        <button className={styles.analyzeButton} type="submit" disabled={isDownloading || disabled || link.trim() === ""}>
          {isDownloading ? "Downloading…" : "Add video"}
        </button>
      </form>
      {/* role="status" makes screen readers announce each new message */}
      <p id={NOTE_ID} className={styles.linkNote} data-status={state.status} role="status">
        {state.message}
      </p>
      {/* The bar only appears once the real percentage is known; with no value it would show as an endless animation */}
      {isDownloading && state.percent != null && (
        <progress className={styles.linkBar} max={100} value={state.percent} aria-label="Download progress" />
      )}
    </>
  );
}
