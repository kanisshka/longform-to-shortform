"use client";

import { TextIcon } from "@/components/icons";
import { HOOK_STAGES } from "@/features/hook-overlay/hookStages";
import styles from "./HookPanel.module.css";
import { useHookJob } from "./useHookJob";

/*
  The hook part of one clip card:
  - not made yet: a button to make the clip with a hook on it
  - being made: which step it is on
  - failed: what went wrong, and a button to try again
  - done: a preview of the clip, the hooks the AI wrote (click one to switch), and a download link
*/
export default function HookPanel({ jobId, clip }) {
  const { hook, makeHook, requestFailed } = useHookJob(jobId, clip.rank);

  if (!hook) return null; // the server hasn't answered yet; the card is complete without this part

  const { status, hooks, chosen, ready } = hook;
  // `v` changes with the chosen hook. The file behind this address is replaced when another hook is chosen,
  // so without it the browser would show the copy it already has of the old video.
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/hook/video?v=${chosen}`;

  if (status.state === "running") {
    const stage = HOOK_STAGES.find((candidate) => candidate.key === status.stage) ?? HOOK_STAGES[0];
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
        {/* `key` makes the player load the new file when another hook is chosen */}
        <video key={chosen} className={styles.video} src={videoUrl} controls preload="metadata" />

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
          Download clip with hook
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
          {HOOK_STAGES.find((candidate) => candidate.key === status.stage)?.label ?? "Making the hook"} failed:{" "}
          {status.error}
        </p>
      )}
      <button className={styles.button} type="button" onClick={() => makeHook()}>
        <TextIcon size={16} />
        {failed ? "Try again" : "Add hook overlay"}
        <span className="visually-hidden"> to clip {clip.position}</span>
      </button>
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
