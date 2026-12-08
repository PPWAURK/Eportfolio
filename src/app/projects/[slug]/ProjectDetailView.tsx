'use client';

import Link from 'next/link';
import type { Project } from '@/data/types';
import { useLang } from '@/i18n/context';
import { dict, pickTuple } from '@/i18n/dict';
import styles from './page.module.css';

export default function ProjectDetailView({ project }: { project: Project }) {
  const { lang } = useLang();
  const images = project.images ?? [];

  return (
    <div className={styles.detail}>
      <div className={styles.breadcrumb}>
        <Link href="/projects" className={styles.breadcrumbLink}>
          {dict.projectDetail.breadcrumb[lang]}
        </Link>
        <span className={styles.breadcrumbSep}> / </span>
        <span className={styles.breadcrumbCurrent}>{project.t}</span>
      </div>
      <div className={styles.catLabel}>
        {project.catLabel} · {project.year}
      </div>
      <h1 className={styles.title}>{project.t}</h1>
      <div className={styles.metaGrid}>
        <div>
          <div className={styles.metaLabel}>{dict.projectDetail.role[lang]}</div>
          <div className={styles.metaValue}>{project.role[lang]}</div>
        </div>
        <div>
          <div className={styles.metaLabel}>{dict.projectDetail.client[lang]}</div>
          <div className={styles.metaValue}>{project.client[lang]}</div>
        </div>
        <div>
          <div className={styles.metaLabel}>{dict.projectDetail.year[lang]}</div>
          <div className={styles.metaValue}>{project.year}</div>
        </div>
        <div>
          <div className={styles.metaLabel}>{dict.projectDetail.tags[lang]}</div>
          <div className={styles.metaValue}>{project.tags.join(' · ')}</div>
        </div>
      </div>
      <div className={styles.descGrid}>
        <p className={styles.descZh}>{pickTuple(project.desc, lang)}</p>
        <div>
          {project.link && (
            <div className={styles.links}>
              <span className={styles.linkPrimary}>{dict.projectDetail.viewWork[lang]}</span>
              {project.repo && <span className={styles.linkSecondary}>GitHub ↗</span>}
            </div>
          )}
        </div>
      </div>
      {project.video && (
        <div className={styles.videoWrap}>
          <video
            src={project.video}
            className={styles.video}
            controls
            playsInline
            preload="metadata"
          >
            <track kind="captions" />
          </video>
        </div>
      )}
      {images.length > 0 && (
        <div className={styles.gallery}>
          {images.map((src, k) => (
            <div
              key={k}
              className={styles.galleryItem}
              style={{
                background: project.g,
                gridColumn: k === 0 ? '1 / -1' : undefined,
                aspectRatio: k === 0 ? '16 / 10' : '4 / 3',
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={src}
                alt={`${project.t} — ${k + 1}`}
                className={styles.galleryImg}
                loading="lazy"
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
