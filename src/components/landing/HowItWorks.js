import AddVideoDemo from "./AddVideoDemo";
import FindMomentsDemo from "./FindMomentsDemo";
import HookPicker from "./HookPicker";
import styles from "./Landing.module.css";

/* "You add the video. longshort does the scrubbing." Three cards: add a video, watch it work, pick a hook. */
export default function HowItWorks() {
  return (
    <section id="how" className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.wrap}>
        <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
          <h2 className={styles.h2}>You add the video. longshort does the scrubbing.</h2>
        </div>

        <div className={styles.steps}>
          <article className={styles.stepCard}>
            <AddVideoDemo />
            <div className={styles.stepText}>
              <h3 className={styles.h3}>Add a long video</h3>
              <p className={styles.body}>Paste a YouTube link or upload a recording up to 4 GB. Podcasts, interviews, talks and streams work best.</p>
            </div>
          </article>

          <article className={styles.stepCard}>
            <FindMomentsDemo />
            <div className={styles.stepText}>
              <h3 className={styles.h3}>longshort finds the moments</h3>
              <p className={styles.body}>It transcribes every word, splits the talk into complete thoughts and rates how each one opens, then scores the best ones for engagement.</p>
            </div>
          </article>

          <article className={styles.stepCard}>
            <HookPicker />
            <div className={styles.stepText}>
              <h3 className={styles.h3}>Pick a hook, then post</h3>
              <p className={styles.body}>Each clip arrives cut to 9:16 with captions and a score. Choose one of three hooks for the opening seconds, then download.</p>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
