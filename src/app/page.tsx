'use client';

import Link from 'next/link';
import { useState } from 'react';
import ScrambleText from '@/components/ScrambleText';
import ScrollVelocity from '@/components/ScrollVelocity';
import MagneticWrapper from '@/components/MagneticWrapper';
import CircularText from '@/components/CircularText';
import StarBorder from '@/components/StarBorder';
import ProjectCover from '@/components/ProjectCover';
import HeroRoom from '@/components/HeroRoom';
import { projects } from '@/data/projects';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './page.module.css';

export default function Home() {
  const { lang } = useLang();
  const [hoveredProject, setHoveredProject] = useState(0);
  const featured = projects.slice(0, 5);
  const active = projects[hoveredProject];

  return (
    <>
      {/* Hero */}
      <div className={styles.hero}>
        <div className={styles.heroText}>
        <div className={styles.heroTag}>
          {dict.home.heroTag[lang]}
        </div>
        <h1 className={styles.heroTitle}>
          <ScrambleText text="CODE" />
        </h1>
        <h1 className={styles.heroTitleRow}>
          <ScrambleText text="PHOTO" />
          <CircularText text="OPEN ★ 2026 ★ PARIS ★ " />
        </h1>
        <div className={styles.heroDesc}>
          <p className={styles.descZh}>{dict.home.bio[lang]}</p>
        </div>
        <div className={styles.heroCta}>
          <MagneticWrapper>
            <StarBorder>
              <Link href="/projects" className={styles.ctaPrimary}>
                {dict.home.ctaProjects[lang]}
              </Link>
            </StarBorder>
          </MagneticWrapper>
          <MagneticWrapper>
            <Link href="/cv.pdf" className={styles.ctaSecondary}>
              {dict.home.ctaCv[lang]}
            </Link>
          </MagneticWrapper>
        </div>
        </div>
        <div className={styles.heroRoom}>
          <HeroRoom />
        </div>
      </div>

      {/* Scroll-velocity marquee */}
      <ScrollVelocity />

      {/* Featured Projects */}
      <div className={styles.featured}>
        <div className={styles.featuredHeader}>
          <div>
            <div className={styles.featuredLabel}>
              {dict.home.featuredLabel[lang]}
            </div>
            <div className={styles.featuredTitle}>{dict.home.featuredTitle[lang]}</div>
          </div>
          <Link href="/projects" className={styles.featuredAll}>
            {dict.home.featuredAll[lang]}
          </Link>
        </div>
        <div className={styles.featuredGrid}>
          {/* Preview panel */}
          <Link href={`/projects/${active.slug}`} className={styles.previewWrap}>
            <div className={styles.preview}>
              <ProjectCover project={active} />
            </div>
            <div className={styles.previewMeta}>
              <div className={styles.previewTitle}>{active.t}</div>
              <div className={styles.previewType}>{active.catLabel}</div>
            </div>
          </Link>
          {/* List */}
          <div
            className={styles.projectList}
            onMouseLeave={() => setHoveredProject(0)}
          >
            {featured.map((p, i) => (
              <Link
                key={p.slug}
                href={`/projects/${p.slug}`}
                className={styles.projectRow}
                style={{
                  opacity: hoveredProject === i ? 1 : 0.4,
                  paddingLeft: hoveredProject === i ? 14 : 4,
                }}
                onMouseEnter={() => setHoveredProject(i)}
              >
                <span className={styles.projectNum}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className={styles.projectName}>{p.t}</span>
                <span className={styles.projectTag}>{p.catLabel}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* About teaser */}
      <div className={styles.aboutTeaser}>
        <div className={styles.aboutLabel}>{dict.home.aboutLabel[lang]}</div>
        <p className={styles.aboutText}>{dict.home.aboutText[lang]}</p>
        <Link href="/about" className={styles.aboutLink}>
          {dict.home.aboutLink[lang]}
        </Link>
      </div>
    </>
  );
}
