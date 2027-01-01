'use client';
import { useEffect, useRef, useState } from 'react';
import { clock, runs, TINTS } from './format';
import { useBeat } from './useBeat';

// One long video beside its shorts. The shape of project is described in HANDOFF-APP.md.
export default function Project({ project: p, onDelete, onDownload, onViewAll }) {
  const beat = useBeat();
  const [pickedId, setPickedId] = useState(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const now = p.shorts.find((s) => s.id === pickedId) ?? p.shorts[0];
  const count = p.shorts.length + (p.shorts.length === 1 ? ' short' : ' shorts');
  const shorts = p.shorts.map((s, i) => {
    const on = s === now,
      words = s.caption ? s.caption.split(' ') : [],
      lit = on ? beat % (words.length + 2) : -1;
    return {
      id: s.id,
      src: s.image,
      score: s.score,
      at: clock(s.start),
      on,
      tint: TINTS[i % TINTS.length],
      x: Math.min(96, (s.start / p.duration) * 96) + '%',
      top: on ? '-4px' : '0',
      h: on ? '13px' : '5px',
      label: `Short at ${clock(s.start)}: ${s.title}`,
      pick: () => {
        setPickedId(s.id);
        setError('');
      },
      words: words.map((t, j) => ({ t, c: j === lit ? '#ffe14a' : '#fff' })),
    };
  });

  const copy = async () => {
    setError('');
    try {
      await navigator.clipboard.writeText(now.title);
    } catch {
      return setError('Your browser blocked copying. Select the title and copy it by hand.');
    }
    setDone('copy');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(''), 1800);
  };
  const remove = async () => {
    setAsking(false);
    setError('');
    try {
      await onDelete?.(p.id);
    } catch {
      setError('We couldn’t delete this video. Try again.');
    }
  };
  const download = async () => {
    setError('');
    setDone('load');
    try {
      await onDownload?.(now, p);
    } catch {
      setError('The download didn’t start. Try again.');
    }
    setDone('');
  };

  return (
    <section aria-label={p.title} style={{ marginTop: 'clamp(44px, 5vw, 72px)' }}>
      <div
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px 32px' }}
      >
        <div style={{ minWidth: '0' }}>
          <h2 style={{ fontSize: '24px', lineHeight: '1.25', fontWeight: '500', letterSpacing: '-.018em' }}>{p.title}</h2>
          <p style={{ marginTop: '4px', fontSize: '15px', color: '#a3a3aa' }}>
            {count} from {clock(p.duration)}, added {p.added}.{p.deletesIn && ` Deletes in ${p.deletesIn}.`}
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '20px', fontSize: '15px' }}>
          {asking ? (
            <>
              <span>Delete this video and its shorts?</span>
              <button type="button" className="link" onClick={remove} style={{ color: '#ffb4a0' }}>
                Delete
              </button>
              <button type="button" className="link" onClick={() => setAsking(false)}>
                Keep
              </button>
            </>
          ) : (
            <>
              <button type="button" className="link" onClick={() => setAsking(true)}>
                Delete
              </button>
              {onViewAll && (
                <button type="button" className="link" onClick={onViewAll}>
                  View all clips
                </button>
              )}
            </>
          )}
        </div>
      </div>
      {now ? (
        <>
          <div
            className={shorts.length > 5 ? 'row many' : shorts.length === 1 ? 'row solo' : 'row'}
            style={{ marginTop: '20px', alignItems: 'flex-start' }}
          >
            <div className="wide" style={{ flex: '1.7778 1 0', minWidth: '0' }}>
              <div
                style={{
                  position: 'relative',
                  aspectRatio: '16 / 9',
                  borderRadius: '9px',
                  overflow: 'hidden',
                  background: '#1a1a1d',
                }}
              >
                <img
                  src={now.frame ?? p.image}
                  alt={now.alt ?? `Frame from ${p.title}`}
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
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
                    {shorts.map((s) => (
                      <span
                        key={s.id}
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
                  <span>{clock(p.duration)}</span>
                </div>
              </div>
            </div>
            {shorts.map((s) => (
              <button
                key={s.id}
                type="button"
                className="short"
                onClick={s.pick}
                aria-pressed={s.on}
                aria-label={s.label}
                style={{ flex: '.5625 1 0', minWidth: '0' }}
              >
                <span
                  className="pic"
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
                  <img src={s.src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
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
                    }}
                  >
                    {s.words.map((w, i) => (
                      <span key={i} style={{ color: w.c }}>
                        {w.t}{' '}
                      </span>
                    ))}
                  </span>
                </span>
                <span
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: '6px',
                    marginTop: '9px',
                    fontSize: '14px',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  <span>{s.at}</span>
                  <span style={{ color: '#a3a3aa' }}>{s.score}</span>
                </span>
              </button>
            ))}
          </div>
          <div
            style={{
              marginTop: '20px',
              padding: '16px 0',
              borderTop: '1px solid #2a2a2f',
              borderBottom: '1px solid #2a2a2f',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '14px 32px',
            }}
          >
            <p style={{ flex: '1 1 260px', minWidth: '0', fontSize: '19px', lineHeight: '1.3', letterSpacing: '-.01em' }}>
              {now.title}
              <span style={{ display: 'block', marginTop: '3px', fontSize: '15px', letterSpacing: '0', color: '#a3a3aa' }}>
                Starts at {clock(now.start)}, runs {runs(now.length)}
              </span>
              {error && (
                <span role="alert" style={{ display: 'block', marginTop: 6, fontSize: 15, color: '#ffb4a0' }}>
                  {error}
                </span>
              )}
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="second" onClick={copy} style={{ minHeight: '46px', padding: '0 18px' }}>
                {done === 'copy' ? 'Copied' : 'Copy title'}
              </button>
              <button
                type="button"
                className="main"
                onClick={download}
                disabled={done === 'load'}
                style={{ minHeight: '46px', padding: '0 20px' }}
              >
                {done === 'load' ? 'Preparing' : 'Download'}
              </button>
            </div>
          </div>
        </>
      ) : (
        <p style={{ marginTop: 20, color: '#b9b9bf' }}>
          No shorts came out of this video. Videos where someone talks work best.
          {error && (
            <span role="alert" style={{ display: 'block', marginTop: 6, fontSize: 15, color: '#ffb4a0' }}>
              {error}
            </span>
          )}
        </p>
      )}
    </section>
  );
}
