import { getDashboard } from "@/features/dashboard/listVideos";
import AddVideoBar from "./AddVideoBar";
import HomeScroll from "./HomeScroll";
import LatestProject from "./LatestProject";
import ShortsFlow from "./ShortsFlow";
import styles from "./DashboardHome.module.css";

/*
  The Home page of the dashboard. The first screen is only the box to add a video, in the middle, with a long video
  turning into shorts above it. The top of the latest project shows below, and scrolling brings it up.
  Every video made so far is on the My clips page.
*/
export default async function DashboardHome() {
  const { videos } = await getDashboard();
  const latest = videos[0];
  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <ShortsFlow />
        <AddVideoBar />
        <HomeScroll />
      </div>
      {latest && <LatestProject video={latest} />}
    </div>
  );
}
