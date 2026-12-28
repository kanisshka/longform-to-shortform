const STAGES = [
  [0, 'Listening to the video'],
  [30, 'Finding the best moments'],
  [72, 'Cutting the shorts'],
  [90, 'Adding captions'],
];
const FOUND = { 0: 38, 4: 47, 6: 56, 9: 66 }; // frame number: percent at which it turns to colour

// job: { percent?, label? }. percent must come from the real pipeline, never from a timer; leave it out when it is not known.
export default function Progress({ job, onStop }) {
  const known = job.percent != null;
  const percent = known ? Math.max(0, Math.min(100, job.percent)) : 0;
  const stage = job.label ?? STAGES.findLast(([from]) => percent >= from)[1];
  const cells = Array.from({ length: 12 }, (_, i) => ({
    pos: `${(i % 4) * 33.3333}% ${Math.floor(i / 4) * 50}%`,
    f:
      percent >= (FOUND[i] ?? 101)
        ? 'none'
        : percent * 0.12 > i
          ? 'grayscale(1) brightness(.75)'
          : 'grayscale(1) brightness(.32)',
  }));

  return (
    <section aria-label="Video in progress" style={{ marginTop: 'clamp(40px, 4.6vw, 64px)' }}>
      <div
        style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: '4px 24px' }}
      >
        <h2 role="status" className="head">
          {stage}
        </h2>
        <span style={{ display: 'flex', alignItems: 'baseline', gap: '20px' }}>
          {known && (
            <span style={{ fontSize: '24px', fontWeight: '500', fontVariantNumeric: 'tabular-nums' }}>{Math.round(percent)}%</span>
          )}
          {onStop && (
            <button type="button" className="link" onClick={onStop} style={{ fontSize: '15px' }}>
              Stop
            </button>
          )}
        </span>
      </div>
      <div
        className="cells"
        aria-hidden="true"
        style={{ marginTop: '14px', display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: '6px' }}
      >
        {cells.map((c, i) => (
          <div
            key={i}
            className="cell"
            style={{ backgroundImage: 'url(/longshort/reel-frames.webp)', backgroundPosition: c.pos, filter: c.f }}
          />
        ))}
      </div>
      <p className="sub" style={{ marginTop: '14px' }}>
        Frames turn to colour as we find moments worth posting.
      </p>
    </section>
  );
}
