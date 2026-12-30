'use client';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { myPlan } from '@/features/plans/myPlan';
import styles from './PlanLine.module.css';

// The one line about the person's plan ("Free trial · 1 video left"), in both sidebars. Asked again on every page.
export default function PlanLine() {
  const pathname = usePathname();
  const [line, setLine] = useState(null);

  useEffect(() => {
    let stale = false;
    myPlan().then((plan) => !stale && setLine(plan.line));
    return () => {
      stale = true;
    };
  }, [pathname]);

  return line ? <p className={styles.line}>{line}</p> : null;
}
