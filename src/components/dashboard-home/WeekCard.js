import styles from "./Home.module.css";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// "This week": planning and posting clips is not built yet. The card is here so the page is complete, and says so plainly.
export default function WeekCard() {
  return (
    <section className={styles.card} aria-labelledby="week-heading">
      <p id="week-heading" className={styles.cardLabel}>
        This week <span className={styles.soonTag}>Soon</span>
      </p>
      <ul className={styles.days} aria-hidden="true">
        {DAYS.map((day) => (
          <li key={day}>
            <span>{day}</span>
            <span className={styles.day}>open</span>
          </li>
        ))}
      </ul>
      <p className={styles.cardText}>Plan your clips across the week and post them from here. This is coming soon. For now, download each short and post it yourself.</p>
    </section>
  );
}
