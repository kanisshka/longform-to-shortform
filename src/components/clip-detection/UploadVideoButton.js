"use client";

import { useEffect, useRef, useState } from "react";
import { UploadIcon } from "@/components/icons";
import { addVideoFile } from "@/features/add-video/addVideo";
import LoadingBar from "@/components/LoadingBar";
import {
  ALLOWED_VIDEO_EXTENSIONS,
  getVideoFileError,
} from "@/features/viral-clip-detection/uploadRules";
import { isPlanRefusal } from "@/features/plans/planRules";
import UpgradeButton from "@/components/app/UpgradeButton";
import styles from "./UploadVideoButton.module.css";

/*
  Upload button.
  Lets the user pick a video, checks it, and sends it to the server, which saves it in a new job folder.
  It does NOT start anything: it tells the parent the video is ready (`onReady({ jobId, label })`), and the user starts the
  work with "Create shorts" after choosing the caption and hook styles (see CreateShorts).

  The button's look comes from the parent (VideoInput) through `buttonClassName`,
  so it stays identical to the Analyze button.
*/
export default function UploadVideoButton({ buttonClassName, onReady, disabled = false, onBusyChange }) {
  const fileInputRef = useRef(null);
  // status: "idle" | "uploading" | "done" | "error"
  const [upload, setUpload] = useState({ status: "idle", message: "" });

  async function handleFileChosen(event) {
    const file = event.target.files[0];
    event.target.value = ""; // lets the same file be chosen again later
    if (!file) return;

    const fileError = getVideoFileError(file.name, file.size);
    if (fileError) {
      setUpload({ status: "error", message: fileError });
      return;
    }

    setUpload({ status: "uploading", message: "Uploading and checking your video" });

    try {
      const { jobId, label } = await addVideoFile(file);
      setUpload({ status: "done", message: "" }); // the "Ready" box of the page says what is next
      onReady({ jobId, label }); // a short readable title, not the raw file name
    } catch (error) {
      setUpload({ status: "error", message: error.message });
    }
  }

  const isUploading = upload.status === "uploading";
  // Tells the page while an upload is running, so the link field can lock itself until it is finished.
  useEffect(() => {
    onBusyChange?.(isUploading);
  }, [isUploading, onBusyChange]);

  return (
    <div className={styles.upload}>
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_VIDEO_EXTENSIONS.join(",")}
        onChange={handleFileChosen}
        hidden
      />
      <button
        className={buttonClassName}
        type="button"
        onClick={() => fileInputRef.current.click()}
        disabled={isUploading || disabled}
      >
        <UploadIcon size={18} />
        Upload video
      </button>
      {/* role="status" makes screen readers announce each new message */}
      <p className={styles.message} data-status={upload.status} role="status">
        {upload.message}
      </p>
      {upload.status === "error" && isPlanRefusal(upload.message) && <UpgradeButton reason={upload.message} onTool />}
      {isUploading && <LoadingBar label="Upload progress" />}
    </div>
  );
}
