import styles from "./ShortsProgress.module.css";

/*
  The message at the top of the results of a video started with "Create shorts": while they are being made, how many are ready;
  afterwards, only what went wrong. It shows nothing for a video that was not started that way.
  `shorts` is { state, done, total, failed } (see describeShortsBatch in create-shorts/makeAllShorts.js).
*/
export default function ShortsProgress({ shorts }) {
  if (!shorts || shorts.state === "idle") return null;

  if (shorts.state === "running") {
    return (
      <p className={styles.text} role="status">
        <span className={styles.spinner} aria-hidden="true" />
        {shorts.total > 0 ? `Making your shorts: ${shorts.done - shorts.failed} of ${shorts.total} ready. Finished ones can be used right away.` : "Making your shorts…"}
      </p>
    );
  }

  if (shorts.state === "failed") {
    return (
      <section className={styles.banner} data-tone="error" aria-label="Shorts progress">
        <p className={styles.text} role="alert">
          {shorts.error ?? "Your shorts could not all be made."} Use the buttons on the clips below to make the missing ones.
        </p>
      </section>
    );
  }

  // finished: nothing to announce (the shorts are on the page); only the ones that could not be made are mentioned
  if (shorts.failed === 0) return null;
  return (
    <section className={styles.banner} data-tone="error" aria-label="Shorts progress">
      <p className={styles.text} role="status">
        {shorts.failed === 1 ? "1 short could not be made" : `${shorts.failed} shorts could not be made`}: use &quot;Try again&quot; on that clip.
      </p>
    </section>
  );
}
