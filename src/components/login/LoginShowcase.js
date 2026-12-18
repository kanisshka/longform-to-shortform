"use client";

import { progressBetween, useDemoClock } from "@/components/landing/useDemoClock";
import styles from "./Login.module.css";

/*
  The right side of the login page: a sample of longshort working on a video, which plays by itself and repeats: stages tick off, the
  waveform fills with the moments it finds, and the moments appear with their scores. It is an example, not a real video.
*/
const TITLE = "How we priced our first product, ep. 42";
const BARS = 72;
// Where on the waveform (a bar number) each found moment sits, and the moments themselves (from the design).
const MOMENTS = [
  { bar: 8, title: "Why free was our most expensive plan", time: "0:34", score: 91 },
  { bar: 22, title: "The email that doubled our price", time: "0:42", score: 88 },
  { bar: 36, title: "Three numbers before you change pricing", time: "0:29", score: 84 },
  { bar: 52, title: "Would I price it this way again?", time: "0:45", score: 79 },
  { bar: 64, title: "Stop copying competitor pricing", time: "0:31", score: 76 },
];
const WORDS = 14212;

// Stage times (ms) inside one loop.
const FETCH_END = 1200;
const TRANSCRIBE_END = 3600;
const FIND_END = 9000;
const REFRAME_END = 11600;
const CAPTION_END = 13400;
const TOTAL = 15000;
const REST = 9400; // what is shown when the visitor wants less motion: the moments found, scores in

// Bars of the waveform: a fixed pattern that looks like speech (no random numbers, so server and browser draw the same).
const HEIGHTS = Array.from({ length: BARS }, (_, i) => 22 + Math.round(Math.abs(Math.sin(i * 1.7) * 38 + Math.sin(i * 0.5) * 22)));

const Check = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    <circle cx="13" cy="13" r="12" fill="#3ecf8e" />
    <path d="M8 13.4l3.6 3.6L18.2 9.6" fill="none" stroke="#100f0e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Active = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    <circle cx="13" cy="13" r="11" fill="none" stroke="#ff5a2c" strokeWidth="2.4" />
    <circle cx="13" cy="13" r="5" fill="#ff5a2c" />
  </svg>
);
const Next = () => (
  <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
    <circle cx="13" cy="13" r="11" fill="none" stroke="#46433d" strokeWidth="2" />
  </svg>
);

export default function LoginShowcase() {
  const { ref, t } = useDemoClock(TOTAL, REST);

  const findShare = progressBetween(t, TRANSCRIBE_END, FIND_END);
  const foundCount = MOMENTS.filter((_, i) => findShare >= (i + 0.6) / MOMENTS.length).length;
  const stages = [
    { label: "Fetched from YouTube", end: FETCH_END, value: () => "done" },
    { label: "Transcribed", end: TRANSCRIBE_END, value: (state) => (state === "waiting" ? "next" : `${Math.round(progressBetween(t, FETCH_END, TRANSCRIBE_END) * WORDS).toLocaleString("en-US")} words`) },
    { label: "Finding moments", end: FIND_END, value: (state) => (state === "waiting" ? "next" : `${Math.round(findShare * 100)}% · ${foundCount} found`) },
    { label: "Reframing to 9:16", end: REFRAME_END, value: (state) => (state === "waiting" ? "next" : state === "done" ? "done" : `${Math.round(progressBetween(t, FIND_END, REFRAME_END) * 100)}%`) },
    { label: "Captions and hook lines", end: CAPTION_END, value: (state) => (state === "waiting" ? "next" : state === "done" ? "done" : `${Math.round(progressBetween(t, REFRAME_END, CAPTION_END) * 100)}%`) },
  ];
  const starts = [0, FETCH_END, TRANSCRIBE_END, FIND_END, REFRAME_END];
  const playhead = progressBetween(t, TRANSCRIBE_END, FIND_END);

  return (
    <div ref={ref} className={styles.showSide} role="img" aria-label="Example: longshort finds the best moments in a long video and scores them, while you sign in.">
      <div className={styles.showInner} aria-hidden="true">
        <p className={styles.eyebrow}>
          <span className={styles.dot} />
          Working on a sample video
        </p>
        <h2 className={styles.showTitle}>We started without you.</h2>
        <p className={styles.showLead}>Your video is analysed on our side, so nothing is lost if you close this tab.</p>

        <div className={styles.workCard}>
          <div className={styles.workHead}>
            <strong>{TITLE}</strong>
            <span className={styles.mono}>YouTube · 1:42:10</span>
          </div>

          <div className={styles.wave}>
            {HEIGHTS.map((height, i) => {
              const momentIndex = MOMENTS.findIndex((moment) => moment.bar === i);
              const lit = momentIndex !== -1 && momentIndex < foundCount;
              const passed = i / BARS <= playhead;
              return <span key={i} className={styles.bar} data-lit={lit} data-passed={passed} style={{ height: lit ? "100%" : `${height}%` }} />;
            })}
            <span className={styles.playhead} style={{ left: `${playhead * 100}%` }} />
          </div>

          <ul className={styles.stages}>
            {stages.map((stage, index) => {
              const state = t >= stage.end ? "done" : t >= starts[index] ? "active" : "waiting";
              return (
                <li key={stage.label} className={styles.stage} data-state={state}>
                  {state === "done" ? <Check /> : state === "active" ? <Active /> : <Next />}
                  <span className={styles.stageName}>{stage.label}</span>
                  <span className={styles.stageValue}>{stage.value(state)}</span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className={styles.found}>Found so far</p>
        <ol className={styles.moments}>
          {MOMENTS.map((moment, i) => {
            const shown = i < foundCount;
            const scored = findShare >= (i + 1.3) / MOMENTS.length || t >= FIND_END;
            return (
              <li key={moment.title} className={styles.moment} data-shown={shown}>
                <span className={styles.number}>{String(i + 1).padStart(2, "0")}</span>
                <span className={styles.momentTitle}>{moment.title}</span>
                <span className={styles.momentTime}>{moment.time}</span>
                <span className={styles.momentScore}>{scored ? `score ${moment.score}` : "scoring…"}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
