import UploadVideoButton from "@/components/clip-detection/UploadVideoButton";
import { LinkIcon } from "@/components/icons";
import styles from "./VideoInput.module.css";

// The Analyze button points to this note, so screen readers also hear why it is disabled.
const LINK_NOTE_ID = "link-input-note";

/*
  The two ways to bring in a video: paste a link or upload a file.

  Uploading a video starts AI Viral Clip Detection and opens the page with its progress and results.
  Link support comes later, so Analyze stays disabled and the note says so.
*/
export default function VideoInput() {
  return (
    <section className={styles.videoInput} aria-label="Add a video">
      <form className={styles.linkForm}>
        <LinkIcon className={styles.linkIcon} size={18} />
        <input
          className={styles.linkInput}
          type="url"
          name="videoUrl"
          placeholder="Paste your video link here..."
          aria-label="Video link"
        />
        <button
          className={styles.analyzeButton}
          type="submit"
          disabled
          aria-describedby={LINK_NOTE_ID}
        >
          Analyze
        </button>
      </form>
      <p id={LINK_NOTE_ID} className={styles.linkNote}>
        Link analysis is not available yet.
      </p>

      <p className={styles.separator}>or</p>

      <UploadVideoButton buttonClassName={styles.uploadButton} />
    </section>
  );
}
