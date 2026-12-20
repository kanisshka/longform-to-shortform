import VideoStart from "./VideoStart";
import styles from "./Landing.module.css";

// The closing band at the bottom: a heading, one line, and the link box, all in the centre.
export default function FinalCta() {
  return (
    <section id="start" className={styles.cta}>
      <div className={styles.wrap}>
        <div className={styles.ctaInner}>
          <h2 className={styles.ctaTitle}>Turn your next video into shorts</h2>
          <p className={styles.ctaLead}>Paste a YouTube link and get your clips in minutes.</p>
          <div className={styles.ctaBox}>
            <VideoStart id="cta-link" fieldClassName={styles.ctaField} showUpload={false} />
          </div>
        </div>
      </div>
    </section>
  );
}
