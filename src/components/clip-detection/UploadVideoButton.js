"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { UploadIcon } from "@/components/icons";
import {
  ALLOWED_VIDEO_EXTENSIONS,
  getVideoFileError,
} from "@/features/viral-clip-detection/uploadRules";
import styles from "./UploadVideoButton.module.css";

/*
  Upload button for AI Viral Clip Detection.
  Lets the user pick a video, checks it, and sends it to the server, which saves it in a new job folder.
  Then it starts finding the clips and opens the page that shows the progress and, later, the clips.

  The button's look comes from the parent (VideoInput) through `buttonClassName`,
  so it stays identical to the Analyze button.
*/
export default function UploadVideoButton({ buttonClassName }) {
  const router = useRouter();
  const fileInputRef = useRef(null);
  // status: "idle" | "uploading" | "error"  (after "uploading" succeeds, we leave this page)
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

    setUpload({ status: "uploading", message: `Uploading “${file.name}”…` });

    try {
      const response = await fetch("/api/clip-detection/jobs", {
        method: "POST",
        headers: { "X-File-Name": encodeURIComponent(file.name) },
        body: file, // the file itself, so the server can save it while it streams in
      });
      const result = await response.json();

      if (!response.ok) {
        setUpload({ status: "error", message: result.error });
        return;
      }

      setUpload({ status: "uploading", message: "Upload finished. Opening the progress page…" });

      // The video is saved: start finding the clips. If starting fails, the progress page
      // has a button to start again, so a failure here doesn't need to be shown.
      await fetch(`/api/clip-detection/jobs/${result.jobId}`, { method: "POST" }).catch(() => {});
      router.push(`/clip-detection/${result.jobId}`);
    } catch {
      setUpload({
        status: "error",
        message: "The upload failed. Check that the app is running and try again.",
      });
    }
  }

  const isUploading = upload.status === "uploading";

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
        disabled={isUploading}
      >
        <UploadIcon size={18} />
        {isUploading ? "Uploading…" : "Upload video"}
      </button>
      {/* role="status" makes screen readers announce each new message */}
      <p className={styles.message} data-status={upload.status} role="status">
        {upload.message}
      </p>
    </div>
  );
}
