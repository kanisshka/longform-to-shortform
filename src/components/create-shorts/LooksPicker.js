"use client";

import { CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import { HOOK_OFF, HOOK_STYLE_PRESETS } from "@/features/hook-overlay/hookStylePresets";
import SlideRow from "./SlideRow";
import StyleCard from "./StyleCard";
import styles from "./LooksPicker.module.css";

/*
  The two choices: how the hook (the title in the first seconds) looks, and how the captions look. The hook comes first, the captions below it.
  Each row starts with "None". Every option is a small square tile
  with the style's own sample words, and tapping one shows it on the demo video in the phone preview. Each row slides sideways, so
  both take little height. `captionStyle` is a style id or "off", `hookStyle` a style id or "off".
*/
export default function LooksPicker({ captionStyle, hookStyle, onCaptionStyle, onHookStyle, fontsReady }) {
  return (
    <div className={styles.picker}>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Hook style</legend>
        <SlideRow label="hook styles">
          <StyleCard name="None" selected={hookStyle === HOOK_OFF} onPick={() => onHookStyle(HOOK_OFF)} fontsReady={fontsReady} />
          {HOOK_STYLE_PRESETS.map((preset) => (
            <StyleCard
              key={preset.id}
              name={preset.name}
              kind="hook"
              styleId={preset.id}
              selected={hookStyle === preset.id}
              onPick={() => onHookStyle(preset.id)}
              fontsReady={fontsReady}
            />
          ))}
        </SlideRow>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>Caption style</legend>
        <SlideRow label="caption styles">
          <StyleCard name="None" selected={captionStyle === "off"} onPick={() => onCaptionStyle("off")} fontsReady={fontsReady} />
          {CAPTION_STYLE_PRESETS.map((preset) => (
            <StyleCard
              key={preset.id}
              name={preset.name}
              kind="caption"
              styleId={preset.id}
              selected={captionStyle === preset.id}
              onPick={() => onCaptionStyle(preset.id)}
              fontsReady={fontsReady}
            />
          ))}
        </SlideRow>
      </fieldset>
    </div>
  );
}
