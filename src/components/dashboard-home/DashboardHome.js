import { getDashboard } from "@/features/dashboard/listVideos";
import AddVideoBar from "./AddVideoBar";
import HomeScroll from "./HomeScroll";
import LatestProject from "./LatestProject";
import ShortsFlow from "./ShortsFlow";
import styles from "./DashboardHome.module.css";

/*
  The Home page of the dashboard. A greeting at the top left, then the first screen: the box to add a video, in the middle, with a
  long video turning into shorts above it. The top of the latest project shows below, and scrolling brings it up.
  Beside the latest project are its best shorts. Every video made so far is on the My clips page.
*/
export default async function DashboardHome() {
  const { videos, latestShorts, now } = await getDashboard();
  const latest = videos[0];
  return (
    <div className={styles.page}>
      <header className={styles.greeting}>
        <p className={styles.greetingLabel}>Dashboard</p>
        <p className={styles.greetingText}>
          Hey there <span aria-hidden="true">👋</span>
        </p>
      </header>
      <div className={styles.hero}>
        <ShortsFlow />
        <AddVideoBar />
        <HomeScroll />
      </div>
      {latest && <LatestProject video={latest} shorts={latestShorts} now={now} />}
    </div>
  );
}
