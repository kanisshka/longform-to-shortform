import VideoStart from "./VideoStart";
import styles from "./Landing.module.css";

// The orange band at the bottom: one more link box.
export default function FinalCta() {
  return (
    <section id="start" className={styles.cta}>
      <div className={styles.wrap}>
        <div className={styles.ctaInner}>
          <h2 className={styles.ctaTitle}>Try it on your last episode</h2>
          <div className={styles.ctaSide}>
            <p>Paste the link and get clips back with scores, hooks and captions, without touching a timeline.</p>
            <VideoStart id="cta-link" fieldClassName={styles.ctaField} showUpload={false} />
          </div>
        </div>
      </div>
    </section>
  );
}
