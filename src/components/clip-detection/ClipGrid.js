"use client";

import { useState } from "react";
import ClipTile from "./ClipTile";
import styles from "./ClipResults.module.css";

/*
  Shorts side by side, up to four in a row (the big tiles); more continue on the rows below, the page scrolls. The tile size
  always follows one row. Only one of them plays with sound at a time. `tiles` are ClipTile's props, each with its own `key`.
*/
export default function ClipGrid({ tiles }) {
  const [sounding, setSounding] = useState(null); // the key of the short that was clicked to play

  return (
    <ul className={styles.grid} style={{ "--cols": Math.min(tiles.length, 4), "--rows": 1 }}>
      {tiles.map(({ key, ...tile }) => (
        <li key={key}>
          <ClipTile {...tile} sounding={sounding === key} onSound={(on) => setSounding(on ? key : null)} />
        </li>
      ))}
    </ul>
  );
}
