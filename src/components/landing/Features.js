import styles from "./Landing.module.css";

/*
  "Everything a clip needs before you post it": six small pictures instead of paragraphs, each with a short name. The pictures are drawn
  with the real sample (public/sample/) and plain shapes, so a visitor sees what they get at a glance.
*/
const WAVE = [30, 55, 40, 70, 50, 85, 60, 40, 75, 55, 30, 65, 45, 80, 50, 35, 60, 45, 70, 40];
const CUT = [9, 10, 11]; // the bars of the pause that is cut out

function Moments() {
  return (
    <div className={styles.fxMoments}>
      <div className={styles.fxFrame} style={{ backgroundImage: "url(/sample/emma-long.jpg)" }} />
      <div className={styles.fxTimeline}>
        <span style={{ left: "8%", width: "16%" }} />
        <span style={{ left: "44%", width: "12%" }} />
        <span style={{ left: "74%", width: "18%" }} />
      </div>
    </div>
  );
}

function Follows() {
  return (
    <div className={styles.fxFollow}>
      <div className={styles.fxFrame} style={{ backgroundImage: "url(/sample/emma-long.jpg)" }}>
        <span className={styles.fxCrop} />
      </div>
      <svg className={styles.fxArrow} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
      <div className={styles.fxPhone} style={{ backgroundImage: "url(/sample/emma-look-1.jpg)" }} />
    </div>
  );
}

function Clean() {
  return (
    <div className={styles.fxClean}>
      <div className={styles.fxWave}>
        {WAVE.map((height, index) => (
          <span key={index} data-cut={CUT.includes(index)} style={{ height: `${CUT.includes(index) ? 8 : height}%` }} />
        ))}
      </div>
      <div className={styles.fxChips}>
        <span>um</span>
        <span>uh</span>
        <span>…</span>
      </div>
    </div>
  );
}

function Hooks() {
  return (
    <div className={styles.fxHooks}>
      {[0, 1, 2].map((index) => (
        <span key={index} className={styles.fxHook} data-on={index === 1}>
          <i />
          <b style={{ width: `${[78, 64, 72][index]}%` }} />
        </span>
      ))}
    </div>
  );
}

function Captions() {
  return (
    <div className={styles.fxCaptions}>
      {["/sample/emma-look-2.jpg", "/sample/emma-look-3.jpg", "/sample/emma-look-4.jpg"].map((src, index) => (
        <span key={src} className={styles.fxCaptionPhone} style={{ backgroundImage: `url(${src})` }}>
          <em data-style={index}>
            WATCH <u>THIS</u>
          </em>
        </span>
      ))}
    </div>
  );
}

function Title() {
  return (
    <div className={styles.fxTitle}>
      <span className={styles.fxThumb} style={{ backgroundImage: "url(/sample/emma-short-3.jpg)" }} />
      <span className={styles.fxLines}>
        <strong>The Ultimate Sleep Mask Hack</strong>
        <i />
        <i />
      </span>
    </div>
  );
}

const FEATURES = [
  { title: "Moments, not random cuts", visual: <Moments /> },
  { title: "Follows the speaker in 9:16", visual: <Follows /> },
  { title: "No ums, no dead air", visual: <Clean /> },
  { title: "Three hooks to choose from", visual: <Hooks /> },
  { title: "Captions on every word", visual: <Captions /> },
  { title: "A title for every clip", visual: <Title /> },
];

export default function Features() {
  return (
    <section id="features" className={`${styles.section} ${styles.sectionAlt} ${styles.fxSection}`}>
      <div className={styles.wrap}>
        <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
          <h2 className={styles.h2}>Everything a clip needs before you post it</h2>
        </div>
        <div className={styles.fxGrid}>
          {FEATURES.map(({ title, visual }) => (
            <div key={title} className={styles.fxCard}>
              <div className={styles.fxVisual} aria-hidden="true">
                {visual}
              </div>
              <h3 className={styles.fxName}>{title}</h3>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
