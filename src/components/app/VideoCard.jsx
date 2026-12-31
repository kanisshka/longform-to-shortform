'use client';
import { useState } from 'react';
import Link from 'next/link';
import { clock } from './format';
import Icon from './Icon';

/*
  One long video as a card: its cover (never played), its name and how many shorts came out of it. The card opens those
  shorts. The shape of project is in features/dashboard/listVideos.js.
*/
export default function VideoCard({ project: p, onDelete }) {
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const count = p.shortCount && `${p.shortCount} ${p.shortCount === 1 ? 'short' : 'shorts'}${p.working ? ' so far' : ''}`;

  const remove = async () => {
    setAsking(false);
    setDeleting(true);
    setError('');
    try {
      await onDelete?.(p.id);
    } catch (e) {
      setError(e?.message || 'We couldn’t delete this video. Try again.');
    }
    setDeleting(false);
  };

  return (
    <li className="video">
      <div style={{ position: 'relative' }}>
        <Link href={p.href}>
          <span className="wide">
            <img className="fill" src={p.image} alt="" loading="lazy" decoding="async" />
            {p.duration && <span className="tag">{clock(p.duration)}</span>}
          </span>
          <span className="name">{p.title}</span>
          <span className="sub about">
            {count ? `${count}, added ${p.added}.` : `Added ${p.added}.`}
            {p.deletesIn && ` Deletes in ${p.deletesIn}.`}
          </span>
          {!p.shortCount && (
            <span className="alert about">{p.problem ?? 'No shorts came out of this video. Videos where someone talks work best.'}</span>
          )}
        </Link>
        <button type="button" className="bin" onClick={() => setAsking(true)} disabled={deleting} aria-label={`Delete ${p.title}`}>
          <Icon size={18}>
            <path d="M3.5 5.5h13M8 5.5V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v1.5M5.5 5.5l.7 10a1.5 1.5 0 0 0 1.5 1.4h4.6a1.5 1.5 0 0 0 1.5-1.4l.7-10M8.5 8.8v4.8M11.5 8.8v4.8" />
          </Icon>
        </button>
        {asking && (
          <div className="confirm" onKeyDown={(e) => e.key === 'Escape' && setAsking(false)}>
            <p>Delete this video and its shorts?</p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="second" onClick={() => setAsking(false)} autoFocus>
                Keep
              </button>
              <button type="button" className="second" onClick={remove} style={{ color: '#ffb4a0' }}>
                Delete
              </button>
            </div>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="alert" style={{ marginTop: 6 }}>
          {error}
        </p>
      )}
    </li>
  );
}
