import { PLATFORMS } from "@/features/video-link/platforms";
import styles from "./PlatformLogos.module.css";

// One site's logo, drawn straight into the page, so nothing extra is downloaded.
export function PlatformLogo({ platform, size = 20, className }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {platform.paths.map(([drawing, color]) => (
        <path key={color} d={drawing} fill={color} />
      ))}
    </svg>
  );
}

// "Works with" and the logos of the sites a link can be pasted from. Sites without a logo are named after them.
export default function PlatformRow() {
  const drawn = PLATFORMS.filter((platform) => platform.paths);
  const named = PLATFORMS.filter((platform) => !platform.paths).map((platform) => platform.name);
  return (
    <div className={styles.sites}>
      <span className={styles.label}>Works with</span>
      <ul className={styles.logos}>
        {drawn.map((platform, index) => (
          <li key={platform.name} className={styles.logo} style={{ "--n": index }} title={platform.name}>
            <PlatformLogo platform={platform} />
            <span className="visually-hidden">{platform.name}</span>
          </li>
        ))}
      </ul>
      {named.length > 0 && <span className={styles.label}>+ {named.join(" and ")}</span>}
    </div>
  );
}
