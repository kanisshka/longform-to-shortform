"use client";

import ClipTile from "./ClipTile";
import styles from "./ClipResults.module.css";
import ShortsProgress from "./ShortsProgress";
import { sortByViralScore } from "./clipDisplay";

/*
  The screen for a finished video: the grid of all its shorts (best first). Under each one a download icon; choosing one opens its
  edit window (ClipTile and ClipDialog). `result` is clips.json (see pickTopClips.js); `shorts` is how far "Create shorts" is
  (see create-shorts/makeAllShorts.js).
*/
export default function ClipResults({ jobId, result, shorts }) {
  const makingShorts = shorts?.state === "running";
  const clips = sortByViralScore(result.clips); // best viral score first
  // Up to four in a row (the big tiles); more continue on the rows below, the page scrolls. The tile size always follows one row.
  const cols = Math.min(clips.length, 4); // four to a row, big enough to see clearly; the rest wrap below

  return (
    <div className={styles.results}>
      <ShortsProgress shorts={shorts} />

      <section aria-labelledby="clips-heading">
        <h2 id="clips-heading" className="visually-hidden">
          {clips.length === 1 ? "Your short" : `Your ${clips.length} shorts`}
        </h2>
        <ul className={styles.grid} style={{ "--cols": cols, "--rows": 1 }}>
          {clips.map((clip) => (
            <li key={clip.rank}>
              <ClipTile jobId={jobId} clip={clip} makingShorts={makingShorts} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
