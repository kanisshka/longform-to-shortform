"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import VideoInput from "@/components/dashboard/VideoInput";
import LooksPicker from "./LooksPicker";
import PhonePreview from "./PhonePreview";
import { useBundledFonts } from "./useBundledFonts";
import styles from "./CreateShorts.module.css";

/*
  The home page's main flow, in three steps (like Opus Clip):
  1. Add a video: paste a link or upload a file. Nothing starts yet.
  2. Choose how the shorts look: a caption style and a hook style, each shown as a small picture, and a phone-shaped demo that
     plays the chosen look on a real video.
  3. "Create shorts": finds the best moments (up to 10, only the good ones) and makes a short from each, with the chosen looks.
     The page then shows the progress and the shorts (see the clip-detection page).
  Once a video is added, the page scrolls to step 2 by itself and says what to do next. The Create shorts button sits in a bar that
  stays at the bottom of the screen, so it is always in view while the user chooses.
*/
export default function CreateShorts() {
  const router = useRouter();
  const fontsReady = useBundledFonts();
  const [video, setVideo] = useState(null); // { jobId, label } once a video is on the server
  const [captionStyle, setCaptionStyle] = useState("bold-highlight"); // a style id, or "off"
  const [hookStyle, setHookStyle] = useState("bold-highlight");
  const [creating, setCreating] = useState({ status: "idle", message: "" });
  const looksRef = useRef(null);

  // A video is on the server: take the user to the next step.
  function handleVideoReady(added) {
    setVideo(added);
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    looksRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  async function handleCreate() {
    setCreating({ status: "starting", message: "" });
    try {
      const response = await fetch(`/api/clip-detection/jobs/${video.jobId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ captionStyle, hookStyle }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        setCreating({ status: "error", message: result.error ?? "Could not start. Please try again." });
        return;
      }
      router.push(`/clip-detection/${video.jobId}`);
    } catch {
      setCreating({ status: "error", message: "Could not reach the app. Check that it is running and try again." });
    }
  }

  const starting = creating.status === "starting";

  return (
    <div className={styles.flow}>
      <section className={styles.step} aria-labelledby="step-video">
        <h2 id="step-video" className={styles.stepTitle}>
          <span className={styles.number} aria-hidden="true">1</span>
          Add your video
        </h2>
        <VideoInput onVideoReady={handleVideoReady} disabled={starting} />
        {video && (
          <p className={styles.ready} role="status">
            <CheckIcon size={16} />
            <span>
              Video ready: <strong>{video.label}</strong>. Next, choose how your shorts look below.
            </span>
          </p>
        )}
      </section>

      <section ref={looksRef} className={styles.step} aria-labelledby="step-looks">
        <h2 id="step-looks" className={styles.stepTitle}>
          <span className={styles.number} aria-hidden="true">2</span>
          Choose how your shorts look
        </h2>
        <div className={styles.looks}>
          <LooksPicker
            captionStyle={captionStyle}
            hookStyle={hookStyle}
            onCaptionStyle={setCaptionStyle}
            onHookStyle={setHookStyle}
            fontsReady={fontsReady}
          />
          <div className={styles.preview}>
            <PhonePreview captionStyle={captionStyle} hookStyle={hookStyle} fontsReady={fontsReady} />
            <p className={styles.previewNote}>A preview of your choice. Your shorts look like this.</p>
          </div>
        </div>
      </section>

      <div className={styles.bar}>
        <p className={styles.barText} data-status={creating.status} role="status">
          {creating.status === "error"
            ? creating.message
            : video
              ? "Happy with the look? Press Create shorts. We find the best moments (up to 10 good ones) and make a short from each."
              : "Step 3: add a video, choose a look, then press Create shorts."}
        </p>
        <button className={styles.createButton} type="button" onClick={handleCreate} disabled={!video || starting}>
          {starting ? "Starting…" : "Create shorts"}
        </button>
      </div>
    </div>
  );
}
