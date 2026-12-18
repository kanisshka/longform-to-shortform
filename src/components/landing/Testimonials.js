import styles from "./Landing.module.css";

// Placeholders, as in the design: real quotes from real creators go here before the page is made public.
const QUOTES = [
  "[A quote from a beta creator: the hours longshort saved them, or how a clip did]",
  "[What a podcaster thought of the moments longshort picked from their episode]",
  "[A real result a creator saw after posting longshort clips]",
];

export default function Testimonials() {
  return (
    <section className={`${styles.section} ${styles.sectionDark}`} style={{ padding: "96px 0" }}>
      <div className={styles.wrap}>
        <h2 className={styles.h2} style={{ marginBottom: 40, maxWidth: "none" }}>
          What creators say
        </h2>
        <div className={styles.quotes}>
          {QUOTES.map((quote) => (
            <figure key={quote} className={styles.quote}>
              <blockquote>“{quote}”</blockquote>
              <figcaption>
                <span>[Creator name]</span>
                <span>[Show or channel, audience size]</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
