'use client';

import Link from 'next/link';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './Footer.module.css';

export default function Footer() {
  const { lang } = useLang();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className={styles.footer}>
      <div className={styles.top}>
        <div>
          <div className={styles.ctaLabel}>
            {dict.footer.ctaLabel[lang]}
          </div>
          <Link href="/contact" className={styles.ctaTitle}>
            {dict.footer.ctaTitle[lang]}
          </Link>
        </div>
        <div className={styles.social}>
          <a
            href="https://www.instagram.com/wsh.photo/"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.socialLink}
          >
            Instagram
          </a>
          <a
            href="https://github.com/Paneed"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.socialLink}
          >
            GitHub
          </a>
        </div>
      </div>
      <div className={styles.bottom}>
        <span>{dict.footer.rights[lang]}</span>
        <button onClick={scrollToTop} className={styles.backToTop}>
          {dict.footer.backToTop[lang]}
        </button>
      </div>
    </footer>
  );
}
