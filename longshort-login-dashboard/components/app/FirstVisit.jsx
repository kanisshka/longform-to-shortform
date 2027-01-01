'use client';
import { useState } from 'react';
import { FirstStartBox } from './StartBox';
import { clock, TINTS } from './format';
import { EXAMPLE } from './sample';
import { useBeat } from './useBeat';

// Shown while the person has no videos. returning: they had some before.
export default function FirstVisit({ returning, freeLeft, onLink, onUpload, onUndo }) {
  const beat = useBeat();
  const [picked, setPicked] = useState(null); // null: the example plays by itself
  const n = picked ?? Math.floor(beat / 8) % EXAMPLE.shorts.length;
  const now = EXAMPLE.shorts[n];
  const line = returning
    ? 'Your page is clear. Add a long video to start again.'
    : freeLeft > 0
      ? `You have ${freeLeft} free ${freeLeft === 1 ? 'video' : 'videos'} this month.`
      : null;
  const shorts = EXAMPLE.shorts.map((x, i) => {
    const on = i === n;
    return {
      src: x.image,
      tint: TINTS[i % TINTS.length],
      x: (x.start / EXAMPLE.duration) * 96 + '%',
      on,
      top: on ? '-4px' : '0',
      h: on ? '13px' : '5px',
      f: on ? 'none' : 'grayscale(1) brightness(.45)',
      op: on ? 1 : 0,
      label: 'Example short: ' + x.caption,
      pick: () => setPicked(i),
      words: x.caption.split(' ').map((t, j) => ({ t, c: on && j === beat % 8 ? '#ffe14a' : '#fff' })),
    };
  });

  return (
    <>
      <section>
        <h1
          style={{
            fontSize: 'clamp(30px, 3.1vw, 44px)',
            lineHeight: '1.06',
            fontWeight: '500',
            fontStretch: '108%',
            letterSpacing: '-.035em',
            textWrap: 'balance',
          }}
        >
          {returning ? 'Hey there. What are we cutting today?' : 'Welcome. Let’s cut your first video.'}
        </h1>
        {line && <p style={{ marginTop: '12px', fontSize: '17px', color: '#b9b9bf' }}>{line}</p>}
        <FirstStartBox busy={false} onLink={onLink} onUpload={onUpload} />
        {onUndo && (
          <button type="button" className="link" onClick={onUndo} style={{ marginTop: '8px', fontSize: '15px' }}>
            Bring back the deleted video
          </button>
        )}
      </section>
      <section style={{ marginTop: 'clamp(44px, 5vw, 72px)' }}>
        <h2 style={{ fontSize: '24px', lineHeight: '1.25', fontWeight: '500', letterSpacing: '-.018em' }}>
          What you’ll get back
        </h2>
        <p style={{ marginTop: '4px', fontSize: '15px', color: '#a3a3aa' }}>
          An example. One long video goes in, and the best moments come out as captioned shorts.
        </p>
        <div className="row" style={{ marginTop: '20px', alignItems: 'flex-start' }}>
          <div
            className="wide"
            style={{
              flex: '1.7778 1 0',
              minWidth: '0',
              position: 'relative',
              aspectRatio: '16 / 9',
              borderRadius: '9px',
              overflow: 'hidden',
              background: '#1a1a1d',
            }}
          >
            <img src={now.frame} alt={now.alt} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '0',
                right: '0',
                bottom: '0',
                padding: '40px 16px 15px',
                background: 'linear-gradient(transparent, rgba(10,10,12,.74))',
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                fontSize: '14px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              <span>{clock(now.start)}</span>
              <div
                style={{
                  position: 'relative',
                  flex: '1',
                  height: '5px',
                  borderRadius: '3px',
                  background: 'rgba(255,255,255,.3)',
                }}
              >
                {shorts.map((s, i) => (
                  <span
                    key={i}
                    style={{
                      position: 'absolute',
                      top: s.top,
                      height: s.h,
                      left: s.x,
                      width: '4%',
                      borderRadius: '3px',
                      background: s.tint,
                      transition: 'all .25s',
                    }}
                  />
                ))}
              </div>
              <span>{clock(EXAMPLE.duration)}</span>
            </div>
          </div>
          {shorts.map((s, i) => (
            <button
              key={i}
              type="button"
              className="short"
              onClick={s.pick}
              aria-pressed={s.on}
              aria-label={s.label}
              style={{ flex: '.5625 1 0', minWidth: '0' }}
            >
              <span
                className="pic flat"
                style={{
                  display: 'block',
                  position: 'relative',
                  aspectRatio: '9 / 16',
                  borderRadius: '9px',
                  overflow: 'hidden',
                  containerType: 'inline-size',
                  background: '#1a1a1d',
                }}
              >
                <img
                  src={s.src}
                  alt=""
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    filter: s.f,
                    transition: 'filter .6s',
                  }}
                />
                <span
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: '5%',
                    right: '5%',
                    top: '62%',
                    textAlign: 'center',
                    fontFamily: 'Montserrat, sans-serif',
                    fontWeight: '900',
                    fontSize: '12cqw',
                    lineHeight: '1.1',
                    letterSpacing: '-.02em',
                    textTransform: 'uppercase',
                    textShadow: '0 1px 10px rgba(0,0,0,.7)',
                    opacity: s.op,
                    transition: 'opacity .4s',
                  }}
                >
                  {s.words.map((w, i) => (
                    <span key={i} style={{ color: w.c }}>
                      {w.t}{' '}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </>
  );
}
