import styles from "./ShortsProgress.module.css";

/*
  The banner at the top of the results of a video started with "Create shorts": how many shorts are made so far, and when it is
  finished how many there are. It shows nothing for a video that was not started that way.
  `shorts` is { state, done, total, failed } (see describeShortsBatch in create-shorts/makeAllShorts.js).
*/
export default function ShortsProgress({ shorts, clipCount }) {
  if (!shorts || shorts.state === "idle") return null;

  if (shorts.state === "running") {
    const total = shorts.total || clipCount;
    return (
      <section className={styles.banner} aria-label="Shorts progress">
        <p className={styles.text} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          {shorts.total === 0 ? "Getting ready to make your shorts…" : `Making your shorts… ${Math.min(shorts.done + 1, total)} of ${total}`}
        </p>
        {shorts.total > 0 && <progress className={styles.bar} max={total} value={shorts.done} aria-label="Shorts made" />}
      </section>
    );
  }

  if (shorts.state === "failed") {
    return (
      <section className={styles.banner} data-tone="error" aria-label="Shorts progress">
        <p className={styles.text} role="alert">
          Your shorts could not all be made{shorts.error ? `: ${shorts.error}` : ""}. Use the buttons on the clips below to make the missing ones.
        </p>
      </section>
    );
  }

  const made = shorts.total - shorts.failed;
  return (
    <section className={styles.banner} data-tone="done" aria-label="Shorts progress">
      <p className={styles.text} role="status">
        {made === 1 ? "1 short is ready." : `${made} shorts are ready.`}
        {shorts.failed > 0 && ` ${shorts.failed} could not be made: use "Try again" on that clip.`}
      </p>
    </section>
  );
}
