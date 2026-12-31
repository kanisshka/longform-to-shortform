'use client';
import { useEffect } from 'react';
import { useModal } from '@/components/clip-detection/useModal';
import { PLAN_LOOKS } from '@/components/landing/content';
import { planLines, usedUp } from '@/features/plans/planRules';
import styles from './UpgradeDialog.module.css';

function heading(account, { reason, byItself }) {
  if (reason) return 'Upgrade to keep going';
  if (!byItself && !usedUp(account)) return 'Upgrade your plan';
  return account.videosLeft === 0 ? 'You’ve used your free trial' : 'You’ve used all your minutes for this month';
}

// The pop-up with the plans a person can move up to. The plans and their words are the pricing page's own.
export default function UpgradeDialog({ account, offers, popup, onClose }) {
  const ref = useModal();
  const soon = offers.every((plan) => !plan.onSale) && !popup.reason?.includes('coming soon');
  const note = [popup.reason ?? 'Pick a plan to keep making shorts.', soon && 'Paid plans are coming soon.'].filter(Boolean).join(' ');

  // start on the window itself, so the × is not ringed before anyone has touched a key (Tab goes to it next)
  useEffect(() => ref.current.focus(), [ref]);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      className={styles.dialog}
      aria-labelledby="upgrade-title"
      onClose={onClose}
      onClick={(event) => event.target === ref.current && ref.current.close()} // a click on the dark backdrop
    >
      <div className={styles.content}>
        <button type="button" className={styles.close} onClick={() => ref.current.close()} aria-label="Close">
          ×
        </button>
        <h2 id="upgrade-title" className={`head ${styles.title}`}>
          {heading(account, popup)}
        </h2>
        <p className="sub">{note}</p>
        <div className={styles.plans} style={{ '--plans': offers.length }}>
          {offers.map((plan) => {
            const look = PLAN_LOOKS[plan.id] ?? PLAN_LOOKS.starter;
            return (
              <article key={plan.id} className={styles.plan} style={{ background: look.bg, color: look.ink }}>
                <h3>{plan.name}</h3>
                <p className={styles.price}>
                  ${plan.price} <span>a month</span>
                </p>
                <button type="button" className={styles.choose} disabled={!plan.onSale} style={{ background: look.btn, color: look.btnInk }}>
                  {plan.onSale ? `Choose ${plan.name}` : 'Coming soon'}
                </button>
                <ul>
                  {planLines(plan).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </dialog>
  );
}
