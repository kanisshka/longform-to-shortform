import { clock, TINTS } from './format';

// The long video at one moment (`at`, in seconds), with a mark on its timeline for every short.
export function WideShot({ src, alt, at, duration, shorts, pickedId }) {
  return (
    <div className="wide">
      <img className="fill" src={src} alt={alt} decoding="async" />
      <div className="bar" aria-hidden="true">
        <span>{clock(at)}</span>
        <div className="track">
          {shorts.map((s, i) => (
            <span
              key={s.id}
              className="mark"
              style={{
                top: s.id === pickedId ? '-4px' : '0',
                height: s.id === pickedId ? '13px' : '5px',
                left: Math.min(96, (s.start / duration) * 96) + '%',
                background: TINTS[i % TINTS.length],
              }}
            />
          ))}
        </div>
        <span>{clock(duration)}</span>
      </div>
    </div>
  );
}

// One vertical short as a button. `words` are drawn over the picture.
export function ShortCard({ src, label, on, onPick, words, picStyle, wordsStyle }) {
  return (
    <button type="button" className="short" onClick={onPick} aria-pressed={on} aria-label={label}>
      <span className="pic">
        <img className="fill" src={src} alt="" loading="lazy" decoding="async" style={picStyle} />
        {words.length > 0 && (
          <span className="words" aria-hidden="true" style={wordsStyle}>
            {words.map((w, i) => (
              <span key={i} style={{ color: w.c }}>
                {w.t}{' '}
              </span>
            ))}
          </span>
        )}
      </span>
    </button>
  );
}
