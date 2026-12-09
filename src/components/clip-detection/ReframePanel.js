"use client";

import { FocusIcon } from "@/components/icons";
import { REFRAME_STAGES } from "@/features/reframe/reframeStages";
import styles from "./ReframePanel.module.css";
import { useReframeJob } from "./useReframeJob";

/*
  The reframe part of one clip card (the clip as a tall 9:16 video that follows the speaker):
  not made yet: a button / being made: which step / failed: why, and a button to try again /
  done: a preview, a note about how the speaker was followed, and a download link.
*/
export default function ReframePanel({ jobId, clip }) {
  const { reframe, makeReframe, requestFailed } = useReframeJob(jobId, clip.rank);

  if (!reframe) return null; // the server hasn't answered yet; the card is complete without this part

  const { status, ready, mode, facesFoundShare } = reframe;
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/reframe/video`;

  if (status.state === "running") {
    const stage = REFRAME_STAGES.find((candidate) => candidate.key === status.stage) ?? REFRAME_STAGES[0];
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
        <video className={styles.video} src={videoUrl} controls preload="metadata" />
        <p className={styles.note}>
          {mode === "tracked"
            ? `Follows the speaker. A face was found in ${Math.round(facesFoundShare * 100)}% of the clip.`
            : "No face was found, so the middle of the picture is shown."}
        </p>
        <a className={styles.button} href={`${videoUrl}?download=1`} download>
          Download vertical video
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
          {REFRAME_STAGES.find((candidate) => candidate.key === status.stage)?.label ?? "Making the vertical video"} failed:{" "}
          {status.error}
        </p>
      )}
      <button className={styles.button} type="button" onClick={makeReframe}>
        <FocusIcon size={16} />
        {failed ? "Try again" : "Reframe to vertical"}
        <span className="visually-hidden"> clip {clip.position}</span>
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
