import { planFeatures, planMinutes } from '@/features/plans/planRules';
import { PLAN_LOOKS } from './landing/content';
import styles from './PlanCards.module.css';

// The paid plans side by side, as the pricing section and the plans pop-up both show them.
// `buttonFor(plan)` gives each card's button: { words, disabled, onClick }.
export default function PlanCards({ plans, buttonFor }) {
  return (
    <div className={styles.cards} style={{ '--plans': plans.length }}>
      {plans.map((plan) => {
        const look = PLAN_LOOKS[plan.id] ?? PLAN_LOOKS.starter;
        const { words, ...button } = buttonFor(plan);
        const minutes = planMinutes(plan);
        return (
          <article key={plan.id} className={styles.card} style={{ background: look.bg, color: look.ink, '--tick': look.tick }}>
            <h3>{plan.name}</h3>
            <p className={styles.price}>
              ${plan.price} <span>a month</span>
            </p>
            <button type="button" className={styles.choose} style={{ background: look.btn, color: look.btnInk }} {...button}>
              {words}
            </button>
            {minutes && <p className={styles.minutes}>{minutes}</p>}
            <ul>
              {planFeatures(plan).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
