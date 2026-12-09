import { FocusIcon, GaugeIcon, ScissorsIcon, TextIcon } from "@/components/icons";
import FeatureCard from "./FeatureCard";
import styles from "./FeatureGrid.module.css";

/*
  The four AI tools, in the order we plan to build them.
  status "ready"          = finished feature (no badge).
  status "in-development" = the feature we are building now (highlighted).
  status "coming-soon"    = visible, but no functionality yet.
*/
const FEATURES = [
  {
    id: "viral-clip-detection",
    title: "AI Viral Clip Detection",
    description: "Discover the most engaging and interesting moments from your long videos.",
    icon: ScissorsIcon,
    status: "ready",
  },
  {
    id: "hook-overlay",
    title: "AI Hook Overlay",
    description: "Generate attention-grabbing hooks for your video clips.",
    icon: TextIcon,
    status: "coming-soon",
  },
  {
    id: "viral-score-analysis",
    title: "Viral Score Analysis",
    description: "Analyze your clips and understand their engagement potential.",
    icon: GaugeIcon,
    status: "coming-soon",
  },
  {
    id: "ai-reframe",
    title: "AI Reframe (Auto-Zoom)",
    description: "Automatically adjust video framing to keep the subject in focus.",
    icon: FocusIcon,
    status: "coming-soon",
  },
];

export default function FeatureGrid() {
  return (
    <section aria-label="AI tools">
      <ul className={styles.grid}>
        {FEATURES.map((feature) => (
          <li key={feature.id}>
            <FeatureCard
              title={feature.title}
              description={feature.description}
              icon={feature.icon}
              status={feature.status}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
