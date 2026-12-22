import { DownloadIcon } from "@/components/icons";
import styles from "./DownloadAll.module.css";

/*
  "Download all as ZIP" at the top right of a video's page: one click saves every finished short as a ZIP. Shown once the shorts are made.
  `job` is what the page knows about the video (see useClipDetectionJob), so the button appears the moment the last short is made,
  also after "Try again".
*/
export default function DownloadAll({ jobId, job }) {
  if (!job || job.status.state !== "done" || job.shorts?.state === "running" || !job.result?.clips?.length) return null;

  return (
    <a className={styles.button} href={`/api/clip-detection/jobs/${jobId}/download-all`} download>
      <DownloadIcon size={18} />
      Download all as ZIP
    </a>
  );
}
