import styles from "./RunProgress.module.css";

/*
  The screen for a video that is not being worked on and has no clips: not started ("idle") or failed. While it is being worked on
  the page shows MakingProgress (a smooth percentage) instead.
  A button starts the work, or tries again after a failure. `startFailed` means the button was pressed but the server could not be reached.
*/
export default function RunProgress({ status, onStart, startFailed }) {
  const { state, error } = status;
  const failed = state === "failed";

  return (
    <section className={styles.card} aria-labelledby="progress-heading">
      <h2 id="progress-heading" className={styles.heading}>
        {failed ? "We couldn't finish this" : "Ready to find the best moments"}
      </h2>

      {failed && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {startFailed && (
        <p className={styles.error} role="alert">
          We couldn&apos;t connect. Please check your internet connection and try again.
        </p>
      )}

      <button className={styles.startButton} type="button" onClick={onStart}>
        {failed ? "Try again" : "Start"}
      </button>
    </section>
  );
}
