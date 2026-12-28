'use client';
import './progress.css';

// Each step, and the percent at which it starts
const STEPS = [
  ['Listening', 0],
  ['Finding moments', 30],
  ['Cutting shorts', 72],
  ['Adding captions', 90],
];

// Takes the place of the heading and link box while a video is processing.
// job: { percent: 0-100, title?: video title, step?: 0-3, note?: text under the current step }
// percent must come from the real pipeline, never from a timer. Pass step if the backend knows it.
export default function Progress({ job, onStop }) {
  const percent = Math.max(0, Math.min(100, Math.round(job.percent) || 0));
  const finished = percent >= 100;
  const current = job.step ?? STEPS.findLastIndex(([, from]) => percent >= from);

  return (
    <section className="cutting" aria-label="Video in progress">
      <header>
        <div>
          <h1 className="title">{finished ? 'Your shorts are ready' : 'Cutting your video'}</h1>
          {job.title && <p className="name lead">{job.title}</p>}
        </div>
        <div className="side">
          <span className="title">{percent}%</span>
          {onStop && !finished && (
            <button type="button" className="link" onClick={onStop}>
              Stop
            </button>
          )}
        </div>
      </header>
      <ol>
        {STEPS.map(([name, from], i) => {
          const state = finished || i < current ? 'done' : i === current ? 'now' : 'next';
          const to = STEPS[i + 1]?.[1] ?? 100;
          const part =
            state === 'done' ? 100 : state === 'now' ? Math.max(0, Math.min(100, ((percent - from) / (to - from)) * 100)) : 0;
          return (
            <li key={name} className={state} aria-current={state === 'now' ? 'step' : undefined}>
              <span className="dot" aria-hidden="true">
                {state === 'done' && (
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 22 22"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M5 11.5l4 4 8-9" />
                  </svg>
                )}
                {state === 'now' && (
                  <svg className="turn" width="52" height="52" viewBox="0 0 52 52">
                    <circle
                      cx="26"
                      cy="26"
                      r="23.5"
                      fill="none"
                      stroke="#ec7652"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray="52 96"
                    />
                  </svg>
                )}
              </span>
              {i < STEPS.length - 1 && (
                <span className="wire" aria-hidden="true">
                  <span style={{ width: part + '%' }} />
                </span>
              )}
              <p>
                {name}
                <small>{state === 'done' ? 'Done' : state === 'now' ? (job.note ?? 'Working on it') : 'Next'}</small>
              </p>
            </li>
          );
        })}
      </ol>
      <p className="spoken" role="status">
        {finished ? 'Your shorts are ready' : STEPS[current][0]}
      </p>
    </section>
  );
}
