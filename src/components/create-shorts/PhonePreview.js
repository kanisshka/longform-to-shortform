"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO } from "@/features/style-preview/demoScript";
import { buildPreviewTimeline, paintPreviewFrame } from "@/features/style-preview/previewFrame";
import styles from "./PhonePreview.module.css";

const WIDTH = 540; // painted at this size and shown smaller, so the text stays sharp
const HEIGHT = 960;

/*
  The demo: a phone-shaped video that loops, with the chosen caption and hook style painted over it, in time with what is said.
  It is painted with the same code as the final shorts (see features/style-preview/previewFrame.js), so it shows what the user gets.
  `hookText` is the hook written on top (the demo's own hook unless another is given).
  If the demo video is missing, a plain coloured background is shown and the same words and styles play on a timer.
*/
export default function PhonePreview({ captionStyle, hookStyle, fontsReady, hookText = DEMO.hook }) {
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const [videoFailed, setVideoFailed] = useState(false);
  const timeline = useMemo(
    () => buildPreviewTimeline({ captionStyle, words: DEMO.words, width: WIDTH, height: HEIGHT }),
    [captionStyle],
  );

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
      paintPreviewFrame(ctx, { timeline, hookStyle, hookText, width: WIDTH, height: HEIGHT, t });
      frameRequest = requestAnimationFrame(draw);
    }
    draw();
    return () => cancelAnimationFrame(frameRequest);
  }, [timeline, hookStyle, hookText, fontsReady, videoFailed]);

  return (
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
  );
}
