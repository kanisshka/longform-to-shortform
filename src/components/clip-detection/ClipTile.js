"use client";

import { useState } from "react";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import ClipDialog from "./ClipDialog";
import { getViralColor, SCORE_TEXT_COLOR } from "./clipDisplay";
import { useHookJob } from "./useHookJob";
import styles from "./ClipTile.module.css";

/*
  One short, as a small tile in the grid: a picture of the finished vertical short (or a note while it is being made), its score, its
  title and its length. Choosing the tile opens the detail window (ClipDialog) with everything about it.
  The tile keeps the short's progress (useHookJob) and hands it to the window, so both always show the same thing.
*/
export default function ClipTile({ jobId, clip, makingShorts = false }) {
  const { position, title, start, end, viral } = clip;
  const [open, setOpen] = useState(false);
  const job = useHookJob(jobId, clip.rank, "final", { keepWatching: makingShorts });
  const { hook } = job;

  const state = hook?.status.state;
  const ready = state === "done" && hook.ready;
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${hook?.chosen}-${hook?.captionStyle}-${hook?.hookStyle}`;
  let note = "Opening…";
  if (state === "running") note = "Making your short…";
  else if (state === "idle") note = makingShorts ? "Waiting for its turn…" : "Not made yet";
  else if (state === "failed") note = "Needs another try";

  return (
    <>
      <button type="button" className={styles.tile} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={styles.picture}>
          {ready ? (
            // #t=0.5 makes the browser show a frame of the short, as its picture, without playing it
            <video className={styles.video} src={`${videoUrl}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />
          ) : (
            <span className={styles.note} data-working={state === "running" || (state === "idle" && makingShorts)}>
              <span className={styles.spinner} aria-hidden="true" />
              {note}
            </span>
          )}
          <span className={styles.rank} aria-hidden="true">
            {position}
          </span>
          <span className={styles.score} style={{ backgroundColor: getViralColor(viral.score), color: SCORE_TEXT_COLOR }}>
            <span className="visually-hidden">Viral score </span>
            {viral.score}
            <span className={styles.scoreLabel}> {viral.label}</span>
          </span>
        </span>
        <span className={styles.title}>
          <span className="visually-hidden">Short {position}: </span>
          {title}
        </span>
        <span className={styles.time}>
          {formatTime(start)} &ndash; {formatTime(end)} &middot; {Math.round(end - start)} s
        </span>
      </button>

      {open && <ClipDialog jobId={jobId} clip={clip} job={job} makingShorts={makingShorts} onClose={() => setOpen(false)} />}
    </>
  );
}
