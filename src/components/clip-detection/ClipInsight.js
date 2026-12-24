"use client";

import { useEffect, useState } from "react";
import { getRecommendation } from "@/features/viral-score/combine";
import styles from "./ClipInsight.module.css";

/*
  "Why this short": opens in the edit window in place of the looks. It shows the viral score, a one-line verdict, and a plain explanation of
  the hook, the middle, the ending, what keeps people watching and what could be better (see features/clip-insight).
*/
const RATING_TEXT = { strong: "Strong", ok: "Fine", weak: "Weak" };

export default function ClipInsight({ jobId, rank, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let stopped = false;
    fetch(`/api/clip-detection/jobs/${jobId}/clips/${rank}/insight`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("failed"))))
      .then((loaded) => !stopped && setData(loaded))
      .catch(() => !stopped && setError(true));
    return () => {
      stopped = true;
    };
  }, [jobId, rank]);

  return (
    <div className={styles.insight}>
      <div className={styles.head}>
        <h3 className={styles.title}>Why this short</h3>
        <button type="button" className={styles.back} onClick={onClose}>
          Back to editing
        </button>
      </div>

      {!data && (
        <p className={styles.note} role={error ? "alert" : "status"}>
          {error ? "The explanation could not be made. Try again in a moment." : "Reading the short"}
        </p>
      )}

      {data && (
        <>
          <div className={styles.top}>
            {data.score !== null && (
              <div
                className={styles.score}
                style={{ "--tier": getRecommendation(data.score).color }}
                aria-label={`Viral score ${data.score} out of 100: ${getRecommendation(data.score).name}`}
              >
                <span className={styles.number}>{data.score}</span>
                <span className={styles.of}>/100</span>
                <span className={styles.word}>{getRecommendation(data.score).name}</span>
              </div>
            )}
            <p className={styles.verdict}>{data.verdict}</p>
          </div>

          <ol className={styles.flow}>
            {[
              ["Hook", data.hook],
              ["Middle", data.middle],
              ["Ending", data.ending],
            ].map(([name, part]) => (
              <li key={name} className={styles.step} data-rating={part.rating}>
                <div className={styles.stepHead}>
                  <span className={styles.stepName}>{name}</span>
                  <span className={styles.rating}>{RATING_TEXT[part.rating]}</span>
                </div>
                <p className={styles.text}>{part.text}</p>
              </li>
            ))}
          </ol>

          <div className={styles.lists}>
            <section>
              <h4 className={styles.listTitle}>Why it keeps people watching</h4>
              <ul className={styles.list}>
                {data.engaging.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
            <section>
              <h4 className={styles.listTitle}>How to make it better</h4>
              <ul className={styles.list}>
                {data.improve.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </section>
          </div>
          {data.source === "basic" && <p className={styles.note}>Written from the short&apos;s own numbers and words, because the AI was busy. Open this again later for a fuller read.</p>}
        </>
      )}
    </div>
  );
}
