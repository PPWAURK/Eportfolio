'use client';

import { useCallback, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import type { RoomHotspot, RoomHotspotKey } from './RoomScene';
import styles from './HeroRoom.module.css';

// three.js is heavy and WebGL-only: load it client-side, off the main bundle.
const RoomScene = dynamic(() => import('./RoomScene'), { ssr: false });

const ROUTES: Record<RoomHotspotKey, string> = {
  projects: '/projects',
  photos: '/photos',
  about: '/about',
  cv: '/cv',
  contact: '/contact',
};
const ORDER: RoomHotspotKey[] = ['projects', 'photos', 'about', 'cv', 'contact'];

/** Home-page hero: the room as a 3D menu. Each labelled object opens a section of the site. */
export default function HeroRoom() {
  const { lang } = useLang();
  const router = useRouter();
  const [night, setNight] = useState(false);
  const t = dict.home.room;

  const hotspots = useMemo<RoomHotspot[]>(
    () => ORDER.map((key) => ({ key, label: dict.nav[key][lang] })),
    [lang],
  );
  const open = useCallback((key: RoomHotspotKey) => router.push(ROUTES[key]), [router]);

  return (
    <div className={styles.panel} data-night={night}>
      <RoomScene standing={false} night={night} hotspots={hotspots} onHotspot={open} />
      <div className={styles.caption}>{t.hint[lang]}</div>
      <button
        type="button"
        className={styles.toggle}
        aria-pressed={night}
        onClick={() => setNight((value) => !value)}
      >
        {(night ? t.day : t.night)[lang]}
      </button>
    </div>
  );
}
