"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import VideoInput from "@/components/dashboard/VideoInput";
import { DEFAULT_CAPTION_POSITION } from "@/features/caption-styles/captionStylePresets";
import { DEFAULT_HOOK_POSITION, DEFAULT_HOOK_STYLE } from "@/features/hook-overlay/hookStylePresets";
import UpgradeButton from "@/components/app/UpgradeButton";
import { isPlanRefusal } from "@/features/plans/planRules";
import LooksPicker from "./LooksPicker";
import PhonePreview from "./PhonePreview";
import { useBundledFonts } from "./useBundledFonts";
import styles from "./CreateShorts.module.css";

const STEPS = [
  { number: 1, label: "Add video" },
  { number: 2, label: "Choose the look" },
];

/*
  `intro` and `below` (the page heading and the tool cards) are only shown on the first step.
  The home page's main flow, one step on the screen at a time (like Opus Clip):
  1. Add a video: paste a link or upload a file. Nothing starts yet. As soon as the video is on the server, step 2 opens by itself.
     (Once a video is added both ways stay locked: one video at a time. "Change video" clears it and unlocks them again.)
  2. Choose how the shorts look: a caption style and a hook style, each a small 9:16 picture, and a phone-shaped demo that plays the
     chosen look on a demo video. The "Create shorts" button is here too: it finds the good moments (a score of 50 or more, as many as
     the plan allows) and makes a short from each, then the page shows the progress and the shorts (see the clip-detection page). This step is made to fit
     the screen without scrolling.
  A row of numbers at the top shows where the user is. There is one "Back" button, the page's own at the top left (see BackButton).
*/
export default function CreateShorts({ initialVideo = null, intro = null, below = null }) {
  const router = useRouter();
  const fontsReady = useBundledFonts();
  const [step, setStep] = useState(initialVideo ? 2 : 1); // a video added on the landing page skips the first step
  const [video, setVideo] = useState(initialVideo); // { jobId, label } once a video is on the server
  const [inputVersion, setInputVersion] = useState(0); // a new number gives fresh, empty link and upload fields (see handleChangeVideo)
  const [captionStyle, setCaptionStyle] = useState("bold-highlight"); // a style id, or "off"
  const [hookStyle, setHookStyle] = useState(DEFAULT_HOOK_STYLE);
  const [hookPosition, setHookPosition] = useState(DEFAULT_HOOK_POSITION);
  const [captionPosition, setCaptionPosition] = useState(DEFAULT_CAPTION_POSITION);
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
        body: JSON.stringify({ captionStyle, hookStyle, hookPosition, captionPosition }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        setCreating({ status: "error", message: result.error ?? "We couldn't start. Please try again." });
        return;
      }
      // straight to this video: its shorts show there one by one. `replace`, so Back does not return to this step
      router.replace(`/clip-detection/${video.jobId}`);
    } catch {
      setCreating({ status: "error", message: "We couldn't connect. Please check your internet connection and try again." });
    }
  }

  const starting = creating.status === "starting";

  return (
    <div className={styles.page} data-step={step}>
      {step === 1 && intro}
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
          <section key="step-2" className={styles.panel} data-step="2" aria-labelledby="step-heading">
            <h2 id="step-heading" ref={headingRef} tabIndex={-1} className={styles.stepTitle}>
              Choose how your shorts look
            </h2>
            <div className={styles.looks}>
              <LooksPicker
                captionStyle={captionStyle}
                hookStyle={hookStyle}
                hookPosition={hookPosition}
                onHookPosition={setHookPosition}
                captionPosition={captionPosition}
                onCaptionPosition={setCaptionPosition}
                onCaptionStyle={setCaptionStyle}
                onHookStyle={setHookStyle}
                fontsReady={fontsReady}
              />
              <div className={styles.preview}>
                <PhonePreview captionStyle={captionStyle} captionPosition={captionPosition} hookStyle={hookStyle} hookPosition={hookPosition} fontsReady={fontsReady} />
                {creating.status === "error" && (
                  <p className={styles.error} role="alert">
                    {creating.message}
                  </p>
                )}
                {creating.status === "error" && isPlanRefusal(creating.message) && (
                  <UpgradeButton reason={creating.message} onTool style={{ marginTop: 0 }} />
                )}
                <button className={styles.createButton} type="button" onClick={handleCreate} disabled={!video || starting}>
                  Create shorts
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
      {step === 1 && below}
    </div>
  );
}
