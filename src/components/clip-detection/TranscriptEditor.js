"use client";

import { useEffect, useState } from "react";
import styles from "./TranscriptEditor.module.css";

/*
  Edit the words of one short. Every word the transcript heard is a small box with its time above it. The user fixes spelling by typing in a
  box (several words in one box share its time, an empty box removes the word). The times cannot be changed. "Save" sends the texts to
  the server (see the transcript route) and then `onSaved` makes the short again with the new words.
*/
const url = (jobId, rank) => `/api/clip-detection/jobs/${jobId}/clips/${rank}/transcript`;

function formatSeconds(seconds) {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds - minutes * 60).toFixed(1).padStart(4, "0")}`;
}

export default function TranscriptEditor({ jobId, rank, captionsOff = false, onSaved, onCancel }) {
  const [data, setData] = useState(null); // { edited, words }
  const [texts, setTexts] = useState([]);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stopped = false;
    fetch(url(jobId, rank), { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("failed"))))
      .then((loaded) => {
        if (stopped) return;
        setData(loaded);
        setTexts(loaded.words.map((word) => word.text));
      })
      .catch(() => !stopped && setError("The captions could not be loaded."));
    return () => {
      stopped = true;
    };
  }, [jobId, rank]);

  async function send(body) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch(url(jobId, rank), { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "failed");
      onSaved();
    } catch (problem) {
      setError(problem.message && problem.message !== "failed" ? problem.message : "The captions could not be saved. Try again.");
      setSaving(false);
    }
  }

  if (!data) {
    return (
      <div className={styles.editor}>
        <p className={styles.note} role={error ? "alert" : "status"}>
          {error ?? "Loading the captions"}
        </p>
        {error && (
          <button type="button" className={styles.secondary} onClick={onCancel}>
            Close
          </button>
        )}
      </div>
    );
  }

  const changed = texts.reduce((count, text, index) => count + (text.trim() !== data.words[index].text ? 1 : 0), 0);

  return (
    <div className={styles.editor}>
      <h3 className={styles.title}>Edit captions</h3>
      <p className={styles.note}>Fix any word by typing in it. The times stay the same. Save to put the new words in this short.</p>
      {captionsOff && <p className={styles.note}>Captions are off for this short. Your words are saved, and show once you pick a caption style.</p>}

      <div className={styles.words} role="group" aria-label="Words of this short">
        {data.words.map((word, index) => (
          <label key={index} className={styles.word} data-changed={texts[index].trim() !== word.text}>
            <span className={styles.time}>{formatSeconds(word.start)}</span>
            <input
              className={styles.input}
              value={texts[index]}
              size={Math.max(3, texts[index].length + 1)}
              onChange={(event) => setTexts(texts.map((text, i) => (i === index ? event.target.value : text)))}
              spellCheck
              aria-label={`Word at ${formatSeconds(word.start)}`}
              disabled={saving}
            />
          </label>
        ))}
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={saving || (changed === 0 && !data.edited)} onClick={() => send({ texts: texts.map((text) => text.trim()) })}>
          {saving ? "Saving" : changed > 0 ? `Save ${changed} change${changed === 1 ? "" : "s"}` : "Save"}
        </button>
        <button type="button" className={styles.secondary} disabled={saving} onClick={onCancel}>
          Cancel
        </button>
        {data.edited && (
          <button type="button" className={styles.link} disabled={saving} onClick={() => send({ texts: null })}>
            Back to the original
          </button>
        )}
      </div>
    </div>
  );
}
