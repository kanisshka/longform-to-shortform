import styles from "./Landing.module.css";

const MONTSERRAT = "var(--font-montserrat), 'Arial Black', sans-serif";
const POPPINS = "var(--font-poppins), system-ui, sans-serif";
const INTER = "var(--font-inter), system-ui, sans-serif";
const LATO = "var(--font-lato), system-ui, sans-serif";
const LUCKIEST = "var(--font-luckiest), Impact, sans-serif";

// A phone with a person (a head and shoulders) and a caption on it. `scene` sets the colours of the picture, `person` the colours of the person.
function Phone({ scene, head, body, top = 30, bodyTop = 50, children }) {
  return (
    <div className={styles.captionPhone} style={{ background: scene }}>
      <div className={styles.silhouette} style={{ top: `${top}%`, background: head }} aria-hidden="true" />
      <div className={styles.shoulders} style={{ top: `${bodyTop}%`, background: body }} aria-hidden="true" />
      {children}
    </div>
  );
}

const centered = { position: "absolute", transform: "translateY(-50%)", textAlign: "center", color: "#fff" };

/*
  "Caption styles, burned in word by word": five of the styles as phone mock-ups, each with its name and what it suits. (The tool has
  ten; these five are the most used.)
*/
export default function CaptionStyles() {
  return (
    <section id="captions" className={`${styles.section} ${styles.sectionDeep}`}>
      <div className={styles.wrap}>
        <div className={styles.sectionHead}>
          <h2 className={styles.h2}>Caption styles, burned in word by word</h2>
          <p className={styles.sectionLead} style={{ maxWidth: 460 }}>
            The word being spoken lights up as it is said. Every style keeps clear of the buttons TikTok, Reels and Shorts lay over the bottom and
            sides of a video.
          </p>
        </div>

        <div className={styles.captionGrid}>
          <figure className={styles.captionFigure}>
            <Phone scene="radial-gradient(110% 70% at 50% 22%, #5a4b41 0%, #2b2520 60%, #171412 100%)" head="#a08a78" body="#5f5047">
              <div
                className={styles.outline}
                style={{ ...centered, left: "11%", right: "11%", top: "62%", fontFamily: MONTSERRAT, fontWeight: 800, textTransform: "uppercase", fontSize: "8.4cqw", lineHeight: 1.15 }}
              >
                Post <span style={{ color: "#ffe600" }}>less</span>,<br />
                grow <span style={{ color: "#00e676" }}>faster</span>
              </div>
            </Phone>
            <figcaption className={styles.captionName}>
              <span>Bold Highlight</span>
              <span>Talks, advice, business and education clips</span>
            </figcaption>
          </figure>

          <figure className={styles.captionFigure}>
            <Phone scene="radial-gradient(110% 70% at 50% 22%, #57403f 0%, #2a1f20 60%, #161112 100%)" head="#8f7666" body="#6b3f3a">
              <div
                className={styles.outlineHeavy}
                style={{ ...centered, left: "8%", right: "8%", top: "50%", fontFamily: LUCKIEST, fontSize: "12cqw", lineHeight: 1.05, textTransform: "uppercase" }}
              >
                It <span style={{ color: "#22e55e" }}>worked</span>
              </div>
            </Phone>
            <figcaption className={styles.captionName}>
              <span>Word Pop</span>
              <span>Fast, loud entertainment and story-time clips</span>
            </figcaption>
          </figure>

          <figure className={styles.captionFigure}>
            <Phone scene="radial-gradient(110% 70% at 50% 22%, #435059 0%, #222a31 60%, #13171b 100%)" head="#b49a86" body="#3f5a66">
              <div
                className={styles.outline}
                style={{ ...centered, left: "9%", right: "9%", top: "64%", fontFamily: POPPINS, fontWeight: 700, fontSize: "7.4cqw", lineHeight: 1.25 }}
              >
                So the trick is,
                <br />
                send <span style={{ color: "#ffd60a" }}>three</span> emails
              </div>
            </Phone>
            <figcaption className={styles.captionName}>
              <span>Karaoke</span>
              <span>Almost anything; the safe all-round pick</span>
            </figcaption>
          </figure>

          <figure className={styles.captionFigure}>
            <Phone scene="radial-gradient(110% 70% at 50% 22%, #435244 0%, #222b24 60%, #121713 100%)" head="#a88f7c" body="#4b5d47">
              <div style={{ position: "absolute", left: "7%", right: "7%", top: "66%", transform: "translateY(-50%)", display: "flex", justifyContent: "center" }}>
                <div
                  style={{
                    background: "rgb(0 0 0 / 0.65)",
                    color: "#fff",
                    fontFamily: INTER,
                    fontWeight: 800,
                    fontSize: "6.6cqw",
                    lineHeight: 1.4,
                    padding: "0.35em 0.55em",
                    borderRadius: "0.3em",
                    textAlign: "center",
                  }}
                >
                  Here’s how we <span style={{ background: "#ff5a1f", borderRadius: "0.25em", padding: "0 0.2em" }}>priced</span>
                  <br />
                  our first product
                </div>
              </div>
            </Phone>
            <figcaption className={styles.captionName}>
              <span>Highlight Box</span>
              <span>Interviews, tutorials and explainers</span>
            </figcaption>
          </figure>

          <figure className={styles.captionFigure}>
            <Phone scene="radial-gradient(110% 70% at 50% 22%, #615646 0%, #2f2a24 60%, #191612 100%)" head="#b8a08a" body="#7a6a58">
              <div
                style={{
                  ...centered,
                  left: "11%",
                  right: "11%",
                  top: "70%",
                  color: "rgb(255 255 255 / 0.6)",
                  fontFamily: LATO,
                  fontWeight: 700,
                  fontSize: "6cqw",
                  lineHeight: 1.3,
                  textShadow: "0 0.06em 0.25em rgb(0 0 0 / 0.6)",
                }}
              >
                Most of it comes down to <span style={{ color: "#fff" }}>showing</span> up
              </div>
            </Phone>
            <figcaption className={styles.captionName}>
              <span>Clean Minimal</span>
              <span>Calm, premium, lifestyle and educational clips</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
