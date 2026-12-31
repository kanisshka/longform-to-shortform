'use client';
import { openUpgrade } from '@/features/plans/myPlan';

// Opens the upgrade pop-up, from a page that is drawn on the server (Settings).
export default function UpgradeButton() {
  return (
    <button type="button" className="main" onClick={() => openUpgrade()} style={{ minHeight: '44px', marginTop: '12px', padding: '0 24px' }}>
      Upgrade
    </button>
  );
}
