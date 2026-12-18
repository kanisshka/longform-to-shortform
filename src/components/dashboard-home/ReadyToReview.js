"use client";

import Link from "next/link";
import { useState } from "react";
import { scoreSentence } from "@/features/dashboard/summarize";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import styles from "./Home.module.css";

const AI_ROWS = [
  { key: "hook", label: "Opening hook" },
  { key: "standalone", label: "Stands alone" },
  { key: "value", label: "Value to the viewer" },
  { key: "ending", label: "Ending" },
];

const pad = (number) => String(number).padStart(2, "0");
const range = (clip) => `${formatTime(clip.start)}–${formatTime(clip.end)}`;

/*
  "Ready to review": the best clips of the newest video as tall tiles (best score first), the one chosen explained on the right
  ("Why clip 01": the score and what it is made of), and a strip showing where in the video they come from.
  Approving, editing and dismissing clips is not built yet, so the panel offers what works: open the clip and download the short.
*/
export default function ReadyToReview({ featured }) {
  const [chosenRank, setChosenRank] = useState(null);

  if (!featured) {
    return (
      <section className={styles.section} aria-labelledby="ready-heading">
        <h2 id="ready-heading" className={styles.h2}>
          Ready to review
        </h2>
        <p className={styles.empty}>No clips yet. Add a video above and your best moments will appear here.</p>
      </section>
    );
  }

  const { clips, moments, jobId, durationSeconds } = featured;
  const chosen = clips.find((clip) => clip.rank === chosenRank) ?? clips[0];
  const chosenIndex = clips.indexOf(chosen);
  const finalUrl = `/api/clip-detection/jobs/${jobId}/clips/${chosen.rank}/final/video`;
  const pickedRanks = new Set(clips.map((clip) => clip.rank));

  return (
    <section className={styles.section} aria-labelledby="ready-heading">
      <div className={styles.sectionHead}>
        <h2 id="ready-heading" className={styles.h2}>
          Ready to review
        </h2>
        <p className={styles.sub}>
          Top {clips.length} of {moments.length} moments from <strong>{featured.title}</strong>
        </p>
        <Link className={styles.seeAll} href={`/clip-detection/${jobId}`}>
          See all {moments.length} moments
        </Link>
      </div>

      <div className={styles.review}>
        <div className={styles.reviewMain}>
          <ul className={styles.tiles}>
            {clips.map((clip, index) => (
              <li key={clip.rank}>
                <button type="button" className={styles.tile} aria-pressed={clip === chosen} onClick={() => setChosenRank(clip.rank)}>
                  <span className={styles.tilePicture}>
                    {clip.shortReady ? (
                      <video src={`/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />
                    ) : (
                      <span className={styles.tileWaiting}>Short not made yet</span>
                    )}
                    <span className={styles.tileLength}>{formatTime(clip.end - clip.start)}</span>
                  </span>
                  <span className={styles.tileTop}>
                    <span className={styles.tileNumber}>{pad(index + 1)}</span>
                    <span className={styles.tileRange}>{range(clip)}</span>
                    <span className={styles.tileScore}>{clip.viral.score}</span>
                  </span>
                  <span className={styles.tileTitle}>{clip.title}</span>
                  <span className={styles.tileNote}>{clip.viral.label}</span>
                </button>
              </li>
            ))}
          </ul>

          <div className={styles.strip} role="img" aria-label={`Where the clips are in the ${formatTime(durationSeconds)} video`}>
            {moments.map((moment) => (
              <span
                key={moment.rank}
                className={styles.stripMark}
                data-picked={pickedRanks.has(moment.rank)}
                style={{ left: `${(moment.start / durationSeconds) * 100}%` }}
              />
            ))}
          </div>
          <p className={styles.stripNote}>
            0:00 to {formatTime(durationSeconds)} · {clips.length} picks · {moments.length - clips.length} more candidates
          </p>
        </div>

        <aside className={styles.why} aria-label={`Why clip ${pad(chosenIndex + 1)}`}>
          <p className={styles.whyHead}>
            <span>Why clip {pad(chosenIndex + 1)}</span>
            <span>
              {formatTime(chosen.start)}–{formatTime(chosen.end)} · {formatTime(chosen.end - chosen.start)}
            </span>
          </p>
          <h3 className={styles.whyTitle}>{chosen.title}</h3>
          <p className={styles.bigScore}>
            <strong>{chosen.viral.score}</strong>
            <span>
              <small>Viral score</small>
              {scoreSentence(chosen.viral.label) || chosen.viral.label}
            </span>
          </p>

          <ul className={styles.rows}>
            {AI_ROWS.filter(({ key }) => chosen.viral.ai?.[key] !== undefined).map(({ key, label }) => (
              <Row key={key} label={label} value={chosen.viral.ai[key] * 10} shown={`${chosen.viral.ai[key]}/10`} />
            ))}
            {chosen.viral.signals.map((signal) => (
              <Row key={signal.key} label={signal.label} value={signal.score} shown={`${signal.score}`} note={signal.note ?? signal.detail} />
            ))}
          </ul>
          <p className={styles.fine}>The score measures how the clip is built. It is not a promise of views.</p>

          <Link className={styles.approve} href={`/clip-detection/${jobId}`}>
            Open clip
          </Link>
          <div className={styles.whyButtons}>
            {chosen.shortReady ? (
              <a className={styles.ghost} href={`${finalUrl}?download=1`} download>
                Download short
              </a>
            ) : (
              <span className={styles.ghost} aria-disabled="true">
                Short not ready
              </span>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}

function Row({ label, value, shown, note }) {
  return (
    <li className={styles.row}>
      <span className={styles.rowLabel}>{label}</span>
      <span className={styles.rowBar} aria-hidden="true">
        <span style={{ width: `${Math.min(Math.max(value, 0), 100)}%` }} />
      </span>
      <span className={styles.rowValue}>{shown}</span>
      {note && <span className={styles.rowNote}>{note}</span>}
    </li>
  );
}
