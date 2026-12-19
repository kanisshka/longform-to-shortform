"use client";

import { useState } from "react";
import { DownloadIcon } from "@/components/icons";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import ClipDialog from "./ClipDialog";
import { useHookJob } from "./useHookJob";
import styles from "./ClipTile.module.css";

/*
  One short, as a small card in the grid: a picture of the finished vertical short (or a note while it is being made), its title and,
  at the bottom right of the picture, how long it is. Under it a download icon (once the short is made). Choosing the picture opens the
  edit window (ClipDialog). The card keeps the short's progress (useHookJob) and hands it to the window, so both always show the same thing.
*/
export default function ClipTile({ jobId, clip, makingShorts = false }) {
  const { position, title, start, end } = clip;
  const [open, setOpen] = useState(false);
  const job = useHookJob(jobId, clip.rank, "final", { keepWatching: makingShorts });
  const { hook } = job;

  const state = hook?.status.state;
  const ready = state === "done" && hook.ready;
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${hook?.chosen}-${hook?.captionStyle}-${hook?.hookStyle}`;
  let note = "Opening";
  if (state === "running") note = "Making your short";
  else if (state === "idle") note = makingShorts ? "Waiting for its turn" : "Not made yet";
  else if (state === "failed") note = "Needs another try";

  return (
    <div className={styles.item}>
      <button type="button" className={styles.tile} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={styles.picture}>
          {ready ? (
            // #t=0.5 makes the browser show a frame of the short, as its picture, without playing it
            <video className={styles.video} src={`${videoUrl}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />
          ) : (
            <span className={styles.note}>{note}</span>
          )}
          <span className={styles.rank} aria-hidden="true">
            {position}
          </span>
          <span className={styles.length}>
            <span className="visually-hidden">Length </span>
            {formatTime(end - start)}
          </span>
        </span>
        <span className={styles.title}>
          <span className="visually-hidden">Short {position}: </span>
          {title}
        </span>
      </button>

      <div className={styles.actions}>
        {ready && (
          <a className={styles.download} href={`${videoUrl}&download=1`} download aria-label={`Download short ${position}`} title="Download">
            <DownloadIcon size={18} />
          </a>
        )}
      </div>

      {open && <ClipDialog jobId={jobId} clip={clip} job={job} makingShorts={makingShorts} onClose={() => setOpen(false)} />}
    </div>
  );
}
