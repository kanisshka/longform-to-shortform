import styles from "./Landing.module.css";

const QUESTIONS = [
  ["What kind of videos work best?", "Anything where people talk: podcasts, interviews, talks, webinars and streams. longshort finds moments in what is said, so the video needs speech. A few minutes of footage is enough to try it."],
  ["Which files and links can I use?", "Paste a link from YouTube, Twitch, Kick, Google Drive, Dropbox, Loom, Rumble, Dailymotion, Wistia, Vidyard or Streamable, or upload an MP4, MOV, M4V, WebM or MKV file up to 4 GB. The video must be 1 minute to 2 hours long, with someone speaking."],
  ["How long are the clips?", "Clips are picked between 15 and 45 seconds, the range that works best for Shorts, Reels and TikTok."],
  ["Can I change the hook?", "Yes. Every clip gets three AI-written hooks. Pick one and it sits on screen for the first three seconds, in a style you choose. You can also leave the hook off."],
  ["Can I turn captions off?", "Yes. Pick one of fifteen styles, or switch them off. Captions follow the speech word by word, with the spoken word highlighted."],
  ["Does it cut filler words?", "By default, pauses longer than 0.7 seconds and every “um” and “uh” are cut. You can keep clips exactly as spoken instead."],
  ["Which languages does it understand?", "English by default. Other spoken languages can be chosen, or detected automatically."],
];

export default function Faq() {
  return (
    <section id="faq" className={`${styles.section} ${styles.sectionDark}`}>
      <div className={styles.wrap}>
        <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
          <h2 className={styles.h2}>FAQs</h2>
        </div>
        <div className={styles.faqList}>
          {QUESTIONS.map(([question, answer]) => (
            <details key={question} className={styles.faqRow}>
              <summary>
                {question}
                <span className={styles.faqSign} aria-hidden="true" />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
