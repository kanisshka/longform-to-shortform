import { getRecommendation } from "@/features/viral-score/combine";
import styles from "./ScoreBadge.module.css";

// The recommendation for a short: its name on its colour. The word says it too, so nothing depends on colour alone.
// Pointing at it shows the score behind it.
export default function ScoreBadge({ score, className = "" }) {
  const { name, color } = getRecommendation(score);
  return (
    <span className={`${styles.badge} ${className}`} style={{ background: color }} title={`Viral score ${score} of 100`}>
      {name}
    </span>
  );
}
