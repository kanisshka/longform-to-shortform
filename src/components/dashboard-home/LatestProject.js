"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { VideoCard } from "./RecentVideos";
import styles from "./DashboardHome.module.css";

// The newest video as the same card My clips uses. A click on it opens that video's shorts.
export default function LatestProject({ video }) {
  const router = useRouter();
  const [deleted, setDeleted] = useState(false);
  if (deleted) return null;
  return (
    <section id="latest-project" className={styles.latest} aria-label="Latest project">
      <div className={styles.latestInner}>
        <div className={styles.latestHead}>
          <h2 className={styles.latestTitle}>Latest project</h2>
          <Link className={styles.viewAll} href="/videos">
            View all →
          </Link>
        </div>
        <div className={styles.latestCard}>
          <VideoCard
            video={video}
            onDeleted={() => {
              setDeleted(true);
              router.refresh(); // the next newest video, if there is one, takes its place
            }}
          />
        </div>
      </div>
    </section>
  );
}
