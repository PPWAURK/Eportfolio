'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './Preloader.module.css';

export default function Preloader({ ready = true }: { ready?: boolean }) {
  const { lang } = useLang();
  // Always start hidden so server and client render the same initial HTML.
  // The decision to show is made after mount (below), avoiding hydration mismatch.
  const [visible, setVisible] = useState(false);
  const [count, setCount] = useState(0);
  const [done, setDone] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Show the preloader only once per session, decided client-side after hydration.
  useEffect(() => {
    // Deciding visibility after mount is intentional and SSR-safe: the cover is
    // shown at most once per session, chosen client-side after hydration.
    if (sessionStorage.getItem('pf.booted')) return;
    sessionStorage.setItem('pf.booted', '1');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisible(true);
  }, []);

  const finish = useCallback(() => {
    if (done || !ready) return;
    setDone(true);
    if (intervalRef.current) clearInterval(intervalRef.current);
    setTimeout(() => setVisible(false), 720);
  }, [done, ready]);

  useEffect(() => {
    if (!visible || done) return;

    let n = 0;
    intervalRef.current = setInterval(() => {
      n += Math.floor(8 + Math.random() * 16);
      if (n >= 100) {
        n = 100;
        if (intervalRef.current) clearInterval(intervalRef.current);
        setCount(n);
        // Do NOT auto-enter: the cover stays until the user clicks / presses a key.
        return;
      }
      setCount(n);
    }, 90);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [visible, done]);

  // Enter the site on any key press while the cover is showing.
  useEffect(() => {
    if (!visible || done) return;
    const onKey = () => finish();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, done, finish]);

  if (!visible) return null;

  return (
    <div
      className={`${styles.preloader} ${done ? styles.slideUp : ''}`}
      onClick={finish}
    >
      <div className={styles.name}>王世洪</div>
      <div className={styles.subtitle}>
        <span className={styles.label}>{dict.preloader.subtitle[lang]}</span>
        <span className={styles.counter}>{String(count).padStart(3, '0')}</span>
      </div>
      <span className={styles.skip}>{ready && count === 100 ? dict.preloader.enter[lang] : dict.room.loading[lang]}</span>
    </div>
  );
}
