'use client';
import ClipGrid from '@/components/clip-detection/ClipGrid';

/*
  The shorts marked with the heart, from every video, last marked first. items: getDashboard().favorites
  (features/dashboard/listVideos.js). A heart taken off here leaves the short in place until the list is next asked for, so a
  wrong tap can be undone.
*/
export default function Favorites({ items }) {
  return (
    <>
      <h1 className="title">Favorites</h1>
      {items.length ? (
        <div style={{ marginTop: '20px' }}>
          <ClipGrid tiles={items.map(({ jobId, clip }, i) => ({ key: `${jobId}-${clip.rank}`, jobId, clip: { ...clip, position: i + 1 } }))} />
        </div>
      ) : (
        <p className="lead" style={{ marginTop: '20px', maxWidth: '32em' }}>
          Nothing here yet. Press the heart on a short and it will be kept here.
        </p>
      )}
    </>
  );
}
