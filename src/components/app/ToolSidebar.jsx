'use client';
import { usePathname, useRouter } from 'next/navigation';
import './app.css';
import Sidebar, { ADDRESS } from './Sidebar';

/*
  Home's own sidebar on the tool's other pages (a video's shorts, making new ones). The wrapper takes no room of its own: it
  is there so the sidebar gets its styles (.ls-dash, app.css) and nothing else on the page does.
*/
export default function ToolSidebar() {
  const path = usePathname();
  const router = useRouter();
  return (
    <div className="ls-dash" style={{ display: 'contents' }}>
      <Sidebar view={path.startsWith('/clip-detection/') ? 'clips' : undefined} go={(place) => router.push(ADDRESS[place])} />
    </div>
  );
}
