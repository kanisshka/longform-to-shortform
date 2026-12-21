"use client";

import { CAPTION_POSITIONS, CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import { HOOK_OFF, HOOK_STYLE_PRESETS } from "@/features/hook-overlay/hookStylePresets";
import HookPositionPills from "./HookPositionPills";
import SlideRow from "./SlideRow";
import StyleCard from "./StyleCard";
import styles from "./LooksPicker.module.css";

/*
  The choices. The hook style and the caption style are each one row that slides sideways (two styles and a part of the third show, with an
  arrow), every style as a sample of its real look. Under the hook styles, where the hook sits on the cover page (only when there is a
  hook). Whatever is picked shows at once on the two phones next to it.
*/
export default function LooksPicker({ captionStyle, hookStyle, hookPosition, captionPosition, onCaptionPosition, onCaptionStyle, onHookStyle, onHookPosition, fontsReady }) {
  return (
    <div className={styles.picker}>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>Hook style</legend>
        <SlideRow label="hook styles">
          <StyleCard plain name="None" selected={hookStyle === HOOK_OFF} onPick={() => onHookStyle(HOOK_OFF)} fontsReady={fontsReady} />
          {HOOK_STYLE_PRESETS.map((preset) => (
            <StyleCard plain key={preset.id} name={preset.name} kind="hook" styleId={preset.id} selected={hookStyle === preset.id} onPick={() => onHookStyle(preset.id)} fontsReady={fontsReady} />
          ))}
        </SlideRow>
        {hookStyle !== HOOK_OFF && <HookPositionPills value={hookPosition} onChange={onHookPosition} />}
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>Caption style</legend>
        <SlideRow label="caption styles">
          <StyleCard plain name="None" selected={captionStyle === "off"} onPick={() => onCaptionStyle("off")} fontsReady={fontsReady} />
          {CAPTION_STYLE_PRESETS.map((preset) => (
            <StyleCard plain key={preset.id} name={preset.name} kind="caption" styleId={preset.id} selected={captionStyle === preset.id} onPick={() => onCaptionStyle(preset.id)} fontsReady={fontsReady} />
          ))}
        </SlideRow>
        {captionStyle !== "off" && <HookPositionPills value={captionPosition} onChange={onCaptionPosition} positions={CAPTION_POSITIONS} label="Caption position" />}
      </fieldset>
    </div>
  );
}
