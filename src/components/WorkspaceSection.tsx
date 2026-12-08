'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './RoomScene.module.css';

// three.js is heavy and WebGL-only: load it client-side, off the main bundle.
const RoomScene = dynamic(() => import('./RoomScene'), { ssr: false });

export default function WorkspaceSection() {
  const { lang } = useLang();
  const [standing, setStanding] = useState(false);
  const [night, setNight] = useState(false);
  const t = dict.about.workspace;

  return (
    <section className={styles.section} aria-label={t.title[lang]}>
      <div className={styles.header}>
        <div>
          <div className={styles.tag}>{t.tag[lang]}</div>
          <h2 className={styles.title}>{t.title[lang]}</h2>
          <p className={styles.desc}>{t.desc[lang]}</p>
        </div>
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.button}
            aria-pressed={standing}
            onClick={() => setStanding((v) => !v)}
          >
            {(standing ? t.sit : t.stand)[lang]}
          </button>
          <button
            type="button"
            className={styles.button}
            aria-pressed={night}
            onClick={() => setNight((v) => !v)}
          >
            {(night ? t.day : t.night)[lang]}
          </button>
        </div>
      </div>
      <div className={styles.stageWrap}>
        <RoomScene standing={standing} night={night} />
        <div className={styles.hint}>{t.hint[lang]}</div>
      </div>
    </section>
  );
}
