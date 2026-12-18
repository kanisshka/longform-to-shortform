import Link from "next/link";
import styles from "./Landing.module.css";

// The plans, as in the design. The prices and hours are placeholders until the real plans are decided.
const PLANS = [
  { name: "Starter", for: "For trying it on a few episodes", button: "Choose Starter" },
  { name: "Creator", for: "For a weekly show", button: "Choose Creator", featured: true },
  { name: "Studio", for: "For several shows, or posting daily", button: "Choose Studio" },
];
const INCLUDED = [
  "Viral score with fix-it notes",
  "Three hooks per clip",
  "Ten caption styles",
  "9:16 reframes that follow the speaker",
  "Pauses and filler words cut",
  "Uploads up to 4 GB",
];

const Check = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#ff5a2c" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" />
  </svg>
);

export default function Pricing() {
  return (
    <section id="pricing" className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.wrap}>
        <div className={styles.sectionHead}>
          <h2 className={styles.h2}>Pick a plan by how much you record</h2>
          <p className={styles.sectionLead}>Every plan runs the full pipeline. The only difference is how many hours of video you can clip each month.</p>
        </div>

        <div className={styles.plans}>
          {PLANS.map((plan) => (
            <div key={plan.name} className={styles.plan} data-featured={plan.featured ? "true" : "false"}>
              <div className={styles.planHead}>
                <h3 className={styles.h3}>{plan.name}</h3>
                <p>{plan.for}</p>
              </div>
              <div className={styles.priceRow}>
                <span className={styles.price}>[PRICE]</span>
                <span className={styles.unit}>/ month</span>
              </div>
              <div className={styles.hours}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M12 7.5V12l3 2" />
                </svg>
                <span>[N] hours of video a month</span>
              </div>
              <Link className={styles.planButton} href="/create">
                {plan.button}
              </Link>
            </div>
          ))}
        </div>

        <div className={styles.included}>
          <span>Every plan includes</span>
          <div className={styles.includedGrid}>
            {INCLUDED.map((item) => (
              <span key={item}>
                <Check />
                {item}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
