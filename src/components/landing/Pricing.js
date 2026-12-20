"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./Landing.module.css";

/*
  Plans with a Monthly / Yearly switch. DEMO: the prices and the number of videos are placeholders until the real plans are decided.
  The features listed are only ones the product has today.
*/
const YEARLY_DISCOUNT = 0.2; // 20% off the twelve months
const PLANS = [
  { name: "Free", monthly: 0, videos: 3, button: "Start free", features: ["Shorts with captions", "Three hooks per clip", "Download in 9:16"] },
  {
    name: "Creator",
    monthly: 19,
    videos: 30,
    button: "Choose Creator",
    featured: true,
    features: ["Ten caption styles", "Three hooks per clip", "Follows the speaker in 9:16", "Pauses and ums cut out"],
  },
  {
    name: "Studio",
    monthly: 49,
    videos: 100,
    button: "Choose Studio",
    features: ["Ten caption styles", "Three hooks per clip", "Follows the speaker in 9:16", "Pauses and ums cut out", "Uploads up to 4 GB"],
  },
];

// The price shown for a plan: per month, or for the whole year (12 months less 20%), with a line under it that explains it.
function priceOf(plan, yearly) {
  if (plan.monthly === 0) return { amount: 0, unit: yearly ? "year" : "month", note: "Free forever", videos: yearly ? plan.videos * 12 : plan.videos };
  if (!yearly) return { amount: plan.monthly, unit: "month", note: "Billed monthly", videos: plan.videos };
  const amount = Math.round(plan.monthly * 12 * (1 - YEARLY_DISCOUNT));
  return { amount, unit: "year", note: `$${(amount / 12).toFixed(2)} a month, billed yearly`, videos: plan.videos * 12 };
}

const Check = ({ dark }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={dark ? "#141413" : "#ececE8"} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.5l4.2 4.2L19 7" />
  </svg>
);

export default function Pricing() {
  const [yearly, setYearly] = useState(false);

  return (
    <section id="pricing" className={`${styles.section} ${styles.sectionAlt}`}>
      <div className={styles.wrap}>
        <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
          <h2 className={styles.h2}>Pricing</h2>
        </div>

        <div className={styles.billing} role="group" aria-label="Billing period">
          <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)}>
            Monthly
          </button>
          <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)}>
            Yearly <em>Save 20%</em>
          </button>
        </div>

        <div className={styles.plans}>
          {PLANS.map((plan) => {
            const price = priceOf(plan, yearly);
            return (
            <div key={plan.name} className={styles.plan} data-featured={plan.featured ? "true" : "false"}>
              <h3 className={styles.h3}>{plan.name}</h3>
              <div className={styles.priceRow}>
                <span className={styles.price}>${price.amount}</span>
                <span className={styles.unit}>/ {price.unit}</span>
              </div>
              <p className={styles.billed}>{price.note}</p>
              <Link className={styles.planButton} href="/login">
                {plan.button}
              </Link>
              <ul className={styles.planList}>
                <li>
                  <Check dark={plan.featured} />
                  {price.videos.toLocaleString("en-US")} videos a {price.unit}
                </li>
                {plan.features.map((feature) => (
                  <li key={feature}>
                    <Check dark={plan.featured} />
                    {feature}
                  </li>
                ))}
              </ul>
            </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
