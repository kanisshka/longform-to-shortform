/*
  Small text helpers for Hook Overlay. They only work on text, so they are easy to test.
*/

// The words spoken inside a clip: every transcript piece that overlaps the clip's time window.
export function getClipText(segments, start, end) {
  return segments
    .filter((segment) => segment.end > start && segment.start < end)
    .map((segment) => segment.text.trim())
    .join(" ");
}

const MAX_HOOK_LENGTH = 80;

/*
  Tidies one hook written by the AI so it can be drawn on the video:
  - emoji are removed (the video font has no emoji, they would show as empty boxes)
  - quotes around the whole line, hashtags and extra spaces are removed
  Returns "" when nothing usable is left or the line is too long to read in 3 seconds.
*/
export function cleanHook(text) {
  const cleaned = String(text ?? "")
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "")
    .replace(/#\w+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["“”'‘’]+|["“”'‘’]+$/g, "")
    .trim();

  return cleaned.length > MAX_HOOK_LENGTH ? "" : cleaned;
}

// Cleans the AI's hooks, drops the unusable and duplicate ones, keeps at most 3 (strongest first, as the AI wrote them).
export function cleanHooks(hooks) {
  const seen = new Set();
  const result = [];
  for (const hook of Array.isArray(hooks) ? hooks : []) {
    const cleaned = cleanHook(hook);
    const key = cleaned.toLowerCase();
    if (cleaned.length >= 5 && !seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result.slice(0, 3);
}

// Breaks a hook into lines of at most `maxChars` characters, at spaces. A very long word gets a line of its own.
export function wrapHook(text, maxChars) {
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && line.length + 1 + word.length > maxChars) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.join("\n");
}
