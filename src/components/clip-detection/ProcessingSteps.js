import styles from "./ProcessingSteps.module.css";

/*
  The screen while a video is being worked on: a row of steps, the finished ones ticked, the current one pulsing, and one short
  sentence about what is happening now. Nothing here is a guess or a timer: `stage` comes from what the server really reports
  (see ClipDetectionJob), and the page keeps asking the server, so after a reload it shows the real step again.

  steps   the list of { key, label, sentence }, in order
  stage   which step is current (0 is the first). Past the last step means everything is done.
  status  "running" | "done" | "error". "done" ticks every step; "error" marks the current step.
  detail  a few extra words after the sentence, such as "3 of 8"
*/
export default function ProcessingSteps({ steps, stage, status = "running", detail }) {
  const done = status === "done";
  const current = Math.min(Math.max(stage, 0), steps.length - 1);
  const stateOf = (index) => (done || index < current ? "done" : index === current ? (status === "error" ? "error" : "current") : "todo");

  return (
    <section className={styles.card} aria-labelledby="steps-heading">
      <h2 id="steps-heading" className={styles.heading}>
        Making your shorts
      </h2>

      <ol className={styles.steps} aria-label="Processing steps">
        {steps.map((step, index) => {
          const state = stateOf(index);
          return (
            <li key={step.key} className={styles.step} data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span className={styles.circle}>
                {state === "done" ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                ) : state === "error" ? (
                  "!"
                ) : (
                  index + 1
                )}
              </span>
              <span className={styles.label}>
                {step.label}
                <span className="visually-hidden">{state === "done" ? " (done)" : state === "current" ? " (now)" : ""}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <p className={styles.sentence} aria-live="polite">
        {done ? "All done." : `${steps[current].sentence}${detail ? ` ${detail}` : ""}`}
      </p>
      <p className={styles.note}>Long videos take longer. We are still working.</p>
    </section>
  );
}
