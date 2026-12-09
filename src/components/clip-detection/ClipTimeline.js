import { formatTime } from "@/features/viral-clip-detection/formatTime";
import { getBandPosition, getViralColor } from "./clipDisplay";
import styles from "./ClipTimeline.module.css";

/*
  A strip as long as the whole video, with a coloured band where each top clip is.
  The band's colour shows the clip's viral score (0 to 100) (and the score is written on it).
  Clicking a band plays the video from that clip.

  A short clip in a long video gets a band that is wider than its real length (so the score fits),
  so two clips close together can overlap. The better clip is layered on top (`--layer`).
*/
export default function ClipTimeline({ clips, durationSeconds, onPlayClip }) {
  return (
    <div className={styles.timeline}>
      <div className={styles.track} role="group" aria-label="Top clips along the video. Choose one to play it.">
        {clips.map((clip) => {
          const description = `Clip ${clip.position}: ${clip.title}, ${formatTime(clip.start)} to ${formatTime(clip.end)}, viral score ${clip.viral.score} out of 100`;
          return (
            <button
              key={clip.rank}
              className={styles.band}
              style={{
                ...getBandPosition(clip, durationSeconds),
                "--layer": clips.length - clip.position, // position 1 (the best clip) is on top
                backgroundColor: getViralColor(clip.viral.score),
              }}
              type="button"
              onClick={() => onPlayClip(clip)}
              aria-label={description}
              title={description}
            >
              {clip.viral.score}
            </button>
          );
        })}
      </div>

      {/* The strip's start and end. Screen readers get the video's length from the player. */}
      <div className={styles.scale} aria-hidden="true">
        <span>0:00</span>
        <span>{formatTime(durationSeconds)}</span>
      </div>
    </div>
  );
}
