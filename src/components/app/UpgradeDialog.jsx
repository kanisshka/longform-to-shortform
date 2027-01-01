'use client';
import { useEffect, useState } from 'react';
import { useModal } from '@/components/clip-detection/useModal';
import PlanCards from '@/components/PlanCards';
import { keptFor, minutesWords, usedUp } from '@/features/plans/planRules';
import styles from './UpgradeDialog.module.css';

function heading(account, { reason, byItself, welcome, chosen }) {
  if (chosen) return `You’re on ${account.plan.name} now`;
  if (welcome) return 'Your free trial is ready';
  if (reason) return 'Upgrade to keep going';
  if (!byItself && !usedUp(account)) return 'Upgrade your plan';
  return account.videosLeft === 0 ? 'You’ve used your free trial' : 'You’ve used all your minutes for this month';
}

// What the free trial gives, in one sentence, from the plan's own numbers.
const trialWords = ({ maxVideoMinutes, shortsPerVideo, keepHours }) =>
  `One video up to ${minutesWords(maxVideoMinutes)}, up to ${shortsPerVideo} shorts, kept for ${keptFor(keepHours)}.`;

// The pop-up with the plans a person can move up to. The plans and their words are the pricing page's own.
export default function UpgradeDialog({ account, offers, testing, popup, onChoose, onClose }) {
  const ref = useModal();
  const first = popup.welcome ? trialWords(account.plan) : popup.chosen ? 'Your new limits apply from the next video.' : popup.reason ?? 'Pick a plan to keep making shorts.';
  const note = [first, testing && 'Testing: nothing is charged.'].filter(Boolean).join(' ');
  const [switching, setSwitching] = useState(null);
  const [problem, setProblem] = useState('');

  async function choose(plan) {
    setSwitching(plan.id);
    setProblem('');
    try {
      await onChoose(plan.id);
    } catch (error) {
      setProblem(error.message);
    }
    setSwitching(null);
  }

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
        {problem && <p className="sub" role="alert" ref={(line) => line?.scrollIntoView({ block: 'nearest' })}>{problem}</p>}
        <PlanCards
          plans={offers}
          buttonFor={(plan) => {
            const current = plan.id === account.plan.id;
            return {
              words: current ? '✓ Your plan' : switching === plan.id ? 'Switching…' : `Choose ${plan.name}`,
              disabled: current || Boolean(switching),
              onClick: () => choose(plan),
            };
          }}
        />
      </div>
    </dialog>
  );
}
