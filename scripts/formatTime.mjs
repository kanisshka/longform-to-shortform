// The step scripts print times with one decimal place: 65.43 -> "1:05.4"
import { formatTime as format } from "../src/features/viral-clip-detection/formatTime.js";

export function formatTime(totalSeconds) {
  return format(totalSeconds, 1);
}
