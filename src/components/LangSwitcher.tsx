'use client';

import { LANGS, useLang } from '@/i18n/context';
import styles from './LangSwitcher.module.css';

export default function LangSwitcher() {
  const { lang, setLang } = useLang();

  return (
    <div className={styles.switcher} role="group" aria-label="Language">
      {LANGS.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          className={`${styles.option} ${lang === key ? styles.active : ''}`}
          aria-pressed={lang === key}
          onClick={() => setLang(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
