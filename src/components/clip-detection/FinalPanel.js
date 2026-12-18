"use client";

import { useState } from "react";
import { CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import { HOOK_OFF, HOOK_STYLE_PRESETS } from "@/features/hook-overlay/hookStylePresets";

const HOOK_OPTIONS = [{ id: HOOK_OFF, name: "No hook" }, ...HOOK_STYLE_PRESETS];
import { FINAL_STAGES } from "@/features/final-short/finalStages";
import styles from "./HookPanel.module.css";

/*
  The main part of a clip's detail window: the final short (a vertical video that follows the speaker, with the hook on top).
  It looks and works like HookPanel (progress, try again, preview, switch hook, download) and uses its styles.
  The hooks are the same ones the hook overlay writes, so choosing one here is also the choice there.
  The captions (the spoken word is highlighted) have a look the user picks here, one of the caption styles or none.
  The look of the hook line is picked here too, from the ten hook styles (the hook is centred in each of them).
  Before the short is made the picks are only remembered on the page and sent with "Create final short". After that, picking
  another look makes the short again with it (only the captions and the hook are redrawn, which takes seconds).
*/
export default function FinalPanel({ jobId, clip, job, makingShorts = false }) {
  const { hook, makeHook, requestFailed } = job; // from useHookJob (kept by the clip's tile, so the tile and this panel always agree)
  const [pickedStyle, setPickedStyle] = useState(null); // a caption look picked before the short exists
  const [pickedHookStyle, setPickedHookStyle] = useState(null); // the same for the hook line

  if (!hook) return null; // the server hasn't answered yet; the card is complete without this part

  const { status, hooks, chosen, ready, captionStyle, hookStyle, captionsPossible } = hook;
  // `v` changes with the chosen hook and the caption look, so the browser never shows its copy of the previous video.
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${chosen}-${captionStyle}-${hookStyle}`;

  if (status.state === "running") {
    const stage = FINAL_STAGES.find((candidate) => candidate.key === status.stage) ?? FINAL_STAGES[0];
    return (
      <div className={styles.panel}>
        <p className={styles.working} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          {stage.label}…
        </p>
      </div>
    );
  }

  if (status.state === "done" && ready) {
    return (
      <div className={styles.panel}>
        <video key={chosen} className={styles.verticalVideo} src={videoUrl} controls preload="metadata" />

        {hookStyle !== HOOK_OFF && hooks.length > 0 && (
        <fieldset className={styles.hooks}>
          <legend className={styles.legend}>Hook shown in the first 3 seconds</legend>
          {hooks.map((text, index) => (
            <button
              key={text}
              type="button"
              className={styles.hookOption}
              aria-pressed={index === chosen}
              onClick={() => index !== chosen && makeHook(index)}
            >
              {text}
            </button>
          ))}
        </fieldset>
        )}

        <StylePicker
          legend="Hook style"
          options={HOOK_OPTIONS}
          selected={hookStyle}
          onPick={(style) => style !== hookStyle && makeHook(undefined, { hookStyle: style })}
        />
        <CaptionPicker selected={captionStyle} possible={captionsPossible} onPick={(style) => style !== captionStyle && makeHook(undefined, { captionStyle: style })} />

        <a className={styles.button} href={`${videoUrl}&download=1`} download>
          Download final short
          <span className="visually-hidden"> {clip.position}</span>
        </a>
        {requestFailed && <RequestError />}
      </div>
    );
  }

  const failed = status.state === "failed";
  if (makingShorts && status.state === "idle") {
    return (
      <div className={styles.panel}>
        <p className={styles.working} role="status">
          <span className={styles.spinner} aria-hidden="true" />
          Waiting for its turn…
        </p>
      </div>
    );
  }
  return (
    <div className={styles.panel}>
      {failed && (
        <p className={styles.error} role="alert">
          {status.error}
        </p>
      )}
      <StylePicker legend="Hook style" options={HOOK_OPTIONS} selected={pickedHookStyle ?? hookStyle} onPick={setPickedHookStyle} />
      <CaptionPicker selected={pickedStyle ?? captionStyle} possible={captionsPossible} onPick={setPickedStyle} />
      <button
        className={styles.button}
        type="button"
        onClick={() => makeHook(undefined, { captionStyle: pickedStyle ?? undefined, hookStyle: pickedHookStyle ?? undefined })}
      >
        {failed ? "Try again" : "Create final short"}
        <span className="visually-hidden"> for clip {clip.position}</span>
      </button>
      {!failed && <p className={styles.legend}>A vertical 9:16 video that follows the speaker, with the hook on top.</p>}
      {requestFailed && <RequestError />}
    </div>
  );
}

// A row of looks to choose from. `selected` is the id of the one in use.
function StylePicker({ legend, options, selected, onPick, disabled = false, note }) {
  return (
    <fieldset className={styles.hooks} disabled={disabled}>
      <legend className={styles.legend}>{legend}</legend>
      <div className={styles.captionOptions}>
        {options.map((option) => (
          <button key={option.id} type="button" className={styles.hookOption} aria-pressed={option.id === selected} onClick={() => onPick(option.id)}>
            {option.name}
          </button>
        ))}
      </div>
      {note && <p className={styles.legend}>{note}</p>}
    </fieldset>
  );
}

// The caption looks: "No captions" and each style. `selected` is a style id or "off".
function CaptionPicker({ selected, possible, onPick }) {
  return (
    <StylePicker
      legend="Captions (the spoken word is highlighted)"
      options={[{ id: "off", name: "No captions" }, ...CAPTION_STYLE_PRESETS]}
      selected={selected}
      onPick={onPick}
      disabled={!possible}
      note={!possible ? "This video was uploaded before word times were saved, so it cannot be captioned. Upload it again to get captions." : undefined}
    />
  );
}

function RequestError() {
  return (
    <p className={styles.error} role="alert">
      We couldn&apos;t connect. Please check your internet connection and try again.
    </p>
  );
}
