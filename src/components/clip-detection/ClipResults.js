"use client";

import ClipTile from "./ClipTile";
import styles from "./ClipResults.module.css";
import ShortsProgress from "./ShortsProgress";
import { sortByViralScore } from "./clipDisplay";

/*
  The grid of all the shorts of a video whose clips are found (best first). Each card has a download icon once its short is made, and
  choosing it opens its edit window (ClipTile and ClipDialog). While "Create shorts" is still working, one card shows its short being
  made and the ones after it wait as blank cards. `result` is clips.json (see pickTopClips.js); `shorts` is how far "Create shorts" is
  (see create-shorts/makeAllShorts.js). `openRank` is a short whose window opens at once (chosen on Home).
*/
export default function ClipResults({ jobId, result, shorts, openRank }) {
  const makingShorts = shorts?.state === "running";
  // The shorts are made in the order clips.json lists them, and `done` counts how many of them have had their turn.
  const hadTurn = new Set(result.clips.slice(0, shorts?.done ?? 0).map((clip) => clip.rank));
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
              <ClipTile
                jobId={jobId}
                clip={clip}
                makingShorts={makingShorts}
                isCurrent={shorts?.current === clip.rank}
                hadTurn={hadTurn.has(clip.rank)}
                startOpen={clip.rank === openRank}
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
