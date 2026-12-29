'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { useAddVideo } from '@/components/useAddVideo';
import { takePendingVideo } from '@/features/add-video/pendingVideo';
import { signOut } from '@/features/auth/browserAuth';
import { deleteVideo } from '@/features/dashboard/actions';
import Dashboard from './Dashboard';

// Connects the designed Dashboard to the app. `initial` is what getDashboard() gave the server (features/dashboard/listVideos.js).

const ADDRESS = { home: '/dashboard', clips: '/videos', favorites: '/favorites' };
const WHILE_WORKING = 3000;
const WHILE_IDLE = 60_000; // keeps "Deletes in" and expired videos right on a page left open

// The videos as they are now: asked again often while one is being worked on, and when the page is looked at again.
function useLiveData(initial) {
  const [data, setData] = useState(initial);
  const reload = useCallback(async () => {
    try {
      const response = await fetch('/api/dashboard', { cache: 'no-store' });
      if (response.ok) setData(await response.json());
      // the login ran out, or was ended elsewhere: a full load, so nothing private stays in the page
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      else if (response.status === 401) window.location.assign('/login');
    } catch {
      // offline for a moment: what is on screen stays
    }
  }, []);

  const working = Boolean(data.job);
  useEffect(() => {
    const ask = () => !document.hidden && reload();
    const timer = setInterval(ask, working ? WHILE_WORKING : WHILE_IDLE);
    document.addEventListener('visibilitychange', ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', ask);
    };
  }, [working, reload]);

  return [data, reload];
}

// A video asked for on the landing page before signing in (see pendingVideo.js) is picked up here and started straight away.
function usePendingVideo(addLink, addFile) {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    // after the first paint, so the page shows first and the progress then appears
    const timer = setTimeout(() => {
      const pending = takePendingVideo();
      const show = (error) => setNotice(error.message);
      if (pending?.kind === 'link') addLink(pending.url, { atOnce: true }).catch(show); // no button was pressed here
      else if (pending?.file) addFile(pending.file).catch(show);
      // the page was reloaded on the way here, so the file has to be chosen again
      else if (pending?.kind === 'file') setNotice('Signed in. Now choose your video file with Upload.');
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once, when the dashboard opens
  }, []);
  return [notice, () => setNotice('')];
}

export default function DashboardView({ initial }) {
  const router = useRouter();
  const path = usePathname();
  const view = Object.keys(ADDRESS).find((name) => ADDRESS[name] === path) ?? 'home';
  const [data, reload] = useLiveData(initial);
  // a heart may have been pressed since these were read (coming back with the Back button shows the page as it was)
  useEffect(() => {
    if (view !== 'favorites') return;
    const timer = setTimeout(reload, 0);
    return () => clearTimeout(timer);
  }, [view, reload]);
  const { adding, addLink, addFile } = useAddVideo();
  const [notice, clearNotice] = usePendingVideo(addLink, addFile);

  return (
    <Dashboard
      projects={data.projects}
      favorites={data.favorites}
      job={data.job}
      returning={data.returning}
      adding={adding}
      notice={notice}
      view={view}
      onView={(next) => router.push(ADDRESS[next])}
      onLink={(url) => {
        clearNotice();
        return addLink(url);
      }}
      onUpload={(file) => {
        clearNotice();
        return addFile(file);
      }}
      onDelete={async (id) => {
        await deleteVideo(id);
        await reload();
      }}
      onLogout={signOut}
    />
  );
}
