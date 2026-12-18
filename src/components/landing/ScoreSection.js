import styles from "./Landing.module.css";

// The five signals the score is measured from. `weak` marks the one that gets a fix-it note.
const SIGNALS = [
  { name: "Length", detail: "38 s", value: 100 },
  { name: "Speaking pace", detail: "3.1 words per second", value: 92 },
  { name: "Voice energy", detail: "loudness varies by 5.1 dB", value: 58, weak: true },
  { name: "Dead air", detail: "3% silence", value: 100 },
  { name: "Curiosity in the first sentence", detail: "opening has a number and a “you”", value: 100 },
];
const LABELS = [
  ["Excellent", "88+"],
  ["High", "75+"],
  ["Good", "60+"],
  ["Fair", "45+"],
  ["Low", "under 45"],
];

function Signal({ name, detail, value, weak }) {
  return (
    <div className={styles.signal}>
      <div className={styles.signalName}>
        <div>{name}</div>
        <div>{detail}</div>
      </div>
      <div className={styles.signalBar}>
        <div className={styles.signalTrack}>
          <div className={styles.fill} data-weak={weak ? "true" : "false"} style={{ width: `${value}%` }} />
        </div>
        <span className={styles.signalValue} data-weak={weak ? "true" : "false"}>
          {value}
        </span>
      </div>
    </div>
  );
}

/* "A viral score that shows its work": the explanation on the left, a sample score card on the right. */
export default function ScoreSection() {
  return (
    <section id="score" className={`${styles.section} ${styles.sectionDark}`}>
      <div className={styles.wrap}>
        <div className={styles.scoreGrid}>
          <div className={styles.scoreText}>
            <h2 className={styles.h2}>A viral score that shows its work</h2>
            <p>
              Every clip gets a score from 0 to 100. Half of it is the AI’s judgment of how well the opening hooks. The other half comes from five things
              longshort measures in the clip itself.
            </p>
            <p>When one of them is weak, the clip says what to change in plain words, so you know whether to post it, trim it or skip it.</p>
            <div className={styles.labels}>
              {LABELS.map(([name, range]) => (
                <span key={name}>
                  <b>{name}</b>
                  <i>{range}</i>
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className={styles.scoreCard}>
              <div className={styles.scoreTop}>
                <div className={styles.scoreTitle}>
                  <small>Clip 2 · 38 seconds</small>
                  <strong>The three-email rule for cold outreach</strong>
                </div>
                <div className={styles.bigScore}>
                  <div>84</div>
                  <div>High</div>
                </div>
              </div>

              <div className={styles.hookBox}>
                <div className={styles.hookBoxTop}>
                  <span>Hook strength, judged by AI</span>
                  <span>78</span>
                </div>
                <div className={styles.hookTrack}>
                  <div className={styles.fill} style={{ width: "78%" }} />
                </div>
                <small>Counts for half of the score</small>
              </div>

              <div className={styles.measured}>
                <span className={styles.measuredLabel}>Measured in the clip, the other half</span>
                {SIGNALS.map((signal) => (
                  <div key={signal.name} style={{ display: "contents" }}>
                    <Signal {...signal} />
                    {signal.weak && (
                      <div className={styles.tip}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ff5a2c" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 11v6" />
                          <path d="M12 7.5h.01" />
                        </svg>
                        <span>The voice is fairly flat. Clips where the speaker stresses words keep attention better.</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <p className={styles.sampleNote}>Sample clip</p>
          </div>
        </div>
      </div>
    </section>
  );
}
