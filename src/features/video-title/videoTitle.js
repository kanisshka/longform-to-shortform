/*
  A short, readable title for a video, made from the title or file name it came with.

  "My_Trip-to-Bali_FINAL_v3 [dQw4w9WgXcQ].mp4"                       -> "My Trip to Bali FINAL v3"
  "How I Built a $1M Business in 2 Years | Full Story (Official Video)" -> "How I Built a $1M Business in 2 Years"
  "IMG_20241203_142233.mp4"                                          -> "Your video"   (a camera name says nothing)

  The real name stays on the server; this is only what the person sees. No imports, so the page and the server can both use it.
*/
const MAX_LENGTH = 40;
const FALLBACK = "Your video";

export function friendlyVideoTitle(name, maxLength = MAX_LENGTH) {
  let title = String(name ?? "")
    .replace(/\.(mp4|mov|mkv|webm|avi|m4v)$/i, "") // the file ending
    .replace(/\[[^\]]*\]/g, " ") // [dQw4w9WgXcQ], [1080p]: ids and tags
    .replace(/\((?:[^)]*\b(?:official|hd|4k|1080p|720p|full|video|audio|lyrics?|trailer)\b[^)]*)\)/gi, " ") // (Official Video)
    .replace(/#\w+/g, " ") // #shorts
    .trim();

  // A name with no spaces at all uses _ - . instead of them: "my_trip-to-bali" -> "my trip to bali"
  if (!/\s/.test(title)) title = title.replace(/[_\-.]+/g, " ");
  title = title.replace(/_/g, " ").replace(/\s+/g, " ").trim();

  // "Title | Extra words" and "Title - Extra words": the first part is the title, if it is long enough to mean something
  const first = title.split(/\s[|–—-]\s|\s\/\/\s/)[0].trim();
  if (first.length >= 12) title = first;

  // A name of mostly numbers or a camera's name (IMG_1234, VID_2024..., PXL_..., 20241203_142233) says nothing
  const letters = (title.match(/\p{L}/gu) ?? []).length;
  if (letters < 3 || /^(img|vid|pxl|mov|dsc|screen ?recording|screenshot|video)\b[\s\d\-_.:]*$/i.test(title) || letters / title.length < 0.4) {
    return FALLBACK;
  }

  if (title.length > maxLength) {
    const cut = title.slice(0, maxLength + 1);
    const atWord = cut.lastIndexOf(" ");
    title = `${cut.slice(0, atWord > 15 ? atWord : maxLength).replace(/[\s,;:.\-–—]+$/, "")}…`;
  }
  return title.charAt(0).toUpperCase() + title.slice(1);
}
