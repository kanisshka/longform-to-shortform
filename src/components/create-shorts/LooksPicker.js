"use client";

import { CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import SlideRow from "./SlideRow";
import StyleCard from "./StyleCard";
import styles from "./LooksPicker.module.css";

/*
  The two choices: how the captions look and how the hook (the title in the first seconds) looks. Every option is a small picture of
  the look on the demo video. Each row slides sideways, so both take little height. The caption row also has "No captions". `captionStyle` is a style id or "off", `hookStyle` a style id.
*/
export default function LooksPicker({ captionStyle, hookStyle, onCaptionStyle, onHookStyle, fontsReady }) {
  return (
    <div className={styles.picker}>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Caption style</legend>
        <SlideRow label="caption styles">
          <StyleCard name="No captions" selected={captionStyle === "off"} onPick={() => onCaptionStyle("off")} fontsReady={fontsReady} />
          {CAPTION_STYLE_PRESETS.map((preset) => (
            <StyleCard
              key={preset.id}
              name={preset.name}
              captionStyle={preset.id}
              selected={captionStyle === preset.id}
              onPick={() => onCaptionStyle(preset.id)}
              fontsReady={fontsReady}
            />
          ))}
        </SlideRow>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>Hook style</legend>
        <SlideRow label="hook styles">
          {CAPTION_STYLE_PRESETS.map((preset) => (
            <StyleCard
              key={preset.id}
              name={preset.name}
              hookStyle={preset.id}
              selected={hookStyle === preset.id}
              onPick={() => onHookStyle(preset.id)}
              fontsReady={fontsReady}
            />
          ))}
        </SlideRow>
      </fieldset>
    </div>
  );
}
