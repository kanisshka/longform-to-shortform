import RecentVideos from "@/components/dashboard-home/RecentVideos";
import styles from "@/components/dashboard-home/Home.module.css";
import { getDashboard } from "@/features/dashboard/listVideos";

export const metadata = { title: "My clips — longshort.xyz" };
export const dynamic = "force-dynamic"; // always read the videos as they are now

// The My clips tab: a card for every video added so far, newest first. A card opens that video's shorts.
export default async function VideosPage() {
  const { videos } = await getDashboard();
  return (
    <div className={`${styles.home} ${styles.homeWide}`}>
      <header className={styles.top}>
        <h1 className={styles.title}>My clips</h1>
      </header>
      <RecentVideos videos={videos} />
    </div>
  );
}
