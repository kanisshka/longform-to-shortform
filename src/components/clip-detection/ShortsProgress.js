import styles from "./ShortsProgress.module.css";

/*
  The banner at the top of the results of a video started with "Create shorts": how many shorts are made so far, and when it is
  finished how many there are. It shows nothing for a video that was not started that way.
  `shorts` is { state, done, total, failed } (see describeShortsBatch in create-shorts/makeAllShorts.js).
*/
export default function ShortsProgress({ shorts }) {
  if (!shorts || shorts.state === "idle") return null;

  if (shorts.state === "running") return null; // the page shows the percentage screen while shorts are made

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
