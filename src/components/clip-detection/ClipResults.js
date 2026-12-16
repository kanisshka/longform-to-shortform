"use client";

import { useRef, useState } from "react";
import ClipCard from "./ClipCard";
import styles from "./ClipResults.module.css";
import ClipTimeline from "./ClipTimeline";
import ShortsProgress from "./ShortsProgress";
import { sortByViralScore } from "./clipDisplay";

/*
  The screen for a finished video: the video itself, a timeline showing where the best clips
  are, and a card for each clip. Clicking a clip, on the timeline or in the list, plays the video from there.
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
    video.scrollIntoView({ behavior: "smooth", block: "nearest" }); // for clips clicked far below the video
  }

  return (
    <div className={styles.results}>
      <ShortsProgress shorts={shorts} clipCount={clips.length} />
      <section className={styles.player} aria-label="Video and timeline">
        <video
          ref={videoRef}
          className={styles.video}
          src={`/api/clip-detection/jobs/${jobId}/video`}
          controls
          preload="metadata"
          onError={() => setVideoFailed(true)}
        />
        {videoFailed && (
          <p className={styles.videoError} role="alert">
            This browser can&rsquo;t play this video file, but the clip times below are still correct.
          </p>
        )}
        <ClipTimeline clips={clips} durationSeconds={durationSeconds} onPlayClip={playClip} />
      </section>

      <section aria-labelledby="clips-heading">
        <h2 id="clips-heading" className={styles.heading}>
          {clips.length === 1 ? "Top clip" : `Top ${clips.length} clips`}
        </h2>
        <ol className={styles.list}>
          {clips.map((clip) => (
            <li key={clip.rank}>
              <ClipCard jobId={jobId} clip={clip} onPlay={playClip} makingShorts={makingShorts} />
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
