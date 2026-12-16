/*
  Download progress: turns the lines yt-dlp prints while downloading into one percentage (0 to 99).

  We ask yt-dlp to print one line every moment, in the form we choose with PROGRESS_TEMPLATE:
      PROGRESS <bytes downloaded so far> <total bytes> <estimated total bytes>
  A value yt-dlp does not know is printed as NA.

  A video from YouTube usually comes as TWO downloads, the picture and the sound, which are then joined.
  So the bytes start again from 0 when the second one begins. The tracker below notices that and adds the two
  together, so the bar goes from 0 to 99 once and never jumps back. (100 is shown by the caller, when the
  file is really finished.)
*/
export const PROGRESS_TEMPLATE = "download:PROGRESS %(progress.downloaded_bytes)s %(progress.total_bytes)s %(progress.total_bytes_estimate)s";

// `info` is yt-dlp's description of the video; it says which downloads are coming and about how big each is.
export function makeProgressTracker(info = {}) {
  const parts = Array.isArray(info.requested_formats) && info.requested_formats.length > 0 ? info.requested_formats : [info];
  const partSizes = parts.map((part) => Number(part.filesize || part.filesize_approx) || 0);
  const sizesKnown = partSizes.every((size) => size > 0);
  const expectedTotal = partSizes.reduce((sum, size) => sum + size, 0);

  let partIndex = 0; // which of the downloads we are in
  let bytesOfFinishedParts = 0;
  let lastDownloaded = 0;
  let lastTotal = 0;
  let lastPercent = 0;

  // Gives the new percentage for one line of yt-dlp output, or null when the line says nothing about progress.
  return function update(line) {
    const match = /^PROGRESS\s+(\S+)\s+(\S+)\s+(\S+)/.exec(String(line).trim());
    if (!match) return null;
    const [downloaded, exactTotal, estimatedTotal] = match.slice(1).map((value) => Number(value)); // "NA" becomes NaN
    if (!(downloaded >= 0)) return null;
    const total = exactTotal > 0 ? exactTotal : estimatedTotal > 0 ? estimatedTotal : 0;

    // The count went backwards: the next download has started.
    if (downloaded < lastDownloaded) {
      bytesOfFinishedParts += lastTotal || lastDownloaded;
      partIndex += 1;
    }
    lastDownloaded = downloaded;
    lastTotal = total;

    let fraction;
    if (sizesKnown) {
      fraction = (bytesOfFinishedParts + downloaded) / expectedTotal;
    } else if (total > 0) {
      fraction = (Math.min(partIndex, parts.length - 1) + downloaded / total) / parts.length; // every download counts the same
    } else {
      return null;
    }

    lastPercent = Math.max(lastPercent, Math.min(99, Math.floor(fraction * 100))); // only ever goes up
    return lastPercent;
  };
}
