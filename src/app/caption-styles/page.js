import Link from "next/link";
import CaptionStyleCard from "@/components/caption-styles/CaptionStyleCard";
import { ArrowLeftIcon } from "@/components/icons";
import { CAPTION_SAFE_ZONE, CAPTION_STYLE_PRESETS } from "@/features/caption-styles/captionStylePresets";
import styles from "./page.module.css";

export const metadata = {
  title: "Caption styles - Video AI Dashboard",
};

/*
  A look at the caption style presets: /caption-styles
  The page only SHOWS the template in features/caption-styles/captionStylePresets.js, as still pictures.
  The same styles are used for the real captions: they are picked on each clip's card (see FinalPanel).
*/
export default function CaptionStylesPage() {
  return (
    <main className={styles.page}>
      <Link className={styles.backLink} href="/create">
        <ArrowLeftIcon size={16} />
        Back to dashboard
      </Link>

      <header className={styles.header}>
        <p className={styles.label}>Template preview</p>
        <h1 className={styles.title}>Caption styles</h1>
        <p className={styles.description}>
          {CAPTION_STYLE_PRESETS.length} looks for the captions and the hook line on a vertical clip, taken from the styles creators use most on
          TikTok, Reels and Shorts. This page only shows them as one still picture per style. The real captions use the same styles, and you pick one
          on the card of a clip when you make its final short.
        </p>
        <p className={styles.description}>
          The shaded strip at the bottom of each picture is where the apps put their own buttons and text ({CAPTION_SAFE_ZONE.bottomPercent}% of the
          height). The captions stay out of it and keep a {CAPTION_SAFE_ZONE.sidePercent}% margin on each side.
        </p>
      </header>

      <ul className={styles.grid}>
        {CAPTION_STYLE_PRESETS.map((preset) => (
          <li key={preset.id}>
            <CaptionStyleCard preset={preset} safeZone={CAPTION_SAFE_ZONE} />
          </li>
        ))}
      </ul>
    </main>
  );
}
