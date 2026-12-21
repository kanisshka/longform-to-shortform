"use client";

import { useState } from "react";
import { DownloadIcon } from "@/components/icons";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import ClipDialog from "./ClipDialog";
import { useHookJob } from "./useHookJob";
import styles from "./ClipTile.module.css";

/*
  One short, as a small card in the grid: a picture of the finished vertical short (or a note while it is being made), its title and,
  at the bottom right of the picture, how long it is. On the picture, top right, a download icon (once the short is made). Choosing the picture opens the
  edit window (ClipDialog). The card keeps the short's progress (useHookJob) and hands it to the window, so both always show the same thing.
*/
export default function ClipTile({ jobId, clip, makingShorts = false }) {
  const { position, title, start, end } = clip;
  const [open, setOpen] = useState(false);
  const job = useHookJob(jobId, clip.rank, "final", { keepWatching: makingShorts });
  const { hook } = job;

  const state = hook?.status.state;
  const ready = state === "done" && hook.ready;
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${hook?.version}`;
  let note = "Opening";
  if (state === "running") note = "Making your short";
  else if (state === "idle") note = makingShorts ? "Waiting for its turn" : "Not made yet";
  else if (state === "failed") note = "Needs another try";

  return (
    <div className={styles.item}>
      <button type="button" className={styles.tile} onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className={styles.picture}>
          {ready && hook.cover ? (
            // the cover page: the first frame of the short, with the hook on it
            // eslint-disable-next-line @next/next/no-img-element
            <img className={styles.video} src={`/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/cover?v=${hook.version}`} alt="" />
          ) : ready ? (
            // old shorts have no cover. #t=0.5 makes the browser show a frame of the short, as its picture, without playing it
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

      {/* the download sits on the picture itself, top right, so it takes no room of its own */}
      {ready && (
        <a className={styles.download} href={`${videoUrl}&download=1`} download aria-label={`Download short ${position}`} title="Download">
          <DownloadIcon size={18} />
        </a>
      )}

      {open && <ClipDialog jobId={jobId} clip={clip} job={job} makingShorts={makingShorts} onClose={() => setOpen(false)} />}
    </div>
  );
}
