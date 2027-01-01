import styles from './PlanLine.module.css';

// The person's plan in the sidebar ("Free trial · 1 free video"), with the way to a bigger one when there is one.
export default function PlanLine({ line, onUpgrade }) {
  if (!line) return null;
  return (
    <div className={styles.line}>
      <p>{line}</p>
      {onUpgrade && (
        <button type="button" className={`main ${styles.upgrade}`} onClick={onUpgrade}>
          Upgrade
        </button>
      )}
    </div>
  );
}
