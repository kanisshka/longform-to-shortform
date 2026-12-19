"use client";

import { formatTime } from "@/features/viral-clip-detection/formatTime";
import AutoVideo from "./AutoVideo";
import { progressBetween, useDemoClock } from "./useDemoClock";
import styles from "./Landing.module.css";

/*
  The sample under the headline, as a story in one loop: a long video, one click on "Find my clips", a scan across the video that marks
  the moments it picked, and the shorts appearing one after another. It runs fast on purpose, as soon as it scrolls into view: the product does the same work in one click. The video, the shorts, their scores, titles and hooks are the real
  ones from sampleData.json (made from a real job, see public/sample/).
  Everything on the screen is worked out from the clock `t` (ms in the loop), like the other demos: see useDemoClock.js.
  For visitors who asked for less motion nothing moves: they see the finished picture (shorts in place, moments marked).
*/
const TOTAL = 4200;
const REST = 2200; // the finished picture shown when nothing should move

const CURSOR_IN = [0, 150]; // the pointer travels to the button
const PRESS = [150, 250]; // and presses it
const SCAN = [250, 900]; // the scan sweeps over the video
const FIRST_SHORT = 900; // the first short appears, the others follow
const SHORT_EVERY = 130;
const SHORT_POP = 200;
const FADE = [3700, 4000]; // everything fades before the loop starts again
const MIN_MARK_WIDTH = 4.5; // a marked moment is never thinner than this (percent of the video's length)

const lerp = (from, to, amount) => from + (to - from) * amount;

const Pointer = () => (
  <svg width="22" height="26" viewBox="0 0 22 26" aria-hidden="true">
    <path d="M3 2l15 11-6.5 1.2 3.8 7.3-3 1.5-3.8-7.4L3 20z" fill="#ececE8" stroke="#141413" strokeWidth="1.6" strokeLinejoin="round" />
  </svg>
);

export default function OneClickSample({ sample }) {
  const { ref, t } = useDemoClock(TOTAL, REST);
  const total = sample.durationSeconds;
  const scan = progressBetween(t, SCAN[0], SCAN[1]);
  const fade = progressBetween(t, FADE[0], FADE[1]);
  const shown = 1 - fade;
  const pointer = progressBetween(t, CURSOR_IN[0], CURSOR_IN[1]);
  const pressed = t >= PRESS[0] && t < PRESS[1];
  const scanning = t >= SCAN[0] && scan < 1;
  const shortAmounts = sample.clips.map((_, index) => progressBetween(t, FIRST_SHORT + index * SHORT_EVERY, FIRST_SHORT + index * SHORT_EVERY + SHORT_POP));
  const allDone = shortAmounts.every((amount) => amount >= 1);

  let status = "Your long video, ready to go";
  if (scanning) status = scan < 0.34 ? "Listening to every word" : scan < 0.7 ? "Finding the strongest moments" : "Cutting your shorts";
  else if (t >= SCAN[1] && !allDone) status = "Cutting your shorts";
  else if (allDone) status = `${sample.clips.length} shorts ready. That was one click.`;

  const buttonText = allDone ? "Done" : "Find my clips";

  const marks = sample.clips.map((clip) => {
    const width = Math.max(((clip.end - clip.start) / total) * 100, MIN_MARK_WIDTH);
    const left = Math.min((clip.start / total) * 100, 100 - width);
    return { left, width, time: formatTime(clip.start) };
  });

  return (
    <div ref={ref} className={styles.pic} role="img" aria-label={`Demo: one click on Find my clips turns the ${formatTime(total)} video into ${sample.clips.length} shorts.`}>
      <div className={styles.longColumn}>
        <div className={styles.bigFrame}>
          <AutoVideo className={styles.clipVideo} src={sample.longVideo} poster={sample.longFrame} label="The full sample video" />
          <div className={styles.scanTrail} style={{ width: `${scan * 100}%`, opacity: shown * (scan > 0 && scan < 1 ? 1 : 0) }} aria-hidden="true" />
          <div className={styles.scanLine} style={{ left: `${scan * 100}%`, opacity: shown * (scan > 0 && scan < 1 ? 1 : 0) }} aria-hidden="true" />
          {marks.map((mark) => (
            <div key={mark.left} className={styles.cutMark} style={{ left: `${mark.left}%`, width: `${mark.width}%`, opacity: shown * (scan * 100 >= mark.left ? 1 : 0) }} aria-hidden="true">
              <span className={styles.cutTag}>{mark.time}</span>
            </div>
          ))}
          <span className={styles.duration}>Full video · {formatTime(total)}</span>
        </div>

        <div className={styles.controls}>
          <div className={styles.buttonWrap}>
            <span className={styles.oneClickButton} data-pressed={pressed} data-done={allDone}>
              {buttonText}
            </span>
            <span
              className={styles.pointer}
              style={{ transform: `translate(${lerp(110, 12, pointer)}px, ${lerp(70, 14, pointer)}px) scale(${pressed ? 0.9 : 1})`, opacity: t >= CURSOR_IN[0] && t < 1100 ? pointer : 0 }}
              aria-hidden="true"
            >
              <Pointer />
            </span>
          </div>
          <span className={styles.status} style={{ opacity: Math.max(shown, 0.001) }}>
            {status}
          </span>
        </div>
      </div>

      <div className={styles.clips}>
        {sample.clips.map((clip, index) => {
          const amount = shortAmounts[index] * shown;
          const score = Math.round(clip.score * Math.min(shortAmounts[index] * 1.4, 1));
          return (
            <div key={clip.video} className={styles.clipColumn}>
              <div className={styles.ghost} aria-hidden="true">
                <span>Short {index + 1}</span>
              </div>
              <div className={styles.clipCard} style={{ opacity: amount, transform: `translateY(${(1 - amount) * 18}px) scale(${0.96 + 0.04 * amount})` }}>
                <div className={styles.clipPicture}>
                  <AutoVideo className={styles.clipVideo} src={clip.video} poster={clip.poster} label={`Short: ${clip.title}`} />
                </div>
                <div className={styles.clipInfo}>
                  <div className={styles.scoreRow}>
                    <span className={styles.scoreBadge}>{score}</span>
                    <span className={styles.scoreWord}>{clip.label}</span>
                  </div>
                  <div className={styles.clipTitle}>{clip.title}</div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
