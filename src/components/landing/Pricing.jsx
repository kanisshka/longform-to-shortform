'use client';
import { minutesWords, TRIAL } from '@/features/plans/planRules';
import { EVERY_PLAN, PLAN_LOOKS } from './content';

const keptFor = (hours) => (hours > 48 ? `${Math.round(hours / 24)} days` : `${hours} hours`);

// What a paid plan's card says, from the plan's own numbers.
function cardLines(plan) {
  const [each, what] = plan.maxVideoMinutes >= 60 ? [60, 'one-hour videos'] : [20, 'videos of 20 minutes'];
  return [
    plan.minutesPerMonth && `${plan.minutesPerMonth} minutes of long video a month`,
    plan.minutesPerMonth && `That’s about ${Math.floor(plan.minutesPerMonth / each)} ${what}`,
    `Videos up to ${minutesWords(plan.maxVideoMinutes)}`,
    plan.shortsText,
    plan.watermark ? 'Our logo on your shorts' : 'No logo on your shorts',
    `Kept for ${keptFor(plan.keepHours)}`,
  ].filter(Boolean);
}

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
      <div className="plans" style={{ marginTop: '16px' }}>
        {paid.map((plan) => {
          const look = PLAN_LOOKS[plan.id] ?? PLAN_LOOKS.starter;
          return (
            <article
              key={plan.id}
              className="plan"
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: 'clamp(24px, 2.6vw, 38px)',
                background: look.bg,
                color: look.ink,
              }}
            >
              <h3>{plan.name}</h3>
              <p
                style={{
                  marginTop: '26px',
                  fontSize: '72px',
                  lineHeight: '.95',
                  fontWeight: '500',
                  fontStretch: '108%',
                  letterSpacing: '-.05em',
                }}
              >
                ${plan.price}
              </p>
              <p style={{ marginTop: '10px', fontSize: '15px' }}>A month</p>
              <button
                type="button"
                className="choose"
                disabled={!plan.onSale}
                onClick={() => actions.onChoosePlan?.(plan.name)}
                style={{ background: look.btn, color: look.btnInk }}
              >
                {plan.onSale ? `Choose ${plan.name}` : 'Coming soon'}
              </button>
              <ul style={{ marginTop: '26px', display: 'grid', gap: '10px', fontSize: '16px' }}>
                {cardLines(plan).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>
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
