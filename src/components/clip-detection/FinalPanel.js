"use client";

import { FINAL_STAGES } from "@/features/final-short/finalStages";
import styles from "./HookPanel.module.css";
import { useHookJob } from "./useHookJob";

/*
  The main button of a clip card: the final short (a vertical video that follows the speaker, with the hook on top).
  It looks and works like HookPanel (progress, try again, preview, switch hook, download) and uses its styles.
  The hooks are the same ones the hook overlay writes, so choosing one here is also the choice there.
*/
export default function FinalPanel({ jobId, clip }) {
  const { hook, makeHook, requestFailed } = useHookJob(jobId, clip.rank, "final");

  if (!hook) return null; // the server hasn't answered yet; the card is complete without this part

  const { status, hooks, chosen, ready } = hook;
  // `v` changes with the chosen hook, so the browser never shows its copy of the previous video.
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${chosen}`;

  if (status.state === "running") {
    const stage = FINAL_STAGES.find((candidate) => candidate.key === status.stage) ?? FINAL_STAGES[0];
    return (
      <div className={styles.panel}>
        <p className={styles.working} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          {stage.label}…
        </p>
      </div>
    );
  }

  if (status.state === "done" && ready) {
    return (
      <div className={styles.panel}>
        <video key={chosen} className={styles.verticalVideo} src={videoUrl} controls preload="metadata" />

        <fieldset className={styles.hooks}>
          <legend className={styles.legend}>Hook shown in the first 3 seconds</legend>
          {hooks.map((text, index) => (
            <button
              key={text}
              type="button"
              className={styles.hookOption}
              aria-pressed={index === chosen}
              onClick={() => index !== chosen && makeHook(index)}
            >
              {text}
            </button>
          ))}
        </fieldset>

        <a className={styles.button} href={`${videoUrl}&download=1`} download>
          Download final short
          <span className="visually-hidden"> {clip.position}</span>
        </a>
        {requestFailed && <RequestError />}
      </div>
    );
  }

  const failed = status.state === "failed";
  return (
    <div className={styles.panel}>
      {failed && (
        <p className={styles.error} role="alert">
          {FINAL_STAGES.find((candidate) => candidate.key === status.stage)?.label ?? "Making the short"} failed: {status.error}
        </p>
      )}
      <button className={styles.button} type="button" onClick={() => makeHook()}>
        {failed ? "Try again" : "Create final short"}
        <span className="visually-hidden"> for clip {clip.position}</span>
      </button>
      {!failed && <p className={styles.legend}>A vertical 9:16 video that follows the speaker, with the hook on top.</p>}
      {requestFailed && <RequestError />}
    </div>
  );
}

function RequestError() {
  return (
    <p className={styles.error} role="alert">
      The server could not be reached. Check that the app is running and try again.
    </p>
  );
}
