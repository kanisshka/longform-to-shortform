"use client";

import { useEffect, useRef } from "react";
import { DEMO } from "@/features/style-preview/demoScript";
import { paintStyleSample } from "@/features/style-preview/previewFrame";
import styles from "./StyleCard.module.css";

const SAMPLE_WORDS = ["your", "first", "year", "is", "learning"];
const WIDTH = 216; // the picture is drawn at twice its shown size, so it stays sharp
const HEIGHT = 384;

/*
  One look to choose from, shown as a small picture of what it looks like on the demo video (not just its name).
  `captionStyle` or `hookStyle` is the style id to show (the other is left out: the caption cards show a caption, the hook cards a hook).
  The card with no look at all ("No captions") shows the plain picture.
*/
export default function StyleCard({ name, captionStyle = null, hookStyle = null, selected, onPick, fontsReady }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    if (!fontsReady || (!captionStyle && !hookStyle)) return;
    paintStyleSample(ctx, { captionStyle, hookStyle, hookText: DEMO.hook, sampleWords: SAMPLE_WORDS, width: WIDTH, height: HEIGHT });
  }, [captionStyle, hookStyle, fontsReady]);

  return (
    <button type="button" className={styles.card} aria-pressed={selected} onClick={onPick}>
      <span className={styles.picture} style={{ backgroundImage: `url(${DEMO.posterUrl})` }}>
        <canvas ref={canvasRef} className={styles.canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
      </span>
      <span className={styles.name}>{name}</span>
    </button>
  );
}
