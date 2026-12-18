"use client";

import { useState } from "react";
import UploadVideoButton from "@/components/clip-detection/UploadVideoButton";
import LinkVideoForm from "./LinkVideoForm";
import styles from "./VideoInput.module.css";

/*
  The two ways to bring in a video: paste a link or upload a file. They are separate buttons.
  Neither starts the work. Each one only gets the video onto the server and calls `onVideoReady({ jobId, label })`;
  the user then picks the caption and hook styles and presses "Create shorts" (see CreateShorts).
  `disabled` locks both while the shorts are being started.
  While one of them is working (a link is downloading or a file is uploading) the other one is locked too, so two videos can
  never be added at the same time. Each one says when it is busy with `onBusyChange`.
*/
export default function VideoInput({ onVideoReady, disabled = false }) {
  const [downloading, setDownloading] = useState(false);
  const [uploading, setUploading] = useState(false);

  return (
    <section className={styles.videoInput} aria-label="Add a video">
      <LinkVideoForm onReady={onVideoReady} disabled={disabled || uploading} onBusyChange={setDownloading} />

      <p className={styles.separator}>or</p>

      <UploadVideoButton buttonClassName={styles.uploadButton} onReady={onVideoReady} disabled={disabled || downloading} onBusyChange={setUploading} />
    </section>
  );
}
