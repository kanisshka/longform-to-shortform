"use client";

import { DownloadIcon } from "@/components/icons";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import AutoVideo from "./AutoVideo";
import sample from "./sampleData.json";
import { progressBetween, useDemoClock } from "./useDemoClock";
import styles from "./Landing.module.css";

/*
  "Long video in. Ready-to-post shorts out." The three steps of the product, shown as the real screens (not described):
  1. the Home bar: a link is typed, "Find clips" is pressed, the video appears as a card,
  2. the "Making your shorts" screen with its percentage,
  3. the shorts, as the results page shows them.
  Every picture is worked out from a clock (see useDemoClock.js) and repeats. The video and the shorts are the real sample ones.
*/
const LINK = "youtube.com/watch?v=Q7mH2xT9aLc";

function StepOne() {
  const { ref, t } = useDemoClock(5600, 4000);
  const typed = Math.round(progressBetween(t, 0, 1500) * LINK.length);
  const pressed = t >= 1600 && t < 1900;
  const card = progressBetween(t, 2000, 2500);
  return (
    <div ref={ref} className={styles.flowScreen} role="img" aria-label="Demo: a link is pasted, Find clips is pressed and the video appears.">
      <div className={styles.flowBar} aria-hidden="true">
        <span className={styles.flowUpload}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
          </svg>
          Upload
        </span>
        <span className={styles.flowLink}>
          {t >= 1500 ? LINK : LINK.slice(0, typed)}
          {t < 1600 && <span className={styles.caret} />}
        </span>
        <span className={styles.flowGo} data-pressed={pressed}>
          Find clips
        </span>
      </div>
      <div className={styles.flowVideo} style={{ opacity: card, transform: `translateY(${(1 - card) * 16}px)` }} aria-hidden="true">
        <AutoVideo className={styles.flowVideoPlayer} src={sample.longVideo} poster={sample.longFrame} label="The long sample video" />
        <span className={styles.flowTag}>Ready</span>
        <span className={styles.flowLength}>{formatTime(sample.durationSeconds)}</span>
      </div>
    </div>
  );
}

function StepTwo() {
  const { ref, t } = useDemoClock(4800, 2800);
  const percent = Math.round(progressBetween(t, 300, 3800) * 100);
  return (
    <div ref={ref} className={`${styles.flowScreen} ${styles.flowMaking}`} role="img" aria-label="Demo: a percentage counts up while the shorts are made.">
      <p className={styles.flowMakingTitle}>Making your shorts</p>
      <p className={styles.flowPercent}>
        {percent}
        <span>%</span>
      </p>
      <span className={styles.flowTrack} aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </span>
      <p className={styles.flowNote}>This may take a few minutes.</p>
    </div>
  );
}

function StepThree() {
  const { ref, t } = useDemoClock(5000, 3000);
  return (
    <div ref={ref} className={`${styles.flowScreen} ${styles.flowShorts}`} role="img" aria-label="Demo: the finished shorts, each with a download button.">
      {sample.clips.map((clip, index) => {
        const amount = progressBetween(t, 200 + index * 250, 700 + index * 250);
        return (
          <div key={clip.video} className={styles.flowShort} style={{ opacity: amount, transform: `translateY(${(1 - amount) * 18}px)` }}>
            <span className={styles.flowPicture}>
              <AutoVideo className={styles.flowVideoPlayer} src={clip.video} poster={clip.poster} label={`Short: ${clip.title}`} />
              <span className={styles.flowRank}>{index + 1}</span>
              <span className={styles.flowLength}>{formatTime(clip.end - clip.start)}</span>
            </span>
            <span className={styles.flowShortTitle}>{clip.title}</span>
            <span className={styles.flowDownload} aria-hidden="true">
              <DownloadIcon size={16} />
            </span>
          </div>
        );
      })}
    </div>
  );
}

const STEPS = [
  { title: "Add your video", visual: <StepOne /> },
  { title: "We find the best moments", visual: <StepTwo /> },
  { title: "Get shorts, ready to post", visual: <StepThree /> },
];

export default function HowItWorks() {
  return (
    <section id="how" className={`${styles.section} ${styles.sectionAlt} ${styles.howSection}`}>
      <div className={styles.wrap}>
        <div className={`${styles.sectionHead} ${styles.sectionHeadCenter}`}>
          <h2 className={styles.h2}>Long video in. Ready-to-post shorts out.</h2>
        </div>
        <ol className={styles.flowSteps}>
          {STEPS.map((step, index) => (
            <li key={step.title} className={styles.flowStep}>
              {step.visual}
              <h3 className={styles.flowStepTitle}>
                <span>{index + 1}</span>
                {step.title}
              </h3>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
