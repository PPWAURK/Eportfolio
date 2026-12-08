import type { Project } from '@/data/types';
import styles from './ProjectCover.module.css';

/** Big 1–2 letter monogram derived from the project's Latin-letter words. */
function monogram(title: string): string {
  const words = title.match(/[A-Za-z][A-Za-z'’]*/g) ?? [];
  if (words.length === 0) return '★';
  const first = words[0] ?? '';
  // An all-caps first word is an acronym brand (e.g. "ASFC") — use its own
  // first two letters rather than mixing in the next word.
  if (first.length >= 2 && first === first.toUpperCase()) {
    return first.slice(0, 2);
  }
  if (words.length >= 2) {
    const second = words[1] ?? '';
    return `${first[0] ?? ''}${second[0] ?? ''}`.toUpperCase();
  }
  return (first[0] ?? '★').toUpperCase();
}

export default function ProjectCover({ project }: { project: Project }) {
  const mark = monogram(project.t);
  const isFilm = project.cat === 'film';

  return (
    <div className={styles.cover} style={{ background: project.g }}>
      <div className={styles.grid} aria-hidden />
      <div className={styles.mark} aria-hidden>
        {mark}
      </div>
      <div className={styles.top}>
        <span className={styles.cat}>{project.catLabel}</span>
        <span className={styles.year}>{project.year}</span>
      </div>
      {isFilm && (
        <div className={styles.play} aria-hidden>
          ▶
        </div>
      )}
      <div className={styles.vignette} aria-hidden />
    </div>
  );
}
