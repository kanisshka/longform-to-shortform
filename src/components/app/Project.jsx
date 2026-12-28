'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { clock, litWords, runs } from './format';
import { ShortCard, WideShot } from './Shorts';
import { useBeat } from './useBeat';

/*
  One long video beside its shorts. The shape of project is in features/dashboard/listVideos.js (and HANDOFF-APP.md).
  href: the video's own page. problem: why it has no shorts.
*/
export default function Project({ project: p, onDelete, onDownload, onViewAll }) {
  const beat = useBeat(p.shorts.some((s) => s.caption));
  const [pickedId, setPickedId] = useState(null);
  const [asking, setAsking] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const now = p.shorts.find((s) => s.id === pickedId) ?? p.shorts[0];
  const count = p.shorts.length + (p.shorts.length === 1 ? ' short' : ' shorts');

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
    } catch (e) {
      setError(e?.message || 'We couldn’t delete this video. Try again.');
    }
  };
  const download = async () => {
    setError('');
    setDone('load');
    try {
      await onDownload?.(now, p);
    } catch (e) {
      setError(e?.message || 'The download didn’t start. Try again.');
    }
    setDone('');
  };

  return (
    <section aria-label={p.title} className="block">
      <div
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: '8px 32px' }}
      >
        <div style={{ minWidth: '0' }}>
          <h2 className="head">{p.title}</h2>
          <p className="sub" style={{ marginTop: '4px' }}>
            {p.duration ? `${count} from ${clock(p.duration)}, added ${p.added}.` : `Added ${p.added}.`}
            {p.deletesIn && ` Deletes in ${p.deletesIn}.`}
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
              {p.href && (
                <Link className="link" href={p.href}>
                  Open
                </Link>
              )}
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
          <div className={p.shorts.length > 5 ? 'row many' : p.shorts.length === 1 ? 'row solo' : 'row'}>
            <WideShot
              src={now.frame ?? p.image}
              alt={now.alt ?? `Frame from ${p.title}`}
              at={now.start}
              duration={p.duration}
              shorts={p.shorts}
              pickedId={now.id}
            />
            {p.shorts.map((s) => {
              const on = s === now;
              return (
                <ShortCard
                  key={s.id}
                  src={s.image}
                  small={s.small}
                  label={`Short at ${clock(s.start)}: ${s.title}`}
                  on={on}
                  onPick={() => {
                    setPickedId(s.id);
                    setError('');
                  }}
                  words={s.caption ? litWords(s.caption, on ? beat % (s.caption.split(' ').length + 2) : -1) : []}
                >
                  <span className="meta">
                    <span>{clock(s.start)}</span>
                    <span>{s.score}</span>
                  </span>
                </ShortCard>
              );
            })}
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
              <span className="sub" style={{ display: 'block', marginTop: '3px', letterSpacing: '0' }}>
                Starts at {clock(now.start)}, runs {runs(now.length)}
              </span>
              {error && (
                <span role="alert" className="alert" style={{ display: 'block', marginTop: 6 }}>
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
          {p.problem ?? 'No shorts came out of this video. Videos where someone talks work best.'}
          {error && (
            <span role="alert" className="alert" style={{ display: 'block', marginTop: 6 }}>
              {error}
            </span>
          )}
        </p>
      )}
    </section>
  );
}
