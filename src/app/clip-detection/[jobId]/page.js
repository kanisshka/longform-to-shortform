import Link from "next/link";
import { notFound } from "next/navigation";
import ClipDetectionJob from "@/components/clip-detection/ClipDetectionJob";
import { ArrowLeftIcon } from "@/components/icons";
import { findJob } from "@/features/viral-clip-detection/jobStorage";
import styles from "./page.module.css";

export const metadata = {
  title: "Viral clips - Video AI Dashboard",
};

/*
  The page for one uploaded video: /clip-detection/<jobId>
  It shows the progress while the clips are being found, and the clips when they are ready.
  The page only checks that the video exists. ClipDetectionJob asks the server how far along it is.
*/
export default async function ClipDetectionJobPage({ params }) {
  const { jobId } = await params;
  const job = await findJob(jobId);
  if (!job) notFound();

  return (
    <main className={styles.page}>
      <Link className={styles.backLink} href="/">
        <ArrowLeftIcon size={16} />
        Back to dashboard
      </Link>

      <header className={styles.header}>
        <p className={styles.label}>AI Viral Clip Detection</p>
        <h1 className={styles.title}>{job.originalFileName}</h1>
      </header>

      <ClipDetectionJob jobId={jobId} />
    </main>
  );
}
