import Link from "next/link";
import { formatTime } from "@/features/viral-clip-detection/formatTime";
import styles from "./Home.module.css";

// "Recent videos": a row for each video, the newest first. A whole row opens the video.
export default function RecentVideos({ videos }) {
  return (
    <section className={styles.section} aria-labelledby="recent-heading">
      <h2 id="recent-heading" className={styles.h2}>
        Recent videos
      </h2>
      {videos.length === 0 ? (
        <p className={styles.empty}>No videos yet. Paste a link or upload a file above.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Video</th>
                <th scope="col" className={styles.num}>Length</th>
                <th scope="col" className={styles.num}>Moments</th>
                <th scope="col" className={styles.num}>Shorts</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {videos.map((video) => (
                <tr key={video.jobId}>
                  <td>
                    <Link className={styles.videoLink} href={`/clip-detection/${video.jobId}`}>
                      {video.title}
                    </Link>
                    <span className={styles.videoMeta}>
                      {video.source} · added {video.added}
                    </span>
                  </td>
                  <td className={styles.num}>{video.durationSeconds ? formatTime(video.durationSeconds) : "–"}</td>
                  <td className={styles.num}>{video.moments ?? "–"}</td>
                  <td className={styles.num}>{video.shortsTotal > 0 ? `${video.shortsDone} of ${video.shortsTotal}` : "–"}</td>
                  <td>
                    <span className={styles.status} data-state={video.state}>
                      {video.state === "processing" && <span className={styles.liveDot} />}
                      {video.statusText}
                    </span>
                    {video.state === "failed" && <span className={styles.videoMeta}>{video.error}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
