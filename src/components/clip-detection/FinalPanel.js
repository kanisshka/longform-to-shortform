"use client";

import { useState } from "react";
import { CAPTION_POSITIONS, CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import { DownloadIcon } from "@/components/icons";
import SlideRow from "@/components/create-shorts/SlideRow";
import HookPositionPills from "@/components/create-shorts/HookPositionPills";
import StyleCard from "@/components/create-shorts/StyleCard";
import { useBundledFonts } from "@/components/create-shorts/useBundledFonts";
import { HOOK_OFF, HOOK_STYLE_PRESETS } from "@/features/hook-overlay/hookStylePresets";
import { FINAL_STAGES } from "@/features/final-short/finalStages";
import ClipInsight from "./ClipInsight";
import TranscriptEditor from "./TranscriptEditor";
import { useGlidingPercent } from "./useGlidingPercent";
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
  const [pickedCaptionPosition, setPickedCaptionPosition] = useState(null);
  const [pickedPosition, setPickedPosition] = useState(null); // and for where the hook sits on the cover
  const fontsReady = useBundledFonts(); // the style tiles are painted with the same fonts as the real captions
  const [insight, setInsight] = useState(false); // the "Why this short" page is open
  const [editing, setEditing] = useState(false); // the words editor is open
  const [run, setRun] = useState(null); // { start }: a change is being made, from stage number `start`; it stays until its 100% has shown

  if (!hook) return null; // the server hasn't answered yet; the card is complete without this part

  const { status, hooks, chosen, ready, captionStyle, hookStyle, hookPosition, captionPosition, captionsPossible } = hook;
  // `v` changes with the chosen hook and the caption look, so the browser never shows its copy of the previous video.
  const videoUrl = `/api/clip-detection/jobs/${jobId}/clips/${clip.rank}/final/video?v=${hook.version}`;

  const running = status.state === "running";
  const stageIndex = Math.max(FINAL_STAGES.findIndex((candidate) => candidate.key === status.stage), 0);
  if (running && !run) setRun({ start: stageIndex });
  if (run && !running && status.state !== "done") setRun(null); // it failed or was reset: no loader
  const loading = Boolean(run) && (running || (status.state === "done" && ready));

  if (loading || (status.state === "done" && ready)) {
    // The window keeps its size and layout while a change is made: the looks stay where they are (but cannot be touched), and the
    // picture of the short is replaced by a smooth percentage.
    const target = running ? Math.min(((stageIndex - run.start + 0.5) / (FINAL_STAGES.length - run.start)) * 100, 95) : 100;
    return (
      <div className={styles.editor}>
        <div className={styles.controls} inert={loading || undefined} data-busy={loading}>
          {insight ? (
            <ClipInsight jobId={jobId} rank={clip.rank} onClose={() => setInsight(false)} />
          ) : editing ? (
            <TranscriptEditor
              jobId={jobId}
              rank={clip.rank}
              captionsOff={captionStyle === "off"}
              onCancel={() => setEditing(false)}
              onSaved={() => {
                setEditing(false);
                makeHook(undefined, {}); // the saved words are drawn into the short again
              }}
            />
          ) : (
            <>
          {hookStyle !== HOOK_OFF && hooks.length > 0 && (
            <fieldset className={styles.hooks}>
              <legend className={styles.legend}>Hook text</legend>
              {hooks.map((text, index) => (
                <button key={text} type="button" className={styles.hookOption} aria-pressed={index === chosen} onClick={() => index !== chosen && makeHook(index)}>
                  {text}
                </button>
              ))}
            </fieldset>
          )}

          <StyleRows
            hookStyle={hookStyle}
            hookPosition={hookPosition}
            onPosition={(position) => position !== hookPosition && makeHook(undefined, { hookPosition: position })}
            captionStyle={captionStyle}
            captionPosition={captionPosition}
            onCaptionPosition={(position) => position !== captionPosition && makeHook(undefined, { captionPosition: position })}
            captionsPossible={captionsPossible}
            fontsReady={fontsReady}
            onHook={(style) => style !== hookStyle && makeHook(undefined, { hookStyle: style })}
            onCaption={(style) => style !== captionStyle && makeHook(undefined, { captionStyle: style })}
          />

          <div className={styles.buttons}>
            <a className={styles.button} href={`${videoUrl}&download=1`} download>
              <DownloadIcon size={16} />
              Download short
              <span className="visually-hidden"> {clip.position}</span>
            </a>
            <button type="button" className={styles.secondaryButton} onClick={() => setInsight(true)}>
              Why this short
            </button>
            {captionsPossible && (
              <button type="button" className={styles.secondaryButton} onClick={() => setEditing(true)}>
                Edit caption words
              </button>
            )}
          </div>
          {requestFailed && <RequestError />}
            </>
          )}
        </div>

        <div className={styles.stage}>
          {loading ? (
            <FinalLoader target={target} onFinished={() => setRun(null)} />
          ) : (
            <video key={hook.version} className={styles.verticalVideo} src={videoUrl} controls preload="metadata" />
          )}
        </div>
      </div>
    );
  }

  const failed = status.state === "failed";
  if (makingShorts && status.state === "idle") {
    return (
      <div className={styles.panel}>
        <p className={styles.working} role="status">
          Waiting for its turn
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
      <StyleRows
        hookStyle={pickedHookStyle ?? hookStyle}
        hookPosition={pickedPosition ?? hookPosition}
        onPosition={setPickedPosition}
        captionStyle={pickedStyle ?? captionStyle}
        captionPosition={pickedCaptionPosition ?? captionPosition}
        onCaptionPosition={setPickedCaptionPosition}
        captionsPossible={captionsPossible}
        fontsReady={fontsReady}
        onHook={setPickedHookStyle}
        onCaption={setPickedStyle}
      />
      <button
        className={styles.button}
        type="button"
        onClick={() => makeHook(undefined, { captionStyle: pickedStyle ?? undefined, hookStyle: pickedHookStyle ?? undefined, hookPosition: pickedPosition ?? undefined, captionPosition: pickedCaptionPosition ?? undefined })}
      >
        {failed ? "Try again" : "Create final short"}
        <span className="visually-hidden"> for clip {clip.position}</span>
      </button>
      {!failed && <p className={styles.legend}>A vertical 9:16 video that follows the speaker, with the hook on top.</p>}
      {requestFailed && <RequestError />}
    </div>
  );
}

// The two rows of looks, in the same sliding rows as when the shorts were created, but showing only the style's text (no demo video).
// `hookStyle` / `captionStyle` are the ids in use ("off" for none).
function StyleRows({ hookStyle, hookPosition, onPosition, captionStyle, captionPosition, onCaptionPosition, captionsPossible, fontsReady, onHook, onCaption }) {
  return (
    <div className={styles.looks}>
      <fieldset className={styles.lookGroup}>
        <legend className={styles.legend}>Hook style</legend>
        <SlideRow label="hook styles">
          <StyleCard plain name="None" selected={hookStyle === HOOK_OFF} onPick={() => onHook(HOOK_OFF)} fontsReady={fontsReady} />
          {HOOK_STYLE_PRESETS.map((preset) => (
            <StyleCard plain key={preset.id} name={preset.name} kind="hook" styleId={preset.id} selected={hookStyle === preset.id} onPick={() => onHook(preset.id)} fontsReady={fontsReady} />
          ))}
        </SlideRow>
        {hookStyle !== HOOK_OFF && <HookPositionPills value={hookPosition} onChange={onPosition} />}
      </fieldset>

      <fieldset className={styles.lookGroup} disabled={!captionsPossible}>
        <legend className={styles.legend}>Caption style</legend>
        <SlideRow label="caption styles">
          <StyleCard plain name="None" selected={captionStyle === "off"} onPick={() => onCaption("off")} fontsReady={fontsReady} />
          {CAPTION_STYLE_PRESETS.map((preset) => (
            <StyleCard plain key={preset.id} name={preset.name} kind="caption" styleId={preset.id} selected={captionStyle === preset.id} onPick={() => onCaption(preset.id)} fontsReady={fontsReady} />
          ))}
        </SlideRow>
        {captionStyle !== "off" && <HookPositionPills value={captionPosition} onChange={onCaptionPosition} positions={CAPTION_POSITIONS} label="Caption position" />}
        {!captionsPossible && <p className={styles.legend}>This video was uploaded before word times were saved, so it cannot be captioned. Upload it again to get captions.</p>}
      </fieldset>
    </div>
  );
}

// The picture area while a change is made: a percentage on a plain 9:16 panel, the size of the short, so nothing around it moves.
function FinalLoader({ target, onFinished }) {
  const shown = useGlidingPercent(target, onFinished);
  const whole = Math.floor(shown);
  return (
    <div className={styles.loader} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={whole} aria-label="Updating your short">
      <p className={styles.loaderNumber} aria-hidden="true">
        {whole}
        <span>%</span>
      </p>
      <div className={styles.loaderTrack} aria-hidden="true">
        <span style={{ width: `${shown}%` }} />
      </div>
      <p className={styles.loaderNote}>Updating your short</p>
    </div>
  );
}

function RequestError() {
  return (
    <p className={styles.error} role="alert">
      We couldn&apos;t connect. Please check your internet connection and try again.
    </p>
  );
}
