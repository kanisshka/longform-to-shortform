// Used by the step scripts to print the chosen clips, best first.
import { formatTime } from "./formatTime.mjs";

export function printClips(clips) {
  for (const { rank, start, end, viralScore, hook, title, reason } of clips) {
    console.log(`#${rank}  ${viralScore}/100  (hook ${hook})  [${formatTime(start)} - ${formatTime(end)}]  ${(end - start).toFixed(0)} s  "${title}"`);
    console.log(`      ${reason}`);
  }
}
