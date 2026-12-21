"use client";

import { DownloadIcon } from "@/components/icons";
import { useClipDetectionJob } from "./useClipDetectionJob";
import styles from "./DownloadAll.module.css";

/* "Download all as ZIP" at the top right of a video's page: one click saves every finished short as a ZIP. Shown once the shorts are made. */
export default function DownloadAll({ jobId }) {
  const { job } = useClipDetectionJob(jobId);
  if (!job || job.status.state !== "done" || job.shorts?.state === "running" || !job.result?.clips?.length) return null;

  return (
    <a className={styles.button} href={`/api/clip-detection/jobs/${jobId}/download-all`} download>
      <DownloadIcon size={18} />
      Download all as ZIP
    </a>
  );
}
