"use client";

import Link from "next/link";
import HoverVideo, { useHoverPreview } from "@/components/clip-detection/HoverVideo";
import ScoreBadge from "@/components/clip-detection/ScoreBadge";
import { getRecommendation } from "@/features/viral-score/combine";
import styles from "./LatestShorts.module.css";

// The latest video's best shorts, small, best first. Pointing at one plays it; choosing one opens it in its project.
export default function LatestShorts({ jobId, shorts }) {
  return (
    <ul className={styles.row} aria-label="Best shorts">
      {shorts.map((short) => (
        <li key={short.rank}>
          <Short jobId={jobId} short={short} />
        </li>
      ))}
    </ul>
  );
}

function Short({ jobId, short }) {
  const preview = useHoverPreview();
  const final = `/api/clip-detection/jobs/${jobId}/clips/${short.rank}/final`;
  return (
    <Link
      className={styles.short}
      href={`/clip-detection/${jobId}?short=${short.rank}`}
      prefetch={false} // otherwise the page is fetched ahead once for every short, which only slows Home down
      title={short.title}
      aria-label={`${getRecommendation(short.score).name} short: ${short.title}`}
      {...preview.handlers}
    >
      {/* a small copy of the cover, fetched only when it is about to be seen */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`${final}/cover?w=240&v=${short.version}`} alt="" width="240" height="426" loading="lazy" decoding="async" />
      {preview.playing && <HoverVideo src={`${final}/video?v=${short.version}`} />}
      <ScoreBadge score={short.score} className={styles.badge} />
    </Link>
  );
}
