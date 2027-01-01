'use client';
import { keptFor, minutesWords, TRIAL } from '@/features/plans/planRules';
import PlanCards from '../PlanCards';
import { EVERY_PLAN } from './content';

// `plans` come from the plans table (features/plans), so a price or a limit changed there shows here.
export default function Pricing({ plans, actions }) {
  const trial = plans.find((plan) => plan.id === TRIAL);
  const paid = plans.filter((plan) => plan.id !== TRIAL);

  return (
    <section id="pricing" className="wrap sec">
      <h2 className="h2">Pricing</h2>
      {trial && (
        <div className="trial">
          <div>
            <h3>Get started free</h3>
            <p>
              No credit card needed. Paste a video link or upload a file, and get up to {trial.shortsPerVideo} shorts.
            </p>
            <p className="small">
              One video, up to {minutesWords(trial.maxVideoMinutes)}. Trial shorts{trial.watermark ? ' carry our logo and' : ''} are
              kept for {keptFor(trial.keepHours)}.
            </p>
          </div>
          <button type="button" className="go" onClick={() => actions.onChoosePlan?.(trial.name)}>
            Start your free trial
          </button>
        </div>
      )}
      <PlanCards
        plans={paid}
        buttonFor={(plan) => ({
          words: `Choose ${plan.name}`,
          onClick: () => actions.onChoosePlan?.(plan.name),
        })}
      />
      <div className="every">
        <h3>Every plan and the trial include</h3>
        <ul>
          {EVERY_PLAN.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
