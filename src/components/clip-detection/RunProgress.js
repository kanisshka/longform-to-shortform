import { CheckIcon, CloseIcon } from "@/components/icons";
import { STAGES } from "@/features/viral-clip-detection/stages";
import styles from "./RunProgress.module.css";

// The steps shown on the screen: the stages, then a last "Done" that is reached when everything has finished.
const STEPS = [...STAGES, { key: "done", label: "Done" }];

// What a screen reader says after each step's name. The icon and colour say it for everyone else.
const STEP_STATE_WORDS = { done: "finished", current: "in progress", failed: "failed", waiting: "waiting" };

/*
  The screen for a video that has no clips yet.
  `status` is what the server says (see jobStatus.js): not started ("idle"), "running" or "failed".

  It shows the steps with the current one marked, the progress of the current step if it has any,
  and, when a step failed, which one and why. A button starts the work, or tries again after a failure.
  `startFailed` means the button was pressed but the server could not be reached.
*/
export default function RunProgress({ status, onStart, startFailed }) {
  const { state, stage, detail, error } = status;
  const currentIndex = STEPS.findIndex(({ key }) => key === stage); // -1 when nothing has started

  return (
    <section className={styles.card} aria-labelledby="progress-heading">
      <div>
        <h2 id="progress-heading" className={styles.heading}>
          {getHeading(status)}
        </h2>
        {state !== "failed" && <p className={styles.description}>This takes a few minutes.</p>}
      </div>

      {/* Tells screen readers about each new step. (The list below is for everyone else.) */}
      <p className="visually-hidden" role="status">
        {state === "running" && currentIndex >= 0 ? STEPS[currentIndex].label : ""}
      </p>

      <ol className={styles.steps}>
        {STEPS.map((step, index) => {
          const stepState = getStepState(index, currentIndex, state);
          return (
            <li
              key={step.key}
              className={styles.step}
              data-state={stepState}
              aria-current={stepState === "current" ? "step" : undefined}
            >
              <span className={styles.marker} aria-hidden="true">
                {stepState === "done" && <CheckIcon size={14} />}
                {stepState === "failed" && <CloseIcon size={14} />}
              </span>
              <span>
                {step.label}
                <span className="visually-hidden"> ({STEP_STATE_WORDS[stepState]})</span>
              </span>
              {stepState === "current" && step.hint && <span className={styles.hint}>{step.hint}</span>}
            </li>
          );
        })}
      </ol>

      {state === "running" && detail && (
        <div className={styles.detail}>
          {detail.total ? (
            <>
              <p>
                {detail.label}: {detail.done} of {detail.total}
              </p>
              <progress className={styles.bar} max={detail.total} value={detail.done} aria-label={detail.label} />
            </>
          ) : (
            <p>{detail.label}…</p>
          )}
        </div>
      )}

      {state === "failed" && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {startFailed && (
        <p className={styles.error} role="alert">
          Could not reach the app. Check that it is still running, then try again.
        </p>
      )}

      {state !== "running" && (
        <button className={styles.startButton} type="button" onClick={onStart}>
          {state === "failed" ? "Try again" : "Find viral clips"}
        </button>
      )}
    </section>
  );
}

function getHeading({ state, stage }) {
  if (state === "running") return "Finding viral clips…";
  if (state === "failed") return `${STAGES.find(({ key }) => key === stage).label} failed`;
  return "Find the best moments in this video";
}

// A step is done, in progress ("current"), failed or waiting, depending on where the current one is.
function getStepState(index, currentIndex, runState) {
  if (index < currentIndex) return "done";
  if (index > currentIndex) return "waiting";
  return runState === "failed" ? "failed" : "current";
}
