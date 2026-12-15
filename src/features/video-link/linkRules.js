/*
  Which video links can be pasted into the link field.

  Used in two places, like uploadRules.js:
  - the browser, to show an error at once, before anything is sent;
  - the server, which is the check that really counts (browser checks can be skipped).

  Only YouTube links are accepted. Downloading from any web address would let a visitor make our server
  fetch addresses inside our own network. The browser uses this file too, so it must not import anything server-only.
*/
const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"];
const SHORT_LINK_HOST = "youtu.be";

// Returns { url } with a cleaned-up link, or { error } with a message to show.
export function checkVideoLink(text) {
  const typed = String(text ?? "").trim();
  if (typed === "") return { error: "Paste a YouTube link first." };

  let link;
  try {
    link = new URL(typed);
  } catch {
    return { error: "That does not look like a link. Paste the whole address, starting with https://" };
  }
  if (link.protocol !== "https:" && link.protocol !== "http:") {
    return { error: "That does not look like a web link." };
  }

  const host = link.hostname.toLowerCase();
  const isShortLink = host === SHORT_LINK_HOST;
  if (!isShortLink && !YOUTUBE_HOSTS.includes(host)) {
    return { error: "Only YouTube links work for now." };
  }

  // The link must point to one video (a YouTube video id is always 11 letters, digits, - or _) (not a channel, a playlist or the home page).
  const parts = link.pathname.split("/").filter(Boolean);
  const videoId = isShortLink
    ? parts[0]
    : link.pathname === "/watch"
      ? link.searchParams.get("v")
      : ["shorts", "live", "embed"].includes(parts[0])
        ? parts[1]
        : null;
  if (!videoId || !/^[\w-]{11}$/.test(videoId)) {
    return { error: "This link does not point to one YouTube video." };
  }

  // Only the video id is kept: other parts of the link (playlist, time, tracking) are not needed.
  return { url: `https://www.youtube.com/watch?v=${videoId}` };
}
