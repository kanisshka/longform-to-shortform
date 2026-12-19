/*
  A video a visitor asked for on the landing page before signing in. Nothing is downloaded or uploaded there: the choice is remembered
  in this browser tab (sessionStorage), the visitor goes to the login page, and the dashboard picks it up and starts the real work.
  A pending video is { kind: "link", url } or { kind: "file" } (a file cannot be carried across pages, so the dashboard asks for it again).
*/
const KEY = "longshort:pending-video";

export function savePendingVideo(pending) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(pending));
  } catch {
    // Storage is blocked: the visitor simply adds the video again on the dashboard.
  }
}

// Reads the pending video and forgets it, so it is only used once.
export function takePendingVideo() {
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const pending = raw ? JSON.parse(raw) : null;
    if (pending?.kind === "link" && typeof pending.url === "string") return pending;
    if (pending?.kind === "file") return pending;
  } catch {
    // Nothing usable was saved.
  }
  return null;
}
