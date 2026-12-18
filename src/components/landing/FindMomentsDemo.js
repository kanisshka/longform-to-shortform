"use client";

import { STAGES } from "@/features/viral-clip-detection/stages";
import { progressBetween, useDemoClock } from "./useDemoClock";
import styles from "./Landing.module.css";

// How long each of the product's real stages takes in the demo (ms). The loop ends with a short moment where everything is done.
const DURATIONS = [1100, 1500, 1700, 2300, 1300];
const MOMENTS = 22;
const HOLD = 1500;
const TOTAL = DURATIONS.reduce((a, b) => a + b, 0) + HOLD;
const ENDS = DURATIONS.map((_, i) => DURATIONS.slice(0, i + 1).reduce((a, b) => a + b, 0));
const COUNTING_STAGE = 3; // "Picking the strongest ones": counts the moments it rates

// The same green as the product's own progress screen (--color-success) for a finished stage.
const Tick = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="9" fill="#3ecf8e" />
    <path d="M6 10.2l2.6 2.6L14 7.6" fill="none" stroke="#100f0e" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Spinner = () => (
  <svg className={styles.spin} width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8" fill="none" stroke="#2e2c28" strokeWidth="2.2" />
    <path d="M10 2a8 8 0 0 1 8 8" fill="none" stroke="#ff5a2c" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
const Waiting = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
    <circle cx="10" cy="10" r="8" fill="none" stroke="#3d3a35" strokeWidth="2" />
  </svg>
);

/* Card 2: the product's own progress list (the same stage names as the real progress screen), ticking through one stage after another. It repeats. */
export default function FindMomentsDemo() {
  const { ref, t } = useDemoClock(TOTAL, ENDS[2] + 900);

  return (
    <div ref={ref} className={`${styles.stepScreen} ${styles.progressList}`} role="img" aria-label="Demo: the stages of finding the best moments, one after another.">
      {STAGES.map((stage, index) => {
        const start = index === 0 ? 0 : ENDS[index - 1];
        const done = t >= ENDS[index];
        const active = !done && t >= start;
        const count = Math.round(progressBetween(t, start, ENDS[index]) * MOMENTS);
        return (
          <div key={stage.key} className={styles.progressItem} data-waiting={!done && !active} aria-hidden="true">
            {done ? <Tick /> : active ? <Spinner /> : <Waiting />}
            <span style={active ? { fontWeight: 700, color: "#f6f5f2" } : undefined}>{stage.label}</span>
            {index === COUNTING_STAGE && (active || done) && (
              <span className={styles.progressCount}>
                {done ? MOMENTS : count} of {MOMENTS} moments
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
