"use client";

import ClipTile from "./ClipTile";
import styles from "./ClipResults.module.css";

/*
  Shorts side by side, up to four in a row (the big tiles); more continue on the rows below, the page scrolls. The tile size
  always follows one row. `tiles` are ClipTile's props, each with its own `key`.
*/
export default function ClipGrid({ tiles }) {
  return (
    <ul className={styles.grid} style={{ "--cols": Math.min(tiles.length, 4), "--rows": 1 }}>
      {tiles.map(({ key, ...tile }) => (
        <li key={key}>
          <ClipTile {...tile} />
        </li>
      ))}
    </ul>
  );
}
