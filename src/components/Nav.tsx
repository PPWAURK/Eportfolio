'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import LangSwitcher from './LangSwitcher';
import styles from './Nav.module.css';

const NAV_LINKS = [
  { href: '/', key: 'home' },
  { href: '/projects', key: 'projects' },
  { href: '/photos', key: 'photos' },
  { href: '/about', key: 'about' },
  { href: '/cv', key: 'cv' },
  { href: '/contact', key: 'contact' },
] as const;

export default function Nav() {
  const pathname = usePathname();
  const { lang } = useLang();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <nav className={styles.nav}>
      <Link href="/" className={styles.brand}>
        王世洪™
      </Link>
      <div className={styles.links}>
        {NAV_LINKS.map((link) => (
          <Link
            key={link.key}
            href={link.href}
            className={`${styles.link} ${isActive(link.href) ? styles.active : ''}`}
          >
            {dict.nav[link.key][lang]}
          </Link>
        ))}
      </div>
      <div className={styles.right}>
        <LangSwitcher />
        <span className={styles.available}>● {dict.nav.available[lang]}</span>
        <Link href="/cv.pdf" className={styles.cvButton}>
          {dict.nav.downloadCv[lang]}
        </Link>
      </div>
    </nav>
  );
}
