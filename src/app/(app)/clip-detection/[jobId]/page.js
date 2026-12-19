import Link from "next/link";
import { notFound } from "next/navigation";
import ClipDetectionJob from "@/components/clip-detection/ClipDetectionJob";
import DownloadAll from "@/components/clip-detection/DownloadAll";
import { ArrowLeftIcon } from "@/components/icons";
import { friendlyVideoTitle } from "@/features/video-title/videoTitle";
import { findJob } from "@/features/viral-clip-detection/jobStorage";
import styles from "./page.module.css";

export const metadata = {
  title: "Your shorts",
};

/*
  The page for one uploaded video: /clip-detection/<jobId>
  Its title is a short, readable version of the video's own title or file name (see video-title/videoTitle.js): the real one can be
  very long and full of tags, so it is kept out of the page.
  It shows the progress while the clips are being found, and the clips when they are ready.
  The page only checks that the video exists. ClipDetectionJob asks the server how far along it is.
*/
export default async function ClipDetectionJobPage({ params }) {
  const { jobId } = await params;
  const job = await findJob(jobId);
  if (!job) notFound();

  return (
    <div className={styles.page}>
      <Link className={styles.backLink} href="/videos">
        <ArrowLeftIcon size={16} />
        Back to my clips
      </Link>

      <header className={styles.header}>
        <h1 className={styles.title}>{friendlyVideoTitle(job.originalFileName)}</h1>
        <DownloadAll jobId={jobId} />
      </header>

      <ClipDetectionJob jobId={jobId} />
    </div>
  );
}
