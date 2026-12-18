"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import VideoInput from "@/components/dashboard/VideoInput";
import { CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import { DEFAULT_HOOK_STYLE, HOOK_OFF, HOOK_STYLE_PRESETS } from "@/features/hook-overlay/hookStylePresets";
import LooksPicker from "./LooksPicker";
import PhonePreview from "./PhonePreview";
import { useBundledFonts } from "./useBundledFonts";
import styles from "./CreateShorts.module.css";

const STEPS = [
  { number: 1, label: "Add video" },
  { number: 2, label: "Choose the look" },
  { number: 3, label: "Create shorts" },
];

/*
  The home page's main flow, one step on the screen at a time (like Opus Clip):
  1. Add a video: paste a link or upload a file. Nothing starts yet. As soon as the video is on the server, step 2 opens by itself.
     (Once a video is added both ways stay locked: one video at a time. "Change video" clears it and unlocks them again.)
  2. Choose how the shorts look: a caption style and a hook style, each a small tile, and a phone-shaped demo that plays the chosen
     look on a demo video. "Continue" opens step 3.
  3. Create shorts: a short summary of the choices and the "Create shorts" button. It finds every good moment (a score of 50 or
     more) and makes a short from each. The page then shows the progress and the shorts (see the clip-detection page).
  "Back" goes to the step before. A row of numbers at the top shows where the user is.
*/
export default function CreateShorts({ initialVideo = null }) {
  const router = useRouter();
  const fontsReady = useBundledFonts();
  const [step, setStep] = useState(initialVideo ? 2 : 1); // a video added on the landing page skips the first step
  const [video, setVideo] = useState(initialVideo); // { jobId, label } once a video is on the server
  const [inputVersion, setInputVersion] = useState(0); // a new number gives fresh, empty link and upload fields (see handleChangeVideo)
  const [captionStyle, setCaptionStyle] = useState("bold-highlight"); // a style id, or "off"
  const [hookStyle, setHookStyle] = useState(DEFAULT_HOOK_STYLE);
  const [creating, setCreating] = useState({ status: "idle", message: "" });
  const headingRef = useRef(null);
  const firstRender = useRef(true);

  // When another step opens, bring it into view and move the keyboard focus to its heading (so screen readers announce it).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    headingRef.current?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  // A video is on the server: open the next step.
  function handleVideoReady(added) {
    setVideo(added);
    setStep(2);
  }

  // "Change video": forget the added video, so another one can be pasted or uploaded. (The old one is just not used any more.)
  function handleChangeVideo() {
    setVideo(null);
    setInputVersion((version) => version + 1);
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
        setCreating({ status: "error", message: result.error ?? "We couldn't start. Please try again." });
        return;
      }
      router.push(`/clip-detection/${video.jobId}`);
    } catch {
      setCreating({ status: "error", message: "We couldn't connect. Please check your internet connection and try again." });
    }
  }

  const starting = creating.status === "starting";
  const captionName = captionStyle === "off" ? "No captions" : CAPTION_STYLE_PRESETS.find(({ id }) => id === captionStyle)?.name;
  const hookName = hookStyle === HOOK_OFF ? "No hook" : HOOK_STYLE_PRESETS.find(({ id }) => id === hookStyle)?.name;

  return (
    <div className={styles.flow}>
      <ol className={styles.stepper} aria-label="Steps">
        {STEPS.map(({ number, label }) => {
          const state = number < step ? "done" : number === step ? "current" : "waiting";
          return (
            <li key={number} className={styles.stepperItem} data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <span className={styles.number} aria-hidden="true">
                {state === "done" ? <CheckIcon size={14} /> : number}
              </span>
              <span className={styles.stepperLabel}>{label}</span>
              <span className="visually-hidden">{state === "done" ? " (done)" : ""}</span>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <section key="step-1" className={styles.panel} aria-labelledby="step-heading">
          <h2 id="step-heading" ref={headingRef} tabIndex={-1} className={styles.stepTitle}>
            Add your video
          </h2>
          <VideoInput key={inputVersion} onVideoReady={handleVideoReady} disabled={video !== null} />
          {video && (
            <>
              <p className={styles.ready} role="status">
                <CheckIcon size={16} />
                <span>
                  Ready: <strong>{video.label}</strong>
                </span>
              </p>
              <div className={styles.footer}>
                <button className={styles.backButton} type="button" onClick={handleChangeVideo}>
                  Change video
                </button>
                <button className={styles.nextButton} type="button" onClick={() => setStep(2)}>
                  Continue
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {step === 2 && (
        <section key="step-2" className={styles.panel} aria-labelledby="step-heading">
          <h2 id="step-heading" ref={headingRef} tabIndex={-1} className={styles.stepTitle}>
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
          <div className={styles.footer}>
            <button className={styles.backButton} type="button" onClick={() => setStep(1)}>
              Back
            </button>
            <button className={styles.nextButton} type="button" onClick={() => setStep(3)}>
              Continue
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section key="step-3" className={styles.panel} aria-labelledby="step-heading">
          <h2 id="step-heading" ref={headingRef} tabIndex={-1} className={styles.stepTitle}>
            Ready to create your shorts
          </h2>
          <dl className={styles.summary}>
            <dt>Video</dt>
            <dd>{video?.label}</dd>
            <dt>Hook</dt>
            <dd>{hookName}</dd>
            <dt>Captions</dt>
            <dd>{captionName}</dd>
          </dl>
          <p className={styles.explain}>
            We find every good moment in your video (a score of 50 or more) and make a short from each one. This takes a few minutes.
          </p>
          {creating.status === "error" && (
            <p className={styles.error} role="alert">
              {creating.message}
            </p>
          )}
          <div className={styles.footer}>
            <button className={styles.backButton} type="button" onClick={() => setStep(2)} disabled={starting}>
              Back
            </button>
            <button className={styles.createButton} type="button" onClick={handleCreate} disabled={!video || starting}>
              {starting ? "Starting…" : "Create shorts"}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
