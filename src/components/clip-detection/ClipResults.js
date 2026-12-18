"use client";

import { useRef, useState } from "react";
import ClipTile from "./ClipTile";
import styles from "./ClipResults.module.css";
import ClipTimeline from "./ClipTimeline";
import ShortsProgress from "./ShortsProgress";
import { sortByViralScore } from "./clipDisplay";

/*
  The screen for a finished video. The first thing seen is the grid of all the shorts (best score first); choosing one opens its detail
  window (ClipTile and ClipDialog). The long video and the timeline showing where the shorts come from are below, closed.
  `result` is clips.json (see pickTopClips.js); `shorts` is how far "Create shorts" is (see create-shorts/makeAllShorts.js).
*/
export default function ClipResults({ jobId, result, shorts }) {
  const makingShorts = shorts?.state === "running";
  const { durationSeconds } = result;
  const clips = sortByViralScore(result.clips); // best viral score first
  const videoRef = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);

  // Jumps the video to the start of the clip and plays it.
  function playClip(clip) {
    const video = videoRef.current;
    video.currentTime = clip.start;
    video.play().catch(() => {}); // play() is cancelled when another clip is clicked right away. That is fine.
    video.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return (
    <div className={styles.results}>
      <ShortsProgress shorts={shorts} clipCount={clips.length} />

      <section aria-labelledby="clips-heading">
        <h2 id="clips-heading" className={styles.heading}>
          {clips.length === 1 ? "Your short" : `Your ${clips.length} shorts`}
          <span className={styles.hint}>Choose one to see it in full</span>
        </h2>
        <ul className={styles.grid}>
          {clips.map((clip) => (
            <li key={clip.rank}>
              <ClipTile jobId={jobId} clip={clip} makingShorts={makingShorts} />
            </li>
          ))}
        </ul>
      </section>

      <details className={styles.original}>
        <summary className={styles.summary}>The full video and where the shorts come from</summary>
        <div className={styles.player}>
          <video
            ref={videoRef}
            className={styles.video}
            src={`/api/clip-detection/jobs/${jobId}/video`}
            controls
            preload="none"
            onError={() => setVideoFailed(true)}
          />
          {videoFailed && (
            <p className={styles.videoError} role="alert">
              This browser can&rsquo;t play this video file, but the times of the shorts are still correct.
            </p>
          )}
          <ClipTimeline clips={clips} durationSeconds={durationSeconds} onPlayClip={playClip} />
        </div>
      </details>
    </div>
  );
}
