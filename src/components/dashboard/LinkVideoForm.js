"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LinkIcon } from "@/components/icons";
import { checkVideoLink } from "@/features/video-link/linkRules";
import styles from "./VideoInput.module.css";

const NOTE_ID = "link-input-note";
const HELP = "Paste a YouTube link. The video is downloaded, then the clips are found.";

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
  The link field: paste a YouTube link and press Analyze.
  The link is checked here first, then the server downloads the video into a new job folder (like an upload),
  and then it starts finding the clips and opens the page that shows the progress, the same as for an upload.
*/
export default function LinkVideoForm() {
  const router = useRouter();
  const [link, setLink] = useState("");
  // status: "idle" | "downloading" | "error"  (after a successful download we leave this page)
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

      setState({ status: "downloading", message: "Download finished. Opening the progress page…", percent: 100 });
      // Same as after an upload: start finding the clips. If starting fails, the progress page has a button for it.
      await fetch(`/api/clip-detection/jobs/${jobId}`, { method: "POST" }).catch(() => {});
      router.push(`/clip-detection/${jobId}`);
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
          disabled={isDownloading}
        />
        <button className={styles.analyzeButton} type="submit" disabled={isDownloading || link.trim() === ""}>
          {isDownloading ? "Downloading…" : "Analyze"}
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
