import OneClickSample from "./OneClickSample";
import sample from "./sampleData.json";
import VideoStart from "./VideoStart";
import styles from "./Landing.module.css";

/*
  The sample under the headline is real (a long interview run through longshort), shown as a one-click story: see OneClickSample.js.
  The data comes from sampleData.json, made from the real job (see public/sample/). Nothing is worked out when a visitor opens the page.
*/
export default function Hero() {
  return (
    <section className={styles.hero}>
      <div className={styles.wrap}>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>Turn any long video into ready-to-post shorts.</h1>
          <p className={styles.heroLead}>
            Paste a link or upload a recording. longshort picks the moments with the strongest openings, scores each one, writes the hook and
            reframes it to 9:16 with word-by-word captions.
          </p>
          <div className={styles.linkBox} id="start-here">
            <VideoStart id="hero-link" />
          </div>
        </div>

        <div className={styles.sample}>
          <OneClickSample sample={sample} />
        </div>
      </div>
    </section>
  );
}
