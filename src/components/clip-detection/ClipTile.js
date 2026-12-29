"use client";

import { useEffect, useState } from "react";
import { DownloadIcon, HeartIcon, PencilIcon } from "@/components/icons";
import { FINAL_STAGES } from "@/features/final-short/finalStages";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import ClipDialog from "./ClipDialog";
import HoverVideo, { useHoverPreview } from "./HoverVideo";
import ScoreBadge from "./ScoreBadge";
import { useHookJob } from "./useHookJob";
import styles from "./ClipTile.module.css";

/*
  One short, as a small card in the grid: a picture of the finished vertical short (or a note while it is being made) and its title.
  On the picture: top left the recommendation (Best, Better or Good), bottom right how long it is, and above that three icons:
  a heart (keep under Favorites), a pencil (opens the edit window, ClipDialog) and download. Only the pencil opens the window.
  Pointing at a made short plays it without sound (HoverVideo); clicking the picture plays it with sound, and clicking again pauses.
  The card keeps the short's progress (useHookJob) and hands it to the window, so both always show the same thing.

  While "Create shorts" is working through the video, a card that has no picture yet is one of two kinds:
  - being made: a light sweeps across it, with the step it is on, and a percentage bottom right
  - waiting for its turn: a blank card, with grey lines where the title goes
  Neither has icons yet. A made short can be used while the others are still being made.

  isCurrent  the batch is making this short now
  hadTurn    the batch is past this short (made, or it failed)
  sounding   this short was clicked to play; onSound(false) takes that back (ClipGrid lets one short at a time)
*/
export default function ClipTile({ jobId, clip, makingShorts = false, isCurrent = false, hadTurn = false, startOpen = false, sounding = false, onSound }) {
  const { position, title, start, end } = clip;
  const [open, setOpen] = useState(startOpen); // true when this short was chosen on Home
  const [paused, setPaused] = useState(false);
  const [picked, setPicked] = useState(null); // what the heart was last set to on this page
  const preview = useHoverPreview();
  const job = useHookJob(jobId, clip.rank, "final", { keepWatching: isCurrent || hadTurn });
  const { hook } = job;

  const state = hook?.status.state;
  const ready = state === "done" && hook.ready;
  const notStarted = state === undefined || state === "idle"; // undefined: the server has not answered yet
  const making = state === "running" || (isCurrent && notStarted);
  const waiting = makingShorts && !isCurrent && !hadTurn && notStarted;
  // Nothing to edit yet: the batch is on this one, or has not reached it. (A short you are remaking yourself can still be opened.)
  const locked = waiting || (isCurrent && making);
  const favorite = picked ?? hook?.favorite ?? false;

  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${hook?.version}`;
  let note = "Opening";
  if (state === "idle" && !hadTurn) note = "Not made yet";
  else if (state === "failed") note = "Needs another try";

  function openWindow() {
    preview.stop();
    onSound?.(false); // the window has its own player
    setOpen(true);
  }
  function playOrPause() {
    if (sounding) return setPaused((before) => !before);
    setPaused(false);
    onSound?.(true);
  }
  async function toggleFavorite() {
    const next = !favorite;
    setPicked(next);
    const address = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/favorite`;
    const response = await fetch(address, { method: next ? "PUT" : "DELETE" }).catch(() => null);
    if (!response?.ok) setPicked(!next); // it was not saved: the heart goes back
  }
  function closeWindow() {
    setOpen(false);
    // opened from Home (?short=3): drop that from the address, so that a reload does not open the window again
    if (startOpen) window.history.replaceState(null, "", window.location.pathname);
  }

  let picture;
  if (ready && hook.cover) {
    // the cover page: the first frame of the short, with the hook on it
    // eslint-disable-next-line @next/next/no-img-element
    picture = <img className={styles.video} src={`/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/cover?w=480&v=${hook.version}`} alt="" decoding="async" />;
  } else if (ready) {
    // old shorts have no cover. #t=0.5 makes the browser show a frame of the short, as its picture, without playing it
    picture = <video className={styles.video} src={`${videoUrl}#t=0.5`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" />;
  } else if (making) {
    picture = (
      <>
        <span className={styles.note}>
          Creating this short
          <span className={styles.step}>{FINAL_STAGES.find(({ key }) => key === hook?.status.stage)?.label}</span>
        </span>
        <span className={styles.shimmer} aria-hidden="true" />
      </>
    );
  } else if (waiting) {
    picture = <span className={styles.blank}>Waiting for its turn</span>;
  } else {
    picture = <span className={styles.note}>{note}</span>;
  }

  return (
    <>
      <div className={styles.item} data-making={making || undefined} data-locked={locked || undefined} {...preview.handlers}>
        <div className={styles.card}>
          <div className={styles.picture}>
            {picture}
            {ready && (preview.playing || sounding) && <HoverVideo src={videoUrl} sound={sounding} paused={paused} />}
            {ready && (
              <button type="button" className={styles.watch} onClick={playOrPause} aria-label={`${sounding && !paused ? "Pause" : "Play"} short ${position}`} />
            )}
            {/* top left: how good this short is, and so whether to share it */}
            {!waiting && <ScoreBadge score={clip.viral.score} className={styles.tier} />}
            {making && <ShortPercent stage={hook?.status.stage} />}
            {!making && !waiting && (
              <span className={styles.length}>
                <span className="visually-hidden">Length </span>
                {formatTime(end - start)}
              </span>
            )}
            {/* on the picture itself, above the length, so they take no room of their own */}
            {!locked && (
              <div className={styles.actions}>
                {ready && (
                  <button
                    type="button"
                    className={styles.action}
                    onClick={toggleFavorite}
                    aria-pressed={favorite}
                    aria-label={`Favorite short ${position}`}
                    title={favorite ? "Remove from favorites" : "Add to favorites"}
                  >
                    <HeartIcon size={16} />
                  </button>
                )}
                <button type="button" className={styles.action} onClick={openWindow} aria-haspopup="dialog" aria-label={`Edit short ${position}`} title="Edit">
                  <PencilIcon size={16} />
                </button>
                {ready && (
                  <a className={styles.action} href={`${videoUrl}&download=1`} download aria-label={`Download short ${position}`} title="Download">
                    <DownloadIcon size={16} />
                  </a>
                )}
              </div>
            )}
          </div>
          <p className={styles.title}>
            <span className="visually-hidden">Short {position}: </span>
            {waiting ? (
              // the card is blank: two grey lines where the title goes (screen readers still hear the title)
              <>
                <span className="visually-hidden">{title}</span>
                <span className={styles.line} aria-hidden="true" />
                <span className={styles.line} aria-hidden="true" />
              </>
            ) : (
              title
            )}
          </p>
        </div>
      </div>

      {/* outside the card, so that the mouse or keyboard inside the window never counts as pointing at the card */}
      {open && <ClipDialog jobId={jobId} clip={clip} job={job} makingShorts={makingShorts} onClose={closeWindow} />}
    </>
  );
}

const STEP_MS = 500; // how often the percentage moves

/*
  How far the short being made is, in per cent, bottom right of its card. The server says which stage it is in, not how far inside
  that stage, so the number creeps towards the end of the stage (see the shares in finalStages.js) without ever reaching it.
  It never goes back.
*/
function ShortPercent({ stage }) {
  const index = Math.max(FINAL_STAGES.findIndex(({ key }) => key === stage), 0);
  const from = FINAL_STAGES.slice(0, index).reduce((sum, { share }) => sum + share, 0);
  const { share, seconds } = FINAL_STAGES[index];
  const [crept, setCrept] = useState(from);

  useEffect(() => {
    const timer = setInterval(() => {
      setCrept((before) => {
        const at = Math.max(before, from);
        return at + ((from + share - at) * STEP_MS) / (seconds * 1000);
      });
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [from, share, seconds]);

  return (
    <span className={styles.length}>
      {Math.floor(Math.max(crept, from))}%<span className="visually-hidden"> done</span>
    </span>
  );
}
