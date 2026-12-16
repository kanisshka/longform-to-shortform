import UploadVideoButton from "@/components/clip-detection/UploadVideoButton";
import LinkVideoForm from "./LinkVideoForm";
import styles from "./VideoInput.module.css";

/*
  The two ways to bring in a video: paste a link or upload a file.

  Uploading a video starts AI Viral Clip Detection and opens the page with its progress and results.
  Pasting a YouTube link downloads the video and starts the same detection (see LinkVideoForm).
*/
export default function VideoInput() {
  return (
    <section className={styles.videoInput} aria-label="Add a video">
      <LinkVideoForm />

      <p className={styles.separator}>or</p>

      <UploadVideoButton buttonClassName={styles.uploadButton} />
    </section>
  );
}
