"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LinkIcon } from "@/components/icons";
import { checkVideoLink } from "@/features/video-link/linkRules";
import styles from "./VideoInput.module.css";

const NOTE_ID = "link-input-note";
const HELP = "Paste a YouTube link. The video is downloaded, then the clips are found.";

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

    setState({ status: "downloading", message: "Downloading the video… this can take a few minutes for a long video." });
    try {
      const response = await fetch("/api/clip-detection/jobs/from-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: checked.url }),
      });
      const result = await response.json();
      if (!response.ok) {
        setState({ status: "error", message: result.error });
        return;
      }

      setState({ status: "downloading", message: "Download finished. Opening the progress page…" });
      // Same as after an upload: start finding the clips. If starting fails, the progress page has a button for it.
      await fetch(`/api/clip-detection/jobs/${result.jobId}`, { method: "POST" }).catch(() => {});
      router.push(`/clip-detection/${result.jobId}`);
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
    </>
  );
}
