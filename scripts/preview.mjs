// Used by the step scripts to print long text on one short line.
const DEFAULT_LIMIT = 45;

// "The first one is something I started loving because..." -> "The first one is something I started…"
export function beginningOf(text, limit = DEFAULT_LIMIT) {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit).replace(/\s+\S*$/, "")}…`;
}

// "...hundreds of new ideas you wouldn't have had otherwise." -> "…new ideas you wouldn't have had otherwise."
export function endingOf(text, limit = DEFAULT_LIMIT) {
  if (text.length <= limit) return text;
  return `…${text.slice(-limit).replace(/^\S*\s+/, "")}`;
}
