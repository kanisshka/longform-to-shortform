import AppHeader from "@/components/app-shell/AppHeader";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import FeatureGrid from "@/components/dashboard/FeatureGrid";
import CreateShorts from "@/components/create-shorts/CreateShorts";
import { findJob } from "@/features/viral-clip-detection/jobStorage";
import { friendlyVideoTitle } from "@/features/video-title/videoTitle";
import styles from "../page.module.css";

export const metadata = { title: "Create shorts" };

/*
  The tool. A video added on the landing page arrives here as ?job=<jobId>&label=<short title>: it is already on the server, so
  the page opens straight on "choose the look" (the first step is skipped) and shows nothing but the steps. Without a video (or if
  the job is not found) it starts at the first step, "Add your video".
*/
export default async function CreatePage({ searchParams }) {
  const { job, label } = await searchParams;
  const found = typeof job === "string" ? await findJob(job) : null;
  const initialVideo = found
    ? { jobId: job, label: typeof label === "string" && label.trim() ? label.slice(0, 80) : friendlyVideoTitle(found.originalFileName) }
    : null;

  return (
    <>
      <AppHeader />
      <main className={styles.page}>
        <div className={styles.hero}>
          {!initialVideo && <DashboardHeader />}
          <CreateShorts initialVideo={initialVideo} />
        </div>
        {!initialVideo && <FeatureGrid />}
      </main>
    </>
  );
}
