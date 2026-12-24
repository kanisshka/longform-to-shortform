/*
  Which video links can be pasted into the link field.

  Used in two places, like uploadRules.js:
  - the browser, to show an error at once, before anything is sent;
  - the server, which is the check that really counts (browser checks can be skipped).

  Only the video sites below are accepted, not "any address": a visitor could otherwise make our server fetch addresses
  inside our own network. The browser uses this file too, so it must not import anything server-only.
*/
// (Vimeo is not here: since 2026 it asks for a signed-in account even for public videos.)
export const SUPPORTED_SITES = "YouTube, Twitch, Kick, Google Drive, Dropbox, Loom, Rumble, Dailymotion, Wistia, Vidyard or Streamable";

const YOUTUBE_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"];
const SHORT_LINK_HOST = "youtu.be";
const OTHER_HOSTS = [
  "twitch.tv", "www.twitch.tv", "m.twitch.tv", "clips.twitch.tv",
  "kick.com", "www.kick.com",
  "drive.google.com",
  "dropbox.com", "www.dropbox.com",
  "loom.com", "www.loom.com",
  "rumble.com", "www.rumble.com",
  "dailymotion.com", "www.dailymotion.com", "dai.ly",
  "streamable.com",
  "fast.wistia.net", "wistia.com", "vidyard.com",
];
const HOST_ENDINGS = [".wistia.com", ".vidyard.com"]; // on these sites every customer has an address of their own

// Returns { url } with a cleaned-up link, or { error } with a message to show.
export function checkVideoLink(text) {
  const typed = String(text ?? "").trim();
  if (typed === "") return { error: "Paste a video link first." };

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
  const isYouTube = isShortLink || YOUTUBE_HOSTS.includes(host);
  if (!isYouTube && !OTHER_HOSTS.includes(host) && !HOST_ENDINGS.some((ending) => host.endsWith(ending))) {
    return { error: `Paste a link from ${SUPPORTED_SITES}.` };
  }
  // A name, password or port number has no place in a link to a video.
  if (link.username || link.password || link.port) return { error: "That does not look like a web link." };

  if (!isYouTube) {
    if (link.pathname === "/") return { error: "This link does not point to one video." };
    if (host === "vidyard.com") link.hostname = "share.vidyard.com"; // yt-dlp reads Vidyard's videos only at such an address
    link.hash = "";
    return { url: link.href }; // kept whole: Google Drive and Dropbox links need what comes after the "?"
  }

  // The link must point to one video (a YouTube video id is always 11 letters, digits, - or _), not a channel, a playlist or the home page.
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
