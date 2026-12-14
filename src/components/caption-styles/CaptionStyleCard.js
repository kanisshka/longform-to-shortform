import { Fragment } from "react";
import { wrapHook } from "@/features/hook-overlay/hookText";
import { captionFonts } from "./captionFonts";
import { makeTextShadow, pickCaptionLines, withOpacity } from "./captionPreview";
import styles from "./CaptionStyleCard.module.css";

// The same sample words on every card, so the five styles are easy to compare.
const SAMPLE_HOOK = "The real reason you quit";
const SAMPLE_CAPTION = "Most people quit in week two";
const HIGHLIGHTED_WORD = 2; // the word "quit" (counting from 0)

const HIGHLIGHT_LABELS = {
  "key-word": "The key word of each line is coloured",
  "spoken-word": "The word being said is coloured, and the colour moves along the line",
  "spoken-word-box": "The word being said gets its own box",
  "spoken-word-bright": "The word being said is bright, the other words are faded",
};

const ANIMATION_LABELS = {
  none: "None, the highlight just switches on",
  pop: "Pop: the highlighted word grows a little, then settles",
  bounce: "Bounce: the highlighted word jumps up a little, then settles",
};

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// The CSS for a box behind the text. The padding and corners are a share of the font size, so they use em.
// A little less padding above and below than at the sides, so lines of text sit close together.
function makeBoxStyle(box) {
  if (!box) return undefined;
  return {
    background: withOpacity(box.color, box.opacity),
    padding: `${box.paddingPercent / 200}em ${box.paddingPercent / 100}em`,
    borderRadius: `${box.radiusPercent / 100}em`,
  };
}

// The CSS for the font, size, colour and outline of one piece of text (the caption or the hook line).
function makeTextStyle({ font, textColor, stroke, shadow, top }) {
  return {
    top: `${top}%`,
    fontFamily: captionFonts[font.family]?.style.fontFamily,
    fontWeight: font.weight,
    fontSize: `${font.sizePercent}cqh`, // 1cqh is 1% of the height of the phone picture
    textTransform: font.uppercase ? "uppercase" : "none",
    color: textColor,
    textShadow: makeTextShadow(font, stroke, shadow),
  };
}

// How the highlighted word looks in each highlight mode.
function makeCaptionWordStyle(preset) {
  const { mode, fadedOpacity } = preset.highlight;

  return (highlighted) => {
    if (mode === "spoken-word-bright") return highlighted ? undefined : { opacity: fadedOpacity };
    if (!highlighted) return undefined;
    if (mode === "spoken-word-box") {
      return { background: preset.colors.highlight, padding: "0 0.25em", borderRadius: `${(preset.box?.radiusPercent ?? 0) / 100}em` };
    }
    return { color: preset.colors.highlight }; // "key-word" and "spoken-word"
  };
}

// Draws the lines of one piece of text. Each line is drawn on its own, so a style with a box gets one box per line.
function TextLines({ lines, lineStyle, wordStyle }) {
  return lines.map((line, lineNumber) => (
    <div key={lineNumber}>
      <span className={styles.line} style={lineStyle}>
        {line.map((item, position) => (
          <Fragment key={position}>
            {position > 0 && " "}
            <span style={wordStyle?.(item.highlighted)}>{item.word}</span>
          </Fragment>
        ))}
      </span>
    </div>
  ));
}

function Swatch({ color, label }) {
  return (
    <span className={styles.swatch}>
      <span className={styles.swatchColor} style={{ background: color }} />
      {label ? `${label} ${color}` : color}
    </span>
  );
}

/*
  One caption style, shown as a still picture on a sample video, plus its settings in words.
  It only draws what the preset says; nothing here is connected to the video tools yet.
*/
export default function CaptionStyleCard({ preset, safeZone }) {
  const { font, colors, stroke, shadow, box, position, hookLine } = preset;

  const captionLines = pickCaptionLines(preset.lines, SAMPLE_CAPTION.split(" "), HIGHLIGHTED_WORD);
  const hookTextLines = wrapHook(SAMPLE_HOOK, hookLine.maxCharsPerLine)
    .split("\n")
    .map((line) => line.split(" ").map((word) => ({ word, highlighted: false })));

  const captionStyle = {
    ...makeTextStyle({ font, textColor: colors.text, stroke, shadow, top: position.topPercent }),
    width: `${position.maxWidthPercent}%`,
  };
  const hookStyle = {
    ...makeTextStyle({
      font: hookLine.font,
      textColor: hookLine.colors.text,
      stroke: hookLine.stroke,
      shadow: hookLine.shadow,
      top: hookLine.topPercent,
    }),
    width: `${position.maxWidthPercent}%`,
  };

  return (
    <article className={styles.card}>
      <header>
        <h2 className={styles.name}>{preset.name}</h2>
        <p className={styles.inspiredBy}>{preset.inspiredBy}</p>
      </header>

      <div className={styles.phone} role="img" aria-label={`A sample of the ${preset.name} style`}>
        <div className={styles.hook} style={hookStyle}>
          <TextLines lines={hookTextLines} lineStyle={makeBoxStyle(hookLine.box)} />
        </div>
        <div className={styles.caption} style={captionStyle}>
          <TextLines lines={captionLines} lineStyle={makeBoxStyle(box)} wordStyle={makeCaptionWordStyle(preset)} />
        </div>
        <div className={styles.safeZone} style={{ height: `${safeZone.bottomPercent}%` }}>
          the apps cover this part
        </div>
      </div>

      <dl className={styles.facts}>
        <dt>Look</dt>
        <dd>{preset.description}</dd>

        <dt>Font</dt>
        <dd>
          {font.family}, weight {font.weight}, {font.uppercase ? "capital letters" : "normal letters"}, size {font.sizePercent}% of the video height
        </dd>

        <dt>Colours</dt>
        <dd className={styles.swatches}>
          <Swatch color={colors.text} label="Text" />
          <Swatch color={colors.highlight} label="Highlight" />
          {stroke && <Swatch color={stroke.color} label="Outline" />}
          {box && <Swatch color={box.color} label="Box" />}
        </dd>

        {colors.otherHighlights.length > 0 && (
          <>
            <dt>Also popular</dt>
            <dd className={styles.swatches}>
              {colors.otherHighlights.map((color) => (
                <Swatch key={color} color={color} />
              ))}
            </dd>
          </>
        )}

        <dt>Highlight</dt>
        <dd>{HIGHLIGHT_LABELS[preset.highlight.mode]}</dd>

        <dt>Animation</dt>
        <dd>{ANIMATION_LABELS[preset.highlight.animation]}</dd>

        <dt>Position</dt>
        <dd>
          Centred, {position.topPercent}% down from the top, at most {position.maxWidthPercent}% of the width wide
        </dd>

        <dt>Lines</dt>
        <dd>
          {plural(preset.lines.wordsPerLine, "word")} a line, up to {plural(preset.lines.maxLines, "line")}
        </dd>

        <dt>Hook line</dt>
        <dd>
          {hookLine.font.family}, {hookLine.topPercent}% down from the top, shown for {plural(hookLine.seconds, "second")}
        </dd>

        <dt>Best for</dt>
        <dd>{preset.bestFor}</dd>
      </dl>
    </article>
  );
}
