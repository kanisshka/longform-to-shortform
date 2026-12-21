"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import DeleteVideoButton from "./DeleteVideoButton";
import styles from "./VideoList.module.css";

// One card: the long video as a small picture (it plays while the mouse is over it), how many shorts it made and its status.
export function VideoCard({ video, onDeleted }) {
  const player = useRef(null);
  const [armed, setArmed] = useState(false); // the long video is only fetched once the pointer is on the card
  const start = Math.floor(video.previewStart ?? 0);
  const expired = video.state === "expired";
  const shortsLabel = expired
    ? "Deleted after 24 hours"
    : video.shortsTotal > 0
      ? video.state === "processing" && video.shortsDone < video.shortsTotal
        ? `${video.shortsDone} of ${video.shortsTotal} shorts`
        : `${video.shortsTotal} ${video.shortsTotal === 1 ? "short" : "shorts"}`
      : video.moments
        ? `${video.moments} ${video.moments === 1 ? "short" : "shorts"}`
        : "No shorts yet";

  function play() {
    if (expired) return; // the video is gone
    setArmed(true);
    const element = player.current;
    if (!element) return;
    element.currentTime = start;
    element.play().catch(() => {}); // a browser may refuse; the still picture stays
  }
  function stop() {
    const element = player.current;
    if (!element) return;
    element.pause();
    element.currentTime = start;
  }

  return (
    <div className={styles.item}>
      <Link className={styles.card} href={`/clip-detection/${video.jobId}`} onMouseEnter={play} onMouseLeave={stop} onFocus={play} onBlur={stop}>
        <span className={styles.picture} data-expired={expired || undefined}>
          {(
            <video
            ref={player}
            src={armed ? `/api/clip-detection/jobs/${video.jobId}/video#t=${start}` : undefined}
            poster={`/api/clip-detection/jobs/${video.jobId}/poster`}
            muted
            loop
            playsInline
            preload="none"
            autoPlay={armed}
            tabIndex={-1}
          />
          )}
          <span className={styles.status} data-state={video.state}>
            {video.state === "ready" ? "Ready" : video.statusText}
          </span>
          {video.durationSeconds ? <span className={styles.length}>{formatTime(video.durationSeconds)}</span> : null}
        </span>
        <span className={styles.info}>
          <span className={styles.videoTitle}>{video.title}</span>
          <span className={styles.videoMeta}>
            {expired ? shortsLabel : <strong>{shortsLabel}</strong>} · added {video.added}
          </span>
          {video.state === "failed" && <span className={styles.problem}>{video.error}</span>}
        </span>
      </Link>
      <span className={styles.bin}>
        <DeleteVideoButton jobId={video.jobId} title={video.title} compact onDeleted={onDeleted} />
      </span>
    </div>
  );
}

// The My clips tab: a card for each video, the newest first. A click on a card opens all the shorts made from it.
// The bin sits outside the card, so a click on the card can never delete anything.
export default function RecentVideos({ videos }) {
  const [removed, setRemoved] = useState([]); // deleted just now: gone from the list at once
  const shown = videos.filter((video) => !removed.includes(video.jobId));
  if (shown.length === 0) {
    return (
      <p className={styles.empty}>
        No clips yet. <Link href="/dashboard">Add a video on Home</Link>.
      </p>
    );
  }
  return (
    <section className={styles.grid} aria-label="My clips">
      {shown.map((video) => (
        <VideoCard key={video.jobId} video={video} onDeleted={(id) => setRemoved((list) => [...list, id])} />
      ))}
    </section>
  );
}
