'use client';
import { useEffect, useState } from 'react';
import { myPlan, openUpgrade } from '@/features/plans/myPlan';
import styles from './UpgradeButton.module.css';

// Opens the upgrade pop-up: on Settings, and beside the message when a video is refused (`reason`, said again in the pop-up).
// `onTool` is for the tool's own pages (/create), which do not have the dashboard's button styles.
export default function UpgradeButton({ reason, onTool, style }) {
  // Beside a refusal it first asks whether there is a bigger plan at all: there is none above Studio, and a button that opens
  // nothing is worse than none. (Settings gives no reason: it has checked this itself.)
  const [offered, setOffered] = useState(!reason);
  useEffect(() => {
    if (reason) myPlan().then(({ offers }) => setOffered(offers.length > 0));
  }, [reason]);
  if (!offered) return null;
  return (
    <button type="button" className={onTool ? styles.onTool : 'main'} onClick={() => openUpgrade(reason)} style={{ minHeight: '44px', marginTop: '12px', padding: '0 24px', ...style }}>
      Upgrade
    </button>
  );
}
