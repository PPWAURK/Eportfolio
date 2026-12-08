'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './WipeTransition.module.css';

type NavKey = keyof typeof dict.nav;

const ROUTES: { match: string; key: NavKey }[] = [
  { match: '/', key: 'home' },
  { match: '/projects', key: 'projects' },
  { match: '/photos', key: 'photos' },
  { match: '/about', key: 'about' },
  { match: '/cv', key: 'cv' },
  { match: '/contact', key: 'contact' },
];

function routeKey(pathname: string): NavKey | null {
  for (const { match, key } of ROUTES) {
    if (match === '/' ? pathname === '/' : pathname.startsWith(match)) return key;
  }
  return null;
}

export default function WipeTransition() {
  const pathname = usePathname();
  const { lang } = useLang();
  const prevPath = useRef(pathname);
  const [phase, setPhase] = useState<'idle' | 'enter' | 'exit'>('idle');
  const [navKey, setNavKey] = useState<NavKey | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (pathname === prevPath.current) return;
    prevPath.current = pathname;

    setNavKey(routeKey(pathname));
    setPhase('enter');

    timeoutRef.current = setTimeout(() => {
      setPhase('exit');

      timeoutRef.current = setTimeout(() => {
        setPhase('idle');
      }, 440);
    }, 440);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [pathname]);

  if (phase === 'idle') return <div className={styles.overlay} />;

  const primary = navKey ? dict.nav[navKey][lang] : '';
  const secondary = navKey ? dict.nav[navKey][lang === 'fr' ? 'en' : 'fr'] : '';

  return (
    <div className={`${styles.overlay} ${styles[phase]}`}>
      <div className={styles.labelContainer}>
        <div className={styles.labelZh}>{primary}</div>
        <div className={styles.labelFr}>{secondary}</div>
      </div>
    </div>
  );
}
