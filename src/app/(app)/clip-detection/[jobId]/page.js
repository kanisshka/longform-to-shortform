import { notFound } from "next/navigation";
import ClipDetectionJob from "@/components/clip-detection/ClipDetectionJob";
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
  The page only checks that the video exists. ClipDetectionJob asks the server how far along it is, and puts "Download all as ZIP"
  next to the title once the shorts are made.
*/
export default async function ClipDetectionJobPage({ params, searchParams }) {
  const { jobId } = await params;
  const { short } = await searchParams; // set when a short is chosen on Home: its window opens at once
  const job = await findJob(jobId);
  if (!job) notFound();

  return (
    <div className={styles.page}>
      <ClipDetectionJob jobId={jobId} openRank={Number(short) || null} heading={<h1 className={styles.title}>{friendlyVideoTitle(job.originalFileName, Infinity)}</h1>} />
    </div>
  );
}
