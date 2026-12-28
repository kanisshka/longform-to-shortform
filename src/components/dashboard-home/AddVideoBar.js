"use client";

import { useEffect, useRef, useState } from "react";
import { LinkIcon } from "@/components/icons";
import LoadingBar from "@/components/LoadingBar";
import { useAddVideo } from "@/components/useAddVideo";
import { takePendingVideo } from "@/features/add-video/pendingVideo";
import { checkVideoLink } from "@/features/video-link/linkRules";
import { platformOf } from "@/features/video-link/platforms";
import { ALLOWED_VIDEO_EXTENSIONS } from "@/features/viral-clip-detection/uploadRules";
import PlatformRow, { PlatformLogo } from "./PlatformLogos";
import styles from "./AddVideoBar.module.css";

// The box on Home: Upload, a link field and "Find clips" in one rounded bar. The video is added here, then the visitor chooses the look (see useAddVideo).
// Under it are the logos of the sites it accepts; a pasted link shows its site's logo in the field.
// A video asked for on the landing page before signing in is picked up here and started straight away (see pendingVideo.js).
export default function AddVideoBar() {
  const fileInputRef = useRef(null);
  const [link, setLink] = useState("");
  const { state, busy, addLink, addFile, clearError } = useAddVideo();
  const [askForFile, setAskForFile] = useState(false);
  const accepted = checkVideoLink(link).url; // set as soon as the field holds a link this app can use
  const platform = accepted ? platformOf(accepted) : null;

  useEffect(() => {
    // Run after the first paint (not inside the effect itself) so the page shows first and the progress then appears.
    const timer = setTimeout(() => {
      const pending = takePendingVideo();
      if (pending?.kind === "link") {
        setLink(pending.url);
        addLink(pending.url);
      } else if (pending?.kind === "file") {
        if (pending.file) addFile(pending.file);
        else setAskForFile(true); // the page was reloaded on the way here, so the file has to be chosen again
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once, when the dashboard opens
  }, []);

  return (
    <section className={styles.stage} aria-label="Add a video">
      <div className={styles.welcome}>
        <h1 className={styles.heading}>Start creating. Boost your content.</h1>
        <p className={styles.lead}>Drop in one long video and get shorts ready to post.</p>
      </div>
      <form
        className={styles.bar}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          addLink(link);
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ALLOWED_VIDEO_EXTENSIONS.join(",")}
          hidden
          onChange={(event) => {
            const file = event.target.files[0];
            event.target.value = "";
            addFile(file);
          }}
        />
        <button type="button" className={styles.upload} disabled={busy} onClick={() => fileInputRef.current.click()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
          </svg>
          Upload
        </button>
        <label htmlFor="home-link" className="visually-hidden">
          Video link
        </label>
        <span className={styles.linkField}>
        {platform?.paths ? (
          <PlatformLogo key={platform.name} platform={platform} size={22} className={styles.found} />
        ) : (
          <LinkIcon className={styles.linkIcon} size={20} />
        )}
        <input
          id="home-link"
          className={styles.input}
          type="url"
          placeholder="Paste a video link"
          value={link}
          disabled={busy}
          onChange={(event) => {
            setLink(event.target.value);
            clearError();
          }}
          aria-describedby="home-status"
        />
        </span>
        <button type="submit" className={styles.go} disabled={busy}>
          Find clips
        </button>
      </form>

      {busy && (
        <div className={styles.progress}>
          <LoadingBar percent={state.percent} label="Progress" />
        </div>
      )}
      <p id="home-status" className={styles.note} data-error={state.status === "error"} role={state.status === "error" ? "alert" : "status"}>
        {state.message || (askForFile ? "Signed in. Now choose your video file with Upload." : "")}
      </p>
      <PlatformRow />
    </section>
  );
}
