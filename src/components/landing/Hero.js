import { formatTime } from "@/features/viral-clip-detection/formatTime";
import AutoVideo from "./AutoVideo";
import sample from "./sampleData.json";
import VideoStart from "./VideoStart";
import styles from "./Landing.module.css";

/*
  The sample under the headline is real: a talk run through longshort. The three shorts, their scores and titles, and the waveform
  of the long video (with the shorts' places on it) all come from sampleData.json, made from the real job (see public/sample/).
  Nothing is worked out when a visitor opens the page.
*/
const MIN_PICK_WIDTH = 2.6; // a short is a few seconds in a long video; its marker is never thinner than this (percent of the width)

function Clip({ clip }) {
  return (
    <div className={styles.clipColumn}>
      <div className={styles.clipCard}>
        <div className={styles.clipPicture}>
          <AutoVideo className={styles.clipVideo} src={clip.video} poster={clip.poster} label={`Short: ${clip.title}`} />
        </div>
        <div className={styles.clipInfo}>
          <div className={styles.scoreRow}>
            <span className={styles.scoreBadge}>{clip.score}</span>
            <span className={styles.scoreWord}>{clip.label}</span>
          </div>
          <div className={styles.clipTitle}>{clip.title}</div>
        </div>
      </div>
      <div className={styles.stem} aria-hidden="true" />
    </div>
  );
}

const total = sample.durationSeconds;
const picks = sample.clips.map((clip) => {
  const left = (clip.start / total) * 100;
  const width = Math.max(((clip.end - clip.start) / total) * 100, MIN_PICK_WIDTH);
  return { left: Math.min(left, 100 - width), width };
});
const bars = sample.bars.map((height, index) => {
  const at = ((index + 0.5) / sample.bars.length) * 100;
  return { height, on: picks.some(({ left, width }) => at >= left && at <= left + width) };
});

export default function Hero() {
  const { credit } = sample;
  return (
    <section className={styles.hero}>
      <div className={styles.wrap}>
        <div className={styles.heroText}>
          <h1 className={styles.heroTitle}>
            Find the <span className={styles.narrow}>shorts</span> hiding in your <span className={styles.wide}>long</span> videos.
          </h1>
          <p className={styles.heroLead}>
            Paste a link or upload a recording. longshort picks the moments with the strongest openings, scores each one, writes the hook and
            reframes it to 9:16 with word-by-word captions.
          </p>
          <div className={styles.linkBox} id="start-here">
            <VideoStart id="hero-link" />
          </div>
        </div>

        <div className={styles.sample}>
          <div className={styles.pic}>
            <div className={styles.bigFrame}>
              {/* eslint-disable-next-line @next/next/no-img-element -- a fixed picture of the sample talk */}
              <img className={styles.bigImage} src={sample.longFrame} alt="A frame from the long sample video: the speaker at a lectern." />
              <span className={styles.duration}>Sample talk · {formatTime(total)}</span>
            </div>

            <div className={styles.clips}>
              {sample.clips.map((clip) => (
                <Clip key={clip.video} clip={clip} />
              ))}
            </div>
          </div>

          <div className={styles.timeline}>
            <div className={styles.waveform}>
              {picks.map(({ left, width }) => (
                <div key={left} className={styles.pick} style={{ left: `${left}%`, width: `${width}%` }} aria-hidden="true" />
              ))}
              <div className={styles.bars} aria-hidden="true">
                {bars.map((bar, index) => (
                  <div key={index} className={styles.bar} data-on={bar.on} style={{ height: `${bar.height}%` }} />
                ))}
              </div>
            </div>
            <div className={styles.times}>
              {[0, 0.25, 0.5, 0.75, 1].map((share) => (
                <span key={share}>{formatTime(total * share)}</span>
              ))}
            </div>
          </div>

          <p className={styles.sampleNote}>
            A real example: “{credit.talk}” by {credit.speaker}, {credit.event}, via{" "}
            <a href={credit.url} target="_blank" rel="noreferrer">
              {credit.source}
            </a>
            . License: [to be confirmed before launch]. Scores are the ones longshort gave.
          </p>
        </div>
      </div>
    </section>
  );
}
