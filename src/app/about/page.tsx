'use client';

import ScrambleText from '@/components/ScrambleText';
import Marquee from '@/components/Marquee';
import WorkspaceSection from '@/components/WorkspaceSection';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './page.module.css';

export default function AboutPage() {
  const { lang } = useLang();
  return (
    <>
      <div className={styles.container}>
        <div className={styles.tag}>{dict.about.tag[lang]}</div>
        <h1 className={styles.title}>
          <ScrambleText text="ABOUT" />
        </h1>
        <div className={styles.grid}>
          {/* Left column - sticky */}
          <div className={styles.leftCol}>
            <div className={styles.portrait}>
              <div className={styles.portraitLabel}>{dict.about.portraitLabel[lang]}</div>
            </div>
            <div className={styles.stats}>
              <div>
                <div className={styles.statValue}>M1</div>
                <div className={styles.statLabel}>{dict.about.statCyber[lang]}</div>
              </div>
              <div>
                <div className={`${styles.statValue} ${styles.statValueSm}`}>Paris</div>
                <div className={styles.statLabel}>{dict.about.statBased[lang]}</div>
              </div>
              <div>
                <div className={`${styles.statValue} ${styles.statValueLg}`}>3</div>
                <div className={styles.statLabel}>{dict.about.statLangs[lang]}</div>
              </div>
            </div>
          </div>

          {/* Right column - content */}
          <div className={styles.rightCol}>
            <p className={styles.bioCn}>{dict.about.bio[lang]}</p>

            <div className={styles.approachHeader}>{dict.about.approachHeader[lang]}</div>
            <div className={styles.approachList}>
              <div className={styles.approachItem}>
                <span className={styles.approachNum}>01</span>
                <div>
                  <div className={styles.approachTitle}>{dict.about.approach1Title[lang]}</div>
                  <div className={styles.approachDesc}>{dict.about.approach1Desc[lang]}</div>
                </div>
              </div>
              <div className={styles.approachItem}>
                <span className={styles.approachNum}>02</span>
                <div>
                  <div className={styles.approachTitle}>{dict.about.approach2Title[lang]}</div>
                  <div className={styles.approachDesc}>{dict.about.approach2Desc[lang]}</div>
                </div>
              </div>
              <div className={styles.approachItem}>
                <span className={styles.approachNum}>03</span>
                <div>
                  <div className={styles.approachTitle}>{dict.about.approach3Title[lang]}</div>
                  <div className={styles.approachDesc}>{dict.about.approach3Desc[lang]}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <WorkspaceSection />

      {/* Skills marquee */}
      <div className={styles.skillsMarquee}>
        <Marquee
          items={['Lightroom', 'React', 'Capture One', 'TypeScript', 'Figma', 'Three.js', '暗房']}
          speed={30}
        />
      </div>
    </>
  );
}
