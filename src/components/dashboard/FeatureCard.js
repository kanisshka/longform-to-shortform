import styles from "./FeatureCard.module.css";

const STATUS_LABELS = {
  "in-development": "In development",
  "coming-soon": "Coming soon",
};

// `icon` is a component. Renaming it to `Icon` (capital I) lets us render it as <Icon />.
export default function FeatureCard({ title, description, icon: Icon, status }) {
  return (
    <article className={styles.card} data-status={status}>
      <span className={styles.iconTile}>
        <Icon />
      </span>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.description}>{description}</p>
      {/* Last in the HTML so screen readers read the title first.
          The CSS grid shows it in the top-right corner. */}
      {STATUS_LABELS[status] && <span className={styles.badge}>{STATUS_LABELS[status]}</span>}
    </article>
  );
}
