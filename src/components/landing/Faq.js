import styles from "./Landing.module.css";

const QUESTIONS = [
  ["What kind of videos work best?", "Anything where people talk: podcasts, interviews, talks, webinars and streams. longshort finds moments in what is said, so the video needs speech. A few minutes of footage is enough to try it."],
  ["Which files and links can I use?", "Paste a YouTube link, or upload an MP4, MOV, M4V, WebM or MKV file up to 4 GB."],
  ["How is the viral score worked out?", "Half is the AI’s judgment of how well the clip’s opening hooks. The other half averages five measured signals: length, speaking pace, voice energy, dead air and curiosity in the first sentence. Weak signals come with a note on what to change."],
  ["How long are the clips?", "The score rewards clips between 15 and 45 seconds, the range that works best for Shorts, Reels and TikTok."],
  ["Can I change the hook?", "Yes. Every clip gets three AI-written hooks. Pick one and it sits on screen for the first three seconds, in a style you choose. You can also leave the hook off."],
  ["Can I turn captions off?", "Yes. Pick one of ten styles, or switch them off. Captions follow the speech word by word, with the spoken word highlighted."],
  ["Does it cut filler words?", "By default, pauses longer than 0.7 seconds and every “um” and “uh” are cut. You can keep clips exactly as spoken instead."],
  ["Which languages does it understand?", "English by default. Other spoken languages can be chosen, or detected automatically."],
];

export default function Faq() {
  return (
    <section id="faq" className={`${styles.section} ${styles.sectionDark}`}>
      <div className={styles.wrap}>
        <div className={`${styles.sectionHead} ${styles.faqHead}`}>
          <h2 className={styles.h2}>Questions people ask first</h2>
          <p className={styles.sectionLead}>Something else on your mind? Write to [YOUR SUPPORT EMAIL].</p>
        </div>
        <div className={styles.faqGrid}>
          {QUESTIONS.map(([question, answer]) => (
            <div key={question} className={styles.faqItem}>
              <h3>{question}</h3>
              <p>{answer}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
