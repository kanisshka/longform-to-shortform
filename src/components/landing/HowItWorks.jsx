'use client';
import { useState } from 'react';
import { MOMENTS, SHORT, WIDE } from './content';
import { spoken, useMotion } from './useMotion';

export default function HowItWorks() {
  const { beat } = useMotion();
  const [picked, setPicked] = useState(0);
  const m0 = MOMENTS[picked];
  const now = { wide: WIDE[m0.f], short: SHORT[m0.f], at: m0.at, alt: m0.alt };
  const nowCap = spoken(m0.words, { hot: '#ffe14a' }, beat);
  const moments = MOMENTS.map((x, i) => ({
    ...x,
    short: SHORT[x.f],
    on: i === picked,
    pick: () => setPicked(i),
    top: i === picked ? '-4px' : '0',
    h: i === picked ? '14px' : '6px',
  }));

  return (
    <section id="how" className="wrap sec">
      <h2 className="h2" style={{ maxWidth: '13em' }}>
        Long video in. <span className="nb">Ready-to-post</span> shorts out.
      </h2>
      <ol className="how" style={{ marginTop: 'clamp(32px, 4vw, 60px)' }}>
        <li style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              position: 'relative',
              aspectRatio: '16 / 9',
              borderRadius: '8px',
              overflow: 'hidden',
              background: '#1a1a1d',
            }}
          >
            <img src={now.wide} alt={now.alt} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <div
              style={{
                position: 'absolute',
                left: '0',
                right: '0',
                bottom: '0',
                padding: '44px 20px 18px',
                background: 'linear-gradient(transparent, rgba(10,10,12,.72))',
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                fontSize: '14px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>{now.at}</span>
              <div
                style={{
                  position: 'relative',
                  flex: '1',
                  height: '6px',
                  borderRadius: '3px',
                  background: 'rgba(255,255,255,.3)',
                }}
              >
                {moments.map((m, i) => (
                  <span
                    key={i}
                    style={{
                      position: 'absolute',
                      top: m.top,
                      height: m.h,
                      left: m.x,
                      width: '3.4%',
                      borderRadius: '3px',
                      background: m.tint,
                      transition: 'all .25s',
                    }}
                  />
                ))}
              </div>
              <span>52:10</span>
            </div>
          </div>
          <h3>1. Add your video</h3>
        </li>
        <li style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            role="group"
            aria-label="Moments found"
            style={{ flex: '1', display: 'flex', flexDirection: 'column', borderBottom: '1px solid #2a2a2f' }}
          >
            {moments.map((m, i) => (
              <button key={i} type="button" className="mom" onClick={m.pick} aria-pressed={m.on}>
                <img
                  src={m.short}
                  alt=""
                  style={{ flex: 'none', width: '38px', height: '62px', objectFit: 'cover', borderRadius: '4px' }}
                />
                <span style={{ flex: '1', minWidth: '0', lineHeight: '1.3' }}>
                  {m.words}
                  <span
                    style={{
                      display: 'block',
                      marginTop: '3px',
                      fontSize: '14px',
                      color: '#a3a3aa',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {m.at}, {m.len}
                  </span>
                </span>
              </button>
            ))}
          </div>
          <h3>2. We find the best moments</h3>
        </li>
        <li className="short" style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <div
            style={{
              position: 'relative',
              aspectRatio: '9 / 16',
              borderRadius: '12px',
              overflow: 'hidden',
              containerType: 'inline-size',
              background: '#1a1a1d',
            }}
          >
            <img src={now.short} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '7%',
                right: '7%',
                top: '62%',
                textAlign: 'center',
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: '900',
                fontSize: '11.4cqw',
                lineHeight: '1.1',
                textTransform: 'uppercase',
                textShadow: '0 2px 12px rgba(0,0,0,.6)',
              }}
            >
              {nowCap.map((w, i) => (
                <span key={i} style={{ color: w.c }}>
                  {w.t}{' '}
                </span>
              ))}
            </div>
          </div>
          <h3>3. Get shorts</h3>
        </li>
      </ol>
    </section>
  );
}
