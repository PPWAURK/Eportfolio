'use client';

import Link from 'next/link';
import { projects } from '@/data/projects';
import { useLang } from '@/i18n/context';
import { dict, pickTuple } from '@/i18n/dict';
import { SECTIONS } from '@/lib/sections';
import styles from './page.module.css';

/**
 * The home route is the room itself (see RoomShell). This is its text version:
 * what search engines, screen readers and browsers without WebGL get.
 */
export default function Home() {
  const { lang } = useLang();

  return (
    <div className={styles.intro}>
      <p className={styles.tag}>{dict.home.heroTag[lang]}</p>
      <h1 className={styles.title}>王世洪 · Shihong Wang</h1>
      <p className={styles.lead}>{dict.room.intro[lang]}</p>
      <p className={styles.bio}>{dict.home.bio[lang]}</p>
      <ul className={styles.links}>
        {SECTIONS.map(({ key, route }) => (
          <li key={key}>
            <Link href={route}>{dict.nav[key][lang]}</Link>
          </li>
        ))}
      </ul>
      <h2 className={styles.subtitle}>{dict.home.featuredTitle[lang]}</h2>
      <ul className={styles.projects}>
        {projects.map((project) => (
          <li key={project.slug}>
            <Link href={`/projects/${project.slug}`}>{project.t}</Link> — {pickTuple(project.desc, lang)}
          </li>
        ))}
      </ul>
    </div>
  );
}
