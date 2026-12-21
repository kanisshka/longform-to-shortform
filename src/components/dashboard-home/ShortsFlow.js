import styles from "./ShortsFlow.module.css";

// Where each short ends up, as [across, down, tilt in degrees, side] from the long video's centre. side -1 sends it to the left.
// The pictures are the sample video's own frames (public/sample). TEMPORARY, like the landing page: swap before a public launch.
const SHORTS = [
  { image: "/sample/emma-short-1.jpg", fan: [118, -30, -7, 1] },
  { image: "/sample/emma-short-2.jpg", fan: [118, -30, -7, -1] },
  { image: "/sample/emma-short-3.jpg", fan: [178, 22, 4, 1] },
  { image: "/sample/emma-look-1.jpg", fan: [178, 22, 4, -1] },
];

// The empty zone above the add-video box: a long video with short vertical clips coming out of it, one after another.
// Only decoration, so it is hidden from screen readers.
export default function ShortsFlow() {
  return (
    <div className={styles.unit} aria-hidden="true">
      <div className={styles.long}>
        <span className={styles.play} />
        <span className={styles.timeline}>
          <i />
        </span>
      </div>
      {SHORTS.map(({ image, fan: [dx, dy, tilt, side] }, index) => (
        <span
          key={image}
          className={styles.short}
          style={{ "--dx": `${dx}px`, "--dy": `${dy}px`, "--r": `${tilt}deg`, "--sx": side, "--n": index, backgroundImage: `url(${image})` }}
        />
      ))}
    </div>
  );
}
