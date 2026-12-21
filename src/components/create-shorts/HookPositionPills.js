"use client";

import { HOOK_POSITIONS } from "@/features/hook-overlay/hookStylePresets";
import styles from "./HookPositionPills.module.css";

// Top / Middle / Bottom: where the hook sits on the cover page, or (with `positions` and `label`) where the captions sit.
export default function HookPositionPills({ value, onChange, positions = HOOK_POSITIONS, label = "Position on the cover page" }) {
  return (
    <div className={styles.positions} role="radiogroup" aria-label={label}>
      <span className={styles.label}>{label}</span>
      {positions.map((position) => (
        <button key={position.id} type="button" role="radio" aria-checked={value === position.id} className={styles.position} onClick={() => onChange(position.id)}>
          {position.name}
        </button>
      ))}
    </div>
  );
}
