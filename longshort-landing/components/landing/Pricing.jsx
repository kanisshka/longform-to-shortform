'use client';
import { useState } from 'react';
import { PLANS } from './content';

export default function Pricing({ actions }) {
  const [year, setYear] = useState(false);
  const monthly = () => setYear(false),
    yearly = () => setYear(true),
    isM = !year,
    isY = year;
  const mBg = year ? 'transparent' : '#f4f3ef',
    mInk = year ? '#fff' : '#111113',
    yBg = year ? '#f4f3ef' : 'transparent',
    yInk = year ? '#111113' : '#fff';
  const plans = PLANS.map((p) => ({
    ...p,
    price: year && p.yearly ? p.yearly : p.price,
    bill: !p.yearly ? 'Free forever' : year ? 'A month, billed yearly' : 'A month',
  }));

  return (
    <section id="pricing" className="wrap sec">
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '20px' }}>
        <h2 className="h2">Pricing</h2>
        <div
          role="group"
          aria-label="Billing"
          style={{ display: 'flex', padding: '4px', borderRadius: '12px', background: '#1d1d21' }}
        >
          <button
            type="button"
            onClick={monthly}
            aria-pressed={isM}
            style={{
              minHeight: '44px',
              padding: '0 18px',
              border: '0',
              borderRadius: '9px',
              background: mBg,
              color: mInk,
              fontSize: '15px',
              fontWeight: '500',
            }}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={yearly}
            aria-pressed={isY}
            style={{
              minHeight: '44px',
              padding: '0 18px',
              border: '0',
              borderRadius: '9px',
              background: yBg,
              color: yInk,
              fontSize: '15px',
              fontWeight: '500',
            }}
          >
            Yearly, save 20%
          </button>
        </div>
      </div>
      <div className="plans" style={{ marginTop: 'clamp(28px, 3vw, 44px)' }}>
        {plans.map((p, i) => (
          <article
            key={i}
            className="plan"
            style={{
              display: 'flex',
              flexDirection: 'column',
              padding: 'clamp(24px, 2.6vw, 38px)',
              background: p.bg,
              color: p.ink,
            }}
          >
            <h3>{p.name}</h3>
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
              {p.price}
            </p>
            <p style={{ marginTop: '10px', fontSize: '15px' }}>{p.bill}</p>
            <button
              type="button"
              onClick={() => actions.onChoosePlan?.(p.name, year ? 'yearly' : 'monthly')}
              style={{
                marginTop: '26px',
                minHeight: '52px',
                border: '0',
                borderRadius: '9px',
                fontWeight: '600',
                fontSize: '16px',
                background: p.btn,
                color: p.btnInk,
              }}
            >
              {p.cta}
            </button>
            <ul style={{ marginTop: '26px', display: 'grid', gap: '10px', fontSize: '16px' }}>
              {p.has.map((x, i) => (
                <li key={i}>{x}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </section>
  );
}
