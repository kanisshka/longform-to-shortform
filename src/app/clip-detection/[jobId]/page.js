import Link from "next/link";
import { notFound } from "next/navigation";
import AppHeader from "@/components/app-shell/AppHeader";
import ClipDetectionJob from "@/components/clip-detection/ClipDetectionJob";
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
    <>
    <AppHeader />
    <main className={styles.page}>
      <Link className={styles.backLink} href="/create">
        <ArrowLeftIcon size={16} />
        Back to create
      </Link>

      <header className={styles.header}>
        <p className={styles.label}>Your shorts</p>
        <h1 className={styles.title}>{friendlyVideoTitle(job.originalFileName)}</h1>
      </header>

      <ClipDetectionJob jobId={jobId} />
    </main>
    </>
  );
}
