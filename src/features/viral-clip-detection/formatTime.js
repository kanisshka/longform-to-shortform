/*
  Turns seconds into a time like a video player shows it:
    65.43 -> "1:05"       (with a decimal place: formatTime(65.43, 1) -> "1:05.4")
    3725  -> "1:02:05"    (a video longer than an hour shows hours)

  The results page and the step scripts both use this, so it must not import anything server-only.
*/
export function formatTime(totalSeconds, decimals = 0) {
  // Count in whole units (seconds, or tenths of a second, ...) so rounding carries over
  // correctly: 59.96 seconds becomes "1:00", never "0:60".
  const unitsPerSecond = 10 ** decimals;
  const units = Math.round(totalSeconds * unitsPerSecond);

  const totalMinutes = Math.floor(units / (60 * unitsPerSecond));
  const seconds = (units % (60 * unitsPerSecond)) / unitsPerSecond;
  const secondsText = seconds.toFixed(decimals).padStart(decimals === 0 ? 2 : decimals + 3, "0");

  if (totalMinutes < 60) return `${totalMinutes}:${secondsText}`;

  const minutesText = String(totalMinutes % 60).padStart(2, "0");
  return `${Math.floor(totalMinutes / 60)}:${minutesText}:${secondsText}`;
}
