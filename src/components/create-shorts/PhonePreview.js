"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { HOOK_OFF, hookPositionPercent, hookPresetOf } from "@/features/hook-overlay/hookStylePresets";
import { paintTextBlock } from "@/features/text-overlay/paintTextBlock";
import { hookBlock } from "@/features/text-overlay/textBlocks";
import { DEMO } from "@/features/style-preview/demoScript";
import { buildPreviewTimeline, paintPreviewFrame } from "@/features/style-preview/previewFrame";
import styles from "./PhonePreview.module.css";

const WIDTH = 540; // painted at this size and shown smaller, so the text stays sharp
const HEIGHT = 960;

/*
  Two phones side by side, both painted with the same code as the final shorts (see features/style-preview/previewFrame.js):
    - "Cover": the first frame of every short, full size and still: the chosen hook at the chosen place, and no caption.
    - "Playing": the demo video on a loop with the chosen caption style in time with what is said. The hook is not on it, because the hook
      is only on the cover.
  The demo's picture is a tight close-up with the face filling the top half, so the cover shows the chosen place exactly as picked. On a
  real short the hook is moved off the speaker's face (see features/hook-overlay/coverPlacement.js).
  If the demo video is missing, a plain coloured background is shown and the same words and styles play on a timer.
*/
export default function PhonePreview({ captionStyle, captionPosition = "bottom", hookStyle, hookPosition = "top", fontsReady, hookText = DEMO.hook }) {
  const coverRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const timeline = useMemo(
    () => buildPreviewTimeline({ captionStyle, captionPosition, words: DEMO.words, width: WIDTH, height: HEIGHT }),
    [captionStyle, captionPosition],
  );

  // the playing demo
  useEffect(() => {
    if (!fontsReady) return;
    const ctx = canvasRef.current.getContext("2d");
    const startedAt = performance.now();
    let frameRequest;

    function draw() {
      const video = videoRef.current;
      const playing = video && !videoFailed && !video.paused && video.readyState >= 2;
      const t = playing ? video.currentTime : ((performance.now() - startedAt) / 1000) % DEMO.seconds;
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      paintPreviewFrame(ctx, { timeline, hookStyle: HOOK_OFF, hookText, width: WIDTH, height: HEIGHT, t });
      frameRequest = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frameRequest);
  }, [timeline, hookText, fontsReady, videoFailed]);

  // the cover: the demo picture with the hook on it (no caption)
  useEffect(() => {
    if (!fontsReady) return;
    const ctx = coverRef.current.getContext("2d");
    const picture = new Image();
    function paint() {
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      if (picture.complete && picture.naturalWidth) ctx.drawImage(picture, 0, 0, WIDTH, HEIGHT);
      const preset = hookPresetOf(hookStyle);
      if (!preset) return;
      const block = hookBlock({ text: hookText, hookLine: preset, width: WIDTH, height: HEIGHT });
      paintTextBlock(ctx, { ...block, y: (hookPositionPercent(hookPosition) / 100) * HEIGHT });
    }
    paint();
    picture.onload = paint;
    picture.src = DEMO.posterUrl;
  }, [hookStyle, hookPosition, hookText, fontsReady]);

  return (
    <div className={styles.pair}>
      <figure className={styles.item}>
        <div className={styles.phone}>
          <div className={styles.screen}>
            <canvas ref={coverRef} className={styles.canvas} width={WIDTH} height={HEIGHT} role="img" aria-label="The cover page" />
          </div>
        </div>
        <figcaption className={styles.caption}>Cover page</figcaption>
      </figure>
      <figure className={styles.item}>
        <div className={styles.phone}>
          <div className={styles.screen}>
            {!videoFailed && (
              <video
                ref={videoRef}
                className={styles.video}
                src={DEMO.videoUrl}
                poster={DEMO.posterUrl}
                autoPlay
                loop
                muted
                playsInline
                onError={() => setVideoFailed(true)}
                aria-label="Demo video"
              />
            )}
            <canvas ref={canvasRef} className={styles.canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" />
          </div>
        </div>
        <figcaption className={styles.caption}>Then it plays</figcaption>
      </figure>
    </div>
  );
}
