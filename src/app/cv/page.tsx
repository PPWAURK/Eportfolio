'use client';

import MagneticWrapper from '@/components/MagneticWrapper';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import styles from './page.module.css';

export default function CVPage() {
  const { lang } = useLang();
  return (
    <div className={styles.sheet}>
      {/* Header */}
      <div className={styles.header}>
        <div>
          <div className={styles.name}>王世洪</div>
          <div className={styles.subtitle}>{dict.cv.subtitle[lang]}</div>
          <div className={styles.contactLine}>Paris · wangshihong2333@gmail.com · github.com/Paneed</div>
        </div>
        <MagneticWrapper>
          <a href="/cv.pdf" download className={styles.downloadBtn}>
            {dict.cv.download[lang]}
          </a>
        </MagneticWrapper>
      </div>

      {/* Body */}
      <div className={styles.body}>
        {/* Left column */}
        <div className={styles.leftCol}>
          <div className={styles.sectionTitle}>{dict.cv.expertise[lang]}</div>
          <div className={styles.entryList}>
            <div className={styles.entry}>
              <div className={styles.entryLabel}>{dict.cv.skillDev[lang]}</div>
              <div>
                <div className={styles.entryTitle}>{dict.cv.fullstackTitle[lang]}</div>
                <div className={styles.entrySub}>{dict.cv.fullstackSub[lang]}</div>
                <div className={styles.entryDesc}>{dict.cv.fullstackDesc[lang]}</div>
              </div>
            </div>
            <div className={styles.entry}>
              <div className={styles.entryLabel}>{dict.cv.tagApp[lang]}</div>
              <div>
                <div className={styles.entryTitle}>{dict.cv.appTitle[lang]}</div>
                <div className={styles.entrySub}>{dict.cv.appSub[lang]}</div>
                <div className={styles.entryDesc}>{dict.cv.appDesc[lang]}</div>
              </div>
            </div>
          </div>

          <div className={`${styles.sectionTitle} ${styles.sectionTitleSpaced}`}>{dict.cv.education[lang]}</div>
          <div className={styles.entryList}>
            <div className={styles.entry}>
              <div className={styles.entryLabel}>{dict.cv.eduLabelOngoing[lang]}</div>
              <div>
                <div className={styles.entryTitle}>{dict.cv.masterTitle[lang]}</div>
                <div className={styles.entrySub}>{dict.cv.masterSub[lang]}</div>
              </div>
            </div>
            <div className={styles.entry}>
              <div className={styles.entryLabel}>{dict.cv.eduLabelObtained[lang]}</div>
              <div>
                <div className={styles.entryTitle}>{dict.cv.licenceTitle[lang]}</div>
                <div className={styles.entrySub}>{dict.cv.licenceSub[lang]}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className={styles.rightCol}>
          <div className={styles.sectionTitle}>{dict.cv.skills[lang]}</div>

          <div className={styles.skillGroupTitle}>{dict.cv.skillPhoto[lang]}</div>
          <div className={styles.skillTags}>
            <span className={styles.skillTag}>{dict.cv.tagPaysage[lang]}</span>
            <span className={styles.skillTag}>{dict.cv.tagVoyage[lang]}</span>
            <span className={styles.skillTag}>{dict.cv.tagLr[lang]}</span>
            <span className={styles.skillTag}>{dict.cv.tagCompo[lang]}</span>
          </div>

          <div className={styles.skillGroupTitle}>{dict.cv.skillDev[lang]}</div>
          <div className={styles.skillTags}>
            <span className={styles.skillTag}>{dict.cv.tagFullstack[lang]}</span>
            <span className={styles.skillTag}>{dict.cv.tagApp[lang]}</span>
            <span className={styles.skillTag}>{dict.cv.tagDb[lang]}</span>
            <span className={styles.skillTag}>{dict.cv.tagOps[lang]}</span>
          </div>

          <div className={styles.sectionTitle}>{dict.cv.langs[lang]}</div>
          <div className={styles.langList}>
            <div className={styles.langRow}>
              <span className={styles.langName}>{dict.cv.langZh[lang]}</span>
              <span className={styles.langLevel}>{dict.cv.levelNative[lang]}</span>
            </div>
            <div className={styles.langRow}>
              <span className={styles.langNameEn}>{dict.cv.langEn[lang]}</span>
              <span className={styles.langLevel}>B2</span>
            </div>
            <div className={styles.langRow}>
              <span className={styles.langNameEn}>{dict.cv.langFr[lang]}</span>
              <span className={styles.langLevel}>{dict.cv.levelNative[lang]}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
