import styles from "./Landing.module.css";

const Icon = ({ children }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f6f5f2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const FEATURES = [
  {
    title: "Moments, not random cuts",
    text: "It reads the whole transcript, groups it into complete thoughts and rates how each one opens, so clips start strong and finish their point.",
    icon: (
      <Icon>
        <path d="M4 10v4" />
        <path d="M8 7v10" />
        <path d="M12 4v16" />
        <path d="M16 8v8" />
        <path d="M20 10v4" />
      </Icon>
    ),
  },
  {
    title: "Follows the speaker in 9:16",
    text: "Face tracking moves the vertical frame with whoever is talking, so a wide podcast shot still looks framed for a phone.",
    icon: (
      <Icon>
        <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
        <circle cx="12" cy="10" r="2.6" />
        <path d="M8.8 17.5c.7-1.8 1.8-2.7 3.2-2.7s2.5.9 3.2 2.7" />
      </Icon>
    ),
  },
  {
    title: "No ums, no dead air",
    text: "Pauses longer than 0.7 seconds and every “um” and “uh” are cut out, so clips move at the pace short video expects.",
    icon: (
      <Icon>
        <circle cx="6" cy="7" r="2.6" />
        <circle cx="6" cy="17" r="2.6" />
        <path d="M8.2 8.6 20 18" />
        <path d="M8.2 15.4 20 6" />
      </Icon>
    ),
  },
  {
    title: "Three hooks to choose from",
    text: "The AI writes three opening lines for every clip. Pick one and it sits on screen for the first three seconds, in a style you choose.",
    icon: (
      <Icon>
        <circle cx="5.5" cy="7" r="1.8" fill="#f6f5f2" />
        <path d="M10 7h10" />
        <circle cx="5.5" cy="12" r="1.8" />
        <path d="M10 12h10" />
        <circle cx="5.5" cy="17" r="1.8" />
        <path d="M10 17h7" />
      </Icon>
    ),
  },
  {
    title: "Captions on every word",
    text: "Word-by-word captions light up the word being spoken. Pick from ten styles, or switch captions off.",
    icon: (
      <Icon>
        <rect x="3" y="4.5" width="18" height="15" rx="2.5" />
        <path d="M7 11.5h10" />
        <path d="M7 15h3.5" />
        <path d="M13 15h4" />
      </Icon>
    ),
  },
  {
    title: "A title and a reason",
    text: "Each clip comes with a title and a one-line reason it was picked, so you know what you are posting before you press play.",
    icon: (
      <Icon>
        <path d="M5 6.5V5h14v1.5" />
        <path d="M12 5v11" />
        <path d="M9.5 16h5" />
        <path d="M5 20h14" />
      </Icon>
    ),
  },
];

/* "Everything a clip needs before you post it": six features in a grid, each with a small icon. */
export default function Features() {
  return (
    <section id="features" className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.wrap}>
        <div className={styles.sectionHead}>
          <h2 className={styles.h2}>Everything a clip needs before you post it</h2>
          <p className={styles.sectionLead}>The fiddly parts of turning talk into shorts, handled: finding the moment, framing the speaker and cleaning up the edit.</p>
        </div>
        <div className={styles.features}>
          {FEATURES.map(({ title, text, icon }) => (
            <div key={title} className={styles.feature}>
              <div className={styles.featureIcon}>{icon}</div>
              <h3 className={styles.h3}>{title}</h3>
              <p className={styles.body}>{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
