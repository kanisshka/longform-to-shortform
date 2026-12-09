import { getViralColor } from "./clipDisplay";
import styles from "./ScoreBreakdown.module.css";

/*
  What a clip's viral score is made of (see features/viral-score): half comes from the AI's judgement,
  half from five things measured in the clip. Closed by default so the cards stay short;
  the notes about weak points are shown under it as soon as the breakdown is opened.
  `viral` is one clip's entry of viral-score.json.
*/
export default function ScoreBreakdown({ viral }) {
  const { ai, signals } = viral;
  const notes = signals.filter((signal) => signal.note);

  return (
    <details className={styles.details}>
      <summary className={styles.summary}>Why this score?</summary>

      <div className={styles.body}>
        <section aria-label="AI judgement">
          <h4 className={styles.heading}>
            AI judgement <span className={styles.share}>half of the score</span>
          </h4>
          <ul className={styles.list}>
            <Row label="Opening hook" value={ai.hook * 10} shown={`${ai.hook}/10`} />
            <Row label="Makes sense on its own" value={ai.standalone * 10} shown={`${ai.standalone}/10`} />
            <Row label="Value to the viewer" value={ai.value * 10} shown={`${ai.value}/10`} />
            <Row label="Ending" value={ai.ending * 10} shown={`${ai.ending}/10`} />
          </ul>
        </section>

        <section aria-label="Measured in the clip">
          <h4 className={styles.heading}>
            Measured in the clip <span className={styles.share}>half of the score</span>
          </h4>
          <ul className={styles.list}>
            {signals.map((signal) => (
              <Row key={signal.key} label={signal.label} value={signal.score} shown={`${signal.score}/100`} detail={signal.detail} />
            ))}
          </ul>
        </section>

        {notes.length > 0 && (
          <section aria-label="Ways to improve">
            <h4 className={styles.heading}>To improve</h4>
            <ul className={styles.notes}>
              {notes.map((signal) => (
                <li key={signal.key}>{signal.note}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </details>
  );
}

// One line: the name, a bar, and the number. `value` is 0 to 100 and sets the bar and its colour.
function Row({ label, value, shown, detail }) {
  return (
    <li className={styles.row}>
      <span className={styles.label}>
        {label}
        {detail && <span className={styles.detail}>{detail}</span>}
      </span>
      <span className={styles.track} aria-hidden="true">
        <span className={styles.fill} style={{ width: `${value}%`, backgroundColor: getViralColor(value) }} />
      </span>
      <span className={styles.value}>{shown}</span>
    </li>
  );
}
