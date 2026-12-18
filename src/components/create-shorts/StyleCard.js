"use client";

import { useEffect, useRef } from "react";
import { paintTileSample } from "@/features/style-preview/previewFrame";
import styles from "./StyleCard.module.css";

const SIZE = 184; // the picture is drawn at twice its shown size (92 px), so it stays sharp

/*
  One look to choose from: a small square tile that shows the style's own sample words, big and clear, with its name under it
  (like the text styles of a phone editing app). Tapping it shows the look on the demo video in the phone preview.
  `kind` is "caption" or "hook", `styleId` the style to show. The tile with no look at all ("No captions") has no `styleId`
  and shows a crossed-out circle.
*/
export default function StyleCard({ name, kind, styleId = null, selected, onPick, fontsReady }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!styleId) return;
    const ctx = canvasRef.current.getContext("2d");
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (fontsReady) paintTileSample(ctx, { kind, styleId, size: SIZE });
  }, [kind, styleId, fontsReady]);

  return (
    <button type="button" className={styles.card} aria-pressed={selected} onClick={onPick}>
      <span className={styles.picture}>
        {styleId ? <canvas ref={canvasRef} className={styles.canvas} width={SIZE} height={SIZE} aria-hidden="true" /> : <span className={styles.none} aria-hidden="true" />}
      </span>
      <span className={styles.name}>{name}</span>
    </button>
  );
}
