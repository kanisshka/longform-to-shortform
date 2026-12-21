"use client";

import { useEffect, useRef } from "react";
import { paintTileFrame } from "@/features/style-preview/previewFrame";
import styles from "./StyleCard.module.css";

const WIDTH = 240; // the picture is drawn at twice its shown size (120 x 213 px), so it stays sharp
const HEIGHT = 426; // 9:16, the shape of a short

/*
  One look to choose from: a small 9:16 picture of a short with the style painted at its real place (the hook near the top, the caption
  where that style puts it), over a still of the demo video, with its name under it. Tapping it shows the look on the demo video in the phone preview.
  `plain` leaves out the demo picture: just the style's text on a plain dark tile (used when editing a real short).
  `kind` is "caption" or "hook", `styleId` the style to show. The tile with no look at all ("No captions") has no `styleId`
  and shows a crossed-out circle.
*/
const PLAIN_WIDTH = 300; // a plain tile is a wide, short strip (12:5) with the text drawn big, so the look can be read at a glance
const PLAIN_HEIGHT = 125; // 12:5, a short strip: the text sits in its middle, so there is no empty picture above and below
const PLAIN_ZOOM = 7.4;

export default function StyleCard({ name, kind, styleId = null, selected, onPick, fontsReady, plain = false }) {
  const canvasRef = useRef(null);
  const width = plain ? PLAIN_WIDTH : WIDTH;
  const height = plain ? PLAIN_HEIGHT : HEIGHT;

  useEffect(() => {
    if (!styleId) return;
    const ctx = canvasRef.current.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    if (fontsReady) paintTileFrame(ctx, { kind, styleId, width, height, ...(plain ? { zoom: PLAIN_ZOOM, centered: true } : {}) });
  }, [kind, styleId, fontsReady, plain, width, height]);

  return (
    <button type="button" className={styles.card} aria-pressed={selected} onClick={onPick} data-plain={plain}>
      <span className={styles.picture}>
        {styleId ? <canvas ref={canvasRef} className={styles.canvas} width={width} height={height} aria-hidden="true" /> : <span className={styles.none} aria-hidden="true" />}
      </span>
      <span className={styles.name}>{name}</span>
    </button>
  );
}
