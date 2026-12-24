"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { deletesInLabel } from "@/features/dashboard/summarize";
import LatestShorts from "./LatestShorts";
import { VideoCard } from "./RecentVideos";
import styles from "./DashboardHome.module.css";

// The newest video as the same card My clips uses, with its best shorts beside it. A click on the card opens all its shorts.
// `now` is the server's clock when the page was made.
export default function LatestProject({ video, shorts = [], now }) {
  const router = useRouter();
  const [deleted, setDeleted] = useState(false);
  const [time, setTime] = useState(now);
  // the time left is brought up to date while the page stays open, so it never shows more than there is
  useEffect(() => {
    const update = () => setTime(Date.now());
    const soon = setTimeout(update, 0);
    const everyMinute = setInterval(update, 60_000);
    return () => {
      clearTimeout(soon);
      clearInterval(everyMinute);
    };
  }, []);
  if (deleted) return null;
  const deletesIn = video.state === "expired" ? null : deletesInLabel(video.expiresAt, new Date(time));
  return (
    <section id="latest-project" className={styles.latest} aria-label="Latest project">
      <div className={styles.latestInner}>
        <div className={styles.latestHead}>
          <h2 className={styles.latestTitle}>Latest project</h2>
          <Link className={styles.viewAll} href="/videos">
            View all →
          </Link>
          {deletesIn && <span className={styles.expiry}>{deletesIn}</span>}
        </div>
        <div className={styles.latestRow}>
          <div className={styles.latestCard}>
            <VideoCard
              video={video}
              onDeleted={() => {
                setDeleted(true);
                router.refresh(); // the next newest video, if there is one, takes its place
              }}
            />
          </div>
          {shorts.length > 0 && <LatestShorts key={video.jobId} jobId={video.jobId} shorts={shorts} />}
        </div>
      </div>
    </section>
  );
}
