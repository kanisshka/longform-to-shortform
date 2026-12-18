"use client";

import { useEffect, useState } from "react";
import AddVideoBar from "./AddVideoBar";
import ProcessingCard from "./ProcessingCard";
import ReadyToReview from "./ReadyToReview";
import RecentVideos from "./RecentVideos";
import WeekCard from "./WeekCard";
import styles from "./Home.module.css";

const REFRESH_MS = 4000;

/*
  The Home page of the dashboard. `initial` is what the server read when the page was opened (see features/dashboard/listVideos.js);
  while a video is being worked on the page asks for it again every few seconds, so progress moves and new clips appear by themselves.
*/
export default function DashboardHome({ initial }) {
  const [data, setData] = useState(initial);
  const working = data.processingCount > 0;

  useEffect(() => {
    if (!working) return;
    let stopped = false;
    const timer = setInterval(async () => {
      try {
        const response = await fetch("/api/dashboard", { cache: "no-store" });
        if (response.ok && !stopped) setData(await response.json());
      } catch {
        // The server did not answer. The next try comes soon.
      }
    }, REFRESH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [working]);

  return (
    <div className={styles.home}>
      <header className={styles.top}>
        <div>
          <h1 className={styles.title}>Home</h1>
          <p className={styles.meta}>{data.headerLine}</p>
        </div>
        <div className={styles.search} aria-disabled="true" title="Searching everything you have said is coming soon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="6.5" />
            <path d="M16 16l4 4" />
          </svg>
          <span>Search everything you have said</span>
          <span className={styles.soonTag}>Soon</span>
        </div>
      </header>

      <AddVideoBar />
      <ReadyToReview featured={data.featured} />

      <div className={styles.twoCol}>
        <ProcessingCard video={data.processing[0] ?? null} />
        <WeekCard />
      </div>

      <RecentVideos videos={data.videos} />
    </div>
  );
}
