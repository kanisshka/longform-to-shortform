'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { markWelcomed } from '@/features/auth/browserAuth';
import { choosePlan, myPlan, takeChosenPlan, UPGRADE_EVENT } from '@/features/plans/myPlan';
import { usedUp } from '@/features/plans/planRules';

const SHOWN = 'upgrade-shown'; // this tab has had the pop-up by itself once: not again on every page

/*
  The person's plan for the sidebar, asked again on every page, and whether the plans pop-up is open.
  `popup` is null, or { reason, byItself, welcome, chosen }. It opens by itself the first time someone signs in (their free
  trial), after a plan picked on the home page, and once the plan is used up and no video is still being made, but never
  over a video's own shorts.
*/
export function usePlan() {
  const pathname = usePathname();
  const router = useRouter();
  const [mine, setMine] = useState({ account: null, line: null, offers: [] });
  const [popup, setPopup] = useState(null);

  // Switches to a plan (testing only), and draws the page again so Settings shows it too.
  const take = useCallback(
    async (planId) => {
      setMine(await choosePlan(planId));
      setPopup((open) => open && { chosen: true });
      router.refresh();
    },
    [router],
  );

  useEffect(() => {
    let stale = false;
    myPlan().then((next) => {
      if (stale) return;
      setMine(next);
      const { account, offers, firstTime } = next;
      if (pathname.startsWith('/clip-detection/') || !account || !offers?.length) return;
      const name = takeChosenPlan();
      const picked = next.testing && offers.find((plan) => plan.name === name);
      if (picked) {
        take(picked.id).then(() => setPopup({ chosen: true })).catch((error) => setPopup({ reason: error.message }));
        return;
      }
      if (firstTime) {
        setPopup({ welcome: true });
        markWelcomed().catch((error) => console.warn(error.message)); // not worth troubling anyone: it shows once more
        return;
      }
      if (!usedUp(account) || account.working || sessionStorage.getItem(SHOWN)) return;
      sessionStorage.setItem(SHOWN, '1');
      setPopup((open) => open ?? { byItself: true });
    });
    return () => {
      stale = true;
    };
  }, [pathname, take]);

  useEffect(() => {
    const open = (event) => setPopup({ reason: event.detail });
    window.addEventListener(UPGRADE_EVENT, open);
    return () => window.removeEventListener(UPGRADE_EVENT, open);
  }, []);

  return { ...mine, popup, take, close: () => setPopup(null) };
}
