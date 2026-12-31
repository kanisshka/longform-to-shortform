'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { myPlan, UPGRADE_EVENT } from '@/features/plans/myPlan';
import { usedUp } from '@/features/plans/planRules';

const SHOWN = 'upgrade-shown'; // this tab has had the pop-up by itself once: not again on every page

/*
  The person's plan for the sidebar, asked again on every page, and whether the upgrade pop-up is open.
  `popup` is null, or { reason, byItself }. It opens by itself once the plan is used up and no video is still being made,
  but never over a video's own shorts.
*/
export function usePlan() {
  const pathname = usePathname();
  const [mine, setMine] = useState({ account: null, line: null, offers: [] });
  const [popup, setPopup] = useState(null);

  useEffect(() => {
    let stale = false;
    myPlan().then((next) => {
      if (stale) return;
      setMine(next);
      const { account, offers } = next;
      if (pathname.startsWith('/clip-detection/') || !account || !offers?.length) return;
      if (!usedUp(account) || account.working || sessionStorage.getItem(SHOWN)) return;
      sessionStorage.setItem(SHOWN, '1');
      setPopup((open) => open ?? { byItself: true });
    });
    return () => {
      stale = true;
    };
  }, [pathname]);

  useEffect(() => {
    const open = (event) => setPopup({ reason: event.detail });
    window.addEventListener(UPGRADE_EVENT, open);
    return () => window.removeEventListener(UPGRADE_EVENT, open);
  }, []);

  return { ...mine, popup, close: () => setPopup(null) };
}
