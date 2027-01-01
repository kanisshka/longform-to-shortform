"use client";

import { useEffect, useState } from "react";
import { LinkIcon } from "@/components/icons";
import LoadingBar from "@/components/LoadingBar";
import { addVideoFromLink } from "@/features/add-video/addVideo";
import { checkVideoLink } from "@/features/video-link/linkRules";
import { isPlanRefusal } from "@/features/plans/planRules";
import UpgradeButton from "@/components/app/UpgradeButton";
import styles from "./VideoInput.module.css";

const NOTE_ID = "link-input-note";
const HELP = "Paste a video link (YouTube, Twitch, Google Drive, Dropbox, Loom and more) and press Add video. Then you choose the look and create the shorts.";

/*
  The link field: paste a video link and press "Add video".
  The link is checked here first, then the server downloads the video into a new job folder (like an upload).
  It does NOT start anything: it tells the parent the video is ready (`onReady({ jobId, label })`), and the user starts the
  work with "Create shorts" after choosing the caption and hook styles (see CreateShorts).
*/
export default function LinkVideoForm({ onReady, disabled = false, onBusyChange }) {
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

    setState({ status: "downloading", message: "Looking up the video", percent: null });
    try {
      const { jobId, label } = await addVideoFromLink(
        checked.url,
        (percent) => setState({ status: "downloading", message: `Downloading the video, ${percent}%`, percent }),
        () => setState({ status: "downloading", message: "Checking your video", percent: null }),
      );
      setState({ status: "done", message: "" }); // the "Ready" box of the page says what is next
      onReady({ jobId, label }); // the video's own title, made short (not the long link)
    } catch (error) {
      setState({ status: "error", message: error.message });
    }
  }

  const isDownloading = state.status === "downloading";
  // Tells the page while a download is running, so the upload button can lock itself until it is finished.
  useEffect(() => {
    onBusyChange?.(isDownloading);
  }, [isDownloading, onBusyChange]);

  return (
    <>
      <form className={styles.linkForm} onSubmit={handleSubmit} noValidate>
        <LinkIcon className={styles.linkIcon} size={18} />
        <input
          className={styles.linkInput}
          type="url"
          name="videoUrl"
          placeholder="Paste your video link here"
          aria-label="Video link"
          aria-describedby={NOTE_ID}
          value={link}
          onChange={(event) => setLink(event.target.value)}
          disabled={isDownloading || disabled}
        />
        <button className={styles.analyzeButton} type="submit" disabled={isDownloading || disabled || link.trim() === ""}>
          Add video
        </button>
      </form>
      {/* role="status" makes screen readers announce each new message */}
      <p id={NOTE_ID} className={styles.linkNote} data-status={state.status} role="status">
        {state.message}
      </p>
      {state.status === "error" && isPlanRefusal(state.message) && <UpgradeButton reason={state.message} onTool />}
      {/* The bar is there from the first moment of the download: it slides while the video is looked up, then shows the real percentage */}
      {isDownloading && <LoadingBar percent={state.percent} label="Download progress" />}
    </>
  );
}
