import styles from "./LoadingBar.module.css";

/*
  A loading bar that is visible from the very first moment of a wait.
  Without `percent` it slides back and forth ("working on it"); once the real percentage is known (0 to 100) it fills up to it.
  `label` is what a screen reader says ("Download progress").
*/
export default function LoadingBar({ percent = null, label }) {
  const known = typeof percent === "number";
  return (
    <div
      className={styles.track}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? percent : undefined}
    >
      <div className={styles.fill} data-known={known} style={known ? { width: `${percent}%` } : undefined} />
    </div>
  );
}
