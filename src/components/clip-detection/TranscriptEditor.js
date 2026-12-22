"use client";

import { useEffect, useState } from "react";
import { fitText, splitWords, toSteps } from "@/features/captions/captionSteps";
import styles from "./TranscriptEditor.module.css";

/*
  Edit the words of one short. They are shown as a few short paragraphs and edited like any text: fix a spelling, add a
  word, delete one. No times are shown. Every word keeps the time the transcript measured (see features/captions/captionSteps.js).
  "Save" sends the words to the server (see the transcript route) and then `onSaved` makes the short again with them.
*/
const url = (jobId, rank) => `/api/clip-detection/jobs/${jobId}/clips/${rank}/transcript`;
const tidy = (text) => splitWords(text).join(" ");

export default function TranscriptEditor({ jobId, rank, captionsOff = false, onSaved, onCancel }) {
  const [data, setData] = useState(null); // { edited, words, steps }
  const [typed, setTyped] = useState([]); // what each paragraph says now
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let stopped = false;
    fetch(url(jobId, rank), { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error("failed"))))
      .then((loaded) => {
        if (stopped) return;
        const steps = toSteps(loaded.words);
        setData({ ...loaded, steps });
        setTyped(steps.map((step) => step.text));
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

  const changed = data.steps.some((step, index) => tidy(typed[index]) !== step.text);

  // Only the paragraphs that changed are fitted back into their words' slots; the others stay exactly as they were.
  function save() {
    const texts = data.words.map((word) => word.text);
    data.steps.forEach(({ from, to, text }, index) => {
      if (tidy(typed[index]) !== text) texts.splice(from, to - from, ...fitText(texts.slice(from, to), typed[index]));
    });
    send({ texts });
  }

  return (
    <div className={styles.editor}>
      <h3 className={styles.title}>Edit captions</h3>
      <p className={styles.note}>Click into the text and fix it like any text. The timing is taken care of for you.</p>
      {captionsOff && <p className={styles.note}>Captions are off for this short. Your words are saved, and show once you pick a caption style.</p>}

      <div className={styles.steps} role="group" aria-label="Captions of this short">
        {data.steps.map((step, index) => (
          <textarea
            key={step.from}
            className={styles.step}
            data-changed={tidy(typed[index]) !== step.text}
            value={typed[index]}
            rows={Math.ceil(typed[index].length / 55) || 1}
            maxLength={600}
            onChange={(event) => setTyped(typed.map((text, i) => (i === index ? event.target.value : text)))}
            onKeyDown={(event) => event.key === "Enter" && event.preventDefault()} // one paragraph stays one paragraph
            aria-label={`Caption part ${index + 1} of ${data.steps.length}`}
            spellCheck
            disabled={saving}
          />
        ))}
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} disabled={saving || (!changed && !data.edited)} onClick={save}>
          {saving ? "Saving" : changed ? "Save changes" : "Save"}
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
