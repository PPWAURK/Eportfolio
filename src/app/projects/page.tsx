'use client';

import { useState } from 'react';
import ScrambleText from '@/components/ScrambleText';
import FlowingMenu from '@/components/FlowingMenu';
import { projects } from '@/data/projects';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './page.module.css';

type FilterKey = 'all' | 'photo' | 'dev' | 'film';

const FILTERS: { key: FilterKey; dictKey: 'filterAll' | 'filterPhoto' | 'filterDev' | 'filterFilm' }[] = [
  { key: 'all', dictKey: 'filterAll' },
  { key: 'photo', dictKey: 'filterPhoto' },
  { key: 'dev', dictKey: 'filterDev' },
  { key: 'film', dictKey: 'filterFilm' },
];

export default function ProjectsPage() {
  const { lang } = useLang();
  const [filter, setFilter] = useState<FilterKey>('all');

  const filtered = filter === 'all' ? projects : projects.filter((p) => p.cat === filter);

  const menuItems = filtered.map((p, i) => ({
    link: `/projects/${p.slug}`,
    idx: String(i + 1).padStart(2, '0'),
    title: p.t,
    meta: p.catLabel,
    year: p.year,
    color: p.fill,
  }));

  return (
    <>
      <div className={styles.header}>
        <div className={styles.label}>{dict.projects.label[lang]}</div>
        <h1 className={styles.title}>
          <ScrambleText text="PROJETS" />
        </h1>
        <div className={styles.filterRow}>
          <div className={styles.filters}>
            {FILTERS.map((f) => (
              <button
                key={f.key}
                className={`${styles.chip} ${filter === f.key ? styles.chipActive : ''}`}
                onClick={() => setFilter(f.key)}
              >
                {dict.projects[f.dictKey][lang]}
              </button>
            ))}
          </div>
          <div className={styles.count}>
            {String(filtered.length).padStart(2, '0')} {dict.projects.count[lang]}
          </div>
        </div>
      </div>
      <FlowingMenu items={menuItems} />
    </>
  );
}
