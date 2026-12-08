'use client';

import Image from 'next/image';
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import PhotoGlobe, {
  type GlobeCountry,
  type GlobeLocation,
  type GlobeZoomStage,
} from '@/components/PhotoGlobe';
import { photos } from '@/data/photos';
import type { Photo } from '@/data/types';
import { useLang } from '@/i18n/context';
import { dict, type Tri } from '@/i18n/dict';
import styles from './page.module.css';

type PhotoLocation = Photo['loc'];
type CountryKey = 'italy' | 'france' | 'spain' | 'china';
type SpotStyle = CSSProperties & { '--spot-color': string };

const orderedCountries: CountryKey[] = ['italy', 'france', 'spain', 'china'];
const orderedLocations: PhotoLocation[] = [
  'italy',
  'nice',
  'spain',
  'strasbourg',
  'paris',
  'chine',
  'mont-saint-michel',
];
const locationSet = new Set<PhotoLocation>(orderedLocations);
const countrySet = new Set<CountryKey>(orderedCountries);

const countryDetails: Record<CountryKey, {
  label: Tri;
  countryCode: string;
  lat: number;
  lng: number;
  color: string;
}> = {
  italy: {
    label: { zh: '意大利', en: 'Italy', fr: 'Italie' },
    countryCode: '380',
    lat: 42.8,
    lng: 12.5,
    color: '#ff7a45',
  },
  france: {
    label: { zh: '法国', en: 'France', fr: 'France' },
    countryCode: '250',
    lat: 46.4,
    lng: 2.3,
    color: '#35d7ff',
  },
  spain: {
    label: { zh: '西班牙', en: 'Spain', fr: 'Espagne' },
    countryCode: '724',
    lat: 40.2,
    lng: -3.7,
    color: '#ffd166',
  },
  china: {
    label: { zh: '中国', en: 'China', fr: 'Chine' },
    countryCode: '156',
    lat: 35.9,
    lng: 104.2,
    color: '#ff3b1f',
  },
};

const locationDetails: Record<PhotoLocation, {
  countryKey: CountryKey;
  region: Tri;
  lat: number;
  lng: number;
  color: string;
  mood: Tri;
}> = {
  italy: {
    countryKey: 'italy',
    region: { zh: '威尼斯 / 米兰 / 加尔达湖', en: 'Venice / Milan / Lake Garda', fr: 'Venise / Milan / Lac de Garde' },
    lat: 44.9,
    lng: 10.8,
    color: '#ff7a45',
    mood: { zh: '水城、古典立面与湖边清晨。', en: 'Canals, classical facades and lakeside mornings.', fr: 'Canaux, façades classiques et matins au bord du lac.' },
  },
  nice: {
    countryKey: 'france',
    region: { zh: '尼斯 / 蔚蓝海岸', en: 'Nice / Côte d’Azur', fr: 'Nice / Côte d’Azur' },
    lat: 43.71,
    lng: 7.26,
    color: '#35d7ff',
    mood: { zh: '海岸线、屋顶和地中海蓝。', en: 'Coastline, rooftops and Mediterranean blue.', fr: 'Littoral, toits et bleu méditerranéen.' },
  },
  spain: {
    countryKey: 'spain',
    region: { zh: '巴塞罗那与山城', en: 'Barcelona and hill towns', fr: 'Barcelone et villages perchés' },
    lat: 41.39,
    lng: 2.17,
    color: '#ffd166',
    mood: { zh: '钟楼、小巷、旋转楼梯与山顶视野。', en: 'Bell towers, alleys, spiral stairs and hilltop views.', fr: 'Clochers, ruelles, escaliers et vues depuis les hauteurs.' },
  },
  strasbourg: {
    countryKey: 'france',
    region: { zh: '斯特拉斯堡', en: 'Strasbourg', fr: 'Strasbourg' },
    lat: 48.58,
    lng: 7.75,
    color: '#c79cff',
    mood: { zh: '河岸、哥特尖塔和圣诞灯光。', en: 'Waterfronts, Gothic spires and Christmas lights.', fr: 'Quais, flèches gothiques et lumières de Noël.' },
  },
  paris: {
    countryKey: 'france',
    region: { zh: '巴黎', en: 'Paris', fr: 'Paris' },
    lat: 48.86,
    lng: 2.35,
    color: '#f1ead9',
    mood: { zh: '车站钟塔、奥赛时钟与暮色。', en: 'Station clocks, Orsay silhouettes and dusk.', fr: 'Horloges, silhouettes d’Orsay et crépuscule.' },
  },
  chine: {
    countryKey: 'china',
    region: { zh: '街巷与夜色', en: 'Streets and night markets', fr: 'Rues et marchés nocturnes' },
    lat: 31.23,
    lng: 121.47,
    color: '#ff3b1f',
    mood: { zh: '灯笼、店面、夜市与手写字。', en: 'Lanterns, storefronts, night stalls and calligraphy.', fr: 'Lanternes, devantures, échoppes nocturnes et calligraphie.' },
  },
  'mont-saint-michel': {
    countryKey: 'france',
    region: { zh: '圣米歇尔山', en: 'Mont-Saint-Michel', fr: 'Mont-Saint-Michel' },
    lat: 48.64,
    lng: -1.51,
    color: '#9df0b0',
    mood: { zh: '晨雾、草地和远处的岛影。', en: 'Morning mist, pasture and the island silhouette.', fr: 'Brume matinale, prés et silhouette de l’île.' },
  },
};

const copy = {
  eyebrow: {
    zh: '可交互地球 · 摄影地图',
    en: 'Interactive Globe · Photo Atlas',
    fr: 'Globe interactif · Atlas photo',
  },
  title: {
    zh: '地球影像',
    en: 'Earth Archive',
    fr: 'Archive terrestre',
  },
  intro: {
    zh: '从闪烁的国家进入，再选择地区，最后打开那里的照片。',
    en: 'Enter through a pulsing country, choose a region, then open the photographs there.',
    fr: 'Entrez par un pays lumineux, choisissez une région, puis ouvrez ses photographies.',
  },
  hint: {
    zh: '拖拽旋转 · 滚轮缩放 · 点击亮色国家区域',
    en: 'Drag to rotate · Wheel to zoom · Click a highlighted country',
    fr: 'Glisser pour tourner · Molette pour zoomer · Cliquer sur un pays en couleur',
  },
  countries: { zh: '个国家', en: 'countries', fr: 'pays' },
  places: { zh: '个地区', en: 'regions', fr: 'régions' },
  photos: { zh: '张照片', en: 'photos', fr: 'photos' },
  selectedCountry: { zh: '照片国家', en: 'Photo country', fr: 'Pays photographié' },
  selectedRegion: { zh: '当前地区', en: 'Selected region', fr: 'Région sélectionnée' },
  chooseRegion: { zh: '选择地区', en: 'Choose a region', fr: 'Choisir une région' },
  earth: { zh: '地球', en: 'Earth', fr: 'Terre' },
  country: { zh: '国家', en: 'Country', fr: 'Pays' },
  region: { zh: '地区', en: 'Region', fr: 'Région' },
  reset: { zh: '返回地球', en: 'Back to Earth', fr: 'Retour au globe' },
  backCountry: { zh: '返回国家', en: 'Back to country', fr: 'Retour au pays' },
  openPhoto: { zh: '打开照片', en: 'Open photo', fr: 'Ouvrir la photo' },
  close: { zh: '关闭', en: 'Close', fr: 'Fermer' },
  previous: { zh: '上一张', en: 'Previous', fr: 'Précédente' },
  next: { zh: '下一张', en: 'Next', fr: 'Suivante' },
} satisfies Record<string, Tri>;

function isPhotoLocation(value: string): value is PhotoLocation {
  return locationSet.has(value as PhotoLocation);
}

function isCountryKey(value: string): value is CountryKey {
  return countrySet.has(value as CountryKey);
}

export default function PhotosPage() {
  const { lang } = useLang();
  const [activeCountry, setActiveCountry] = useState<CountryKey | null>(null);
  const [activeLocation, setActiveLocation] = useState<PhotoLocation | null>(null);
  const [zoomStage, setZoomStage] = useState<GlobeZoomStage>('earth');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [uploadedPhotos, setUploadedPhotos] = useState<Photo[]>([]);

  useEffect(() => {
    let cancelled = false;

    fetch('/api/photos')
      .then((response) => response.ok ? response.json() : null)
      .then((data: { photos?: Photo[] } | null) => {
        if (!cancelled && Array.isArray(data?.photos)) setUploadedPhotos(data.photos);
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, []);

  const allPhotos = useMemo(() => [...photos, ...uploadedPhotos], [uploadedPhotos]);

  const photoEntries = useMemo(
    () => allPhotos.map((photo, index) => ({ photo, index })),
    [allPhotos],
  );

  const globeLocations = useMemo<GlobeLocation[]>(
    () => orderedLocations.map((key) => {
      const details = locationDetails[key];
      const country = countryDetails[details.countryKey];
      return {
        key,
        countryKey: details.countryKey,
        label: dict.photos[key][lang],
        country: country.label[lang],
        region: details.region[lang],
        lat: details.lat,
        lng: details.lng,
        color: details.color,
        count: allPhotos.filter((photo) => photo.loc === key).length,
      };
    }),
    [allPhotos, lang],
  );

  const globeCountries = useMemo<GlobeCountry[]>(
    () => orderedCountries.map((key) => {
      const details = countryDetails[key];
      const countryLocations = globeLocations.filter((location) => location.countryKey === key);
      return {
        key,
        label: details.label[lang],
        countryCode: details.countryCode,
        lat: details.lat,
        lng: details.lng,
        color: details.color,
        count: countryLocations.reduce((total, location) => total + location.count, 0),
        regionCount: countryLocations.length,
      };
    }),
    [globeLocations, lang],
  );

  const countryLocations = useMemo(
    () => activeCountry
      ? globeLocations.filter((location) => location.countryKey === activeCountry)
      : [],
    [activeCountry, globeLocations],
  );

  const activeEntries = useMemo(
    () => activeLocation
      ? photoEntries.filter(({ photo }) => photo.loc === activeLocation)
      : [],
    [activeLocation, photoEntries],
  );

  const lightboxPosition = lightboxIndex === null
    ? -1
    : activeEntries.findIndex(({ index }) => index === lightboxIndex);
  const lightboxPhoto = lightboxIndex === null ? null : allPhotos[lightboxIndex];
  const activeDetails = activeLocation ? locationDetails[activeLocation] : null;
  const activeCountryDetails = activeCountry ? countryDetails[activeCountry] : null;

  const selectCountry = useCallback((key: string) => {
    if (!isCountryKey(key)) return;
    setActiveCountry(key);
    setActiveLocation(null);
    setZoomStage('country');
    setLightboxIndex(null);
  }, []);

  const selectLocation = useCallback((key: string) => {
    if (!isPhotoLocation(key)) return;
    setActiveCountry(locationDetails[key].countryKey);
    setActiveLocation(key);
    setZoomStage('region');
    setLightboxIndex(null);
  }, []);

  const resetGlobe = () => {
    setActiveCountry(null);
    setActiveLocation(null);
    setZoomStage('earth');
    setLightboxIndex(null);
  };

  const returnToCountry = () => {
    setActiveLocation(null);
    setZoomStage('country');
    setLightboxIndex(null);
  };

  const openLightbox = (globalIndex: number) => setLightboxIndex(globalIndex);
  const closeLightbox = () => setLightboxIndex(null);

  const goPrev = useCallback(() => {
    if (lightboxPosition < 0 || activeEntries.length === 0) return;
    const nextPosition = (lightboxPosition - 1 + activeEntries.length) % activeEntries.length;
    setLightboxIndex(activeEntries[nextPosition].index);
  }, [activeEntries, lightboxPosition]);

  const goNext = useCallback(() => {
    if (lightboxPosition < 0 || activeEntries.length === 0) return;
    const nextPosition = (lightboxPosition + 1) % activeEntries.length;
    setLightboxIndex(activeEntries[nextPosition].index);
  }, [activeEntries, lightboxPosition]);

  useEffect(() => {
    if (lightboxIndex === null) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeLightbox();
      if (event.key === 'ArrowLeft') goPrev();
      if (event.key === 'ArrowRight') goNext();
    };

    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [goNext, goPrev, lightboxIndex]);

  return (
    <>
      <section className={`${styles.explorer} ${activeCountry ? styles.explorerFocused : ''}`}>
        <div className={styles.sceneWash} />
        <PhotoGlobe
          countries={globeCountries}
          locations={globeLocations}
          activeCountryKey={activeCountry}
          activeLocationKey={activeLocation}
          zoomStage={zoomStage}
          onSelectCountry={selectCountry}
          onSelectLocation={selectLocation}
        />

        <div className={styles.heroPanel}>
          <div className={styles.eyebrow}>{copy.eyebrow[lang]}</div>
          <h1 className={styles.title}>{copy.title[lang]}</h1>
          <p className={styles.intro}>{copy.intro[lang]}</p>
          <div className={styles.stats} aria-label="Photo map statistics">
            <span>
              <strong>{orderedCountries.length}</strong>
              {copy.countries[lang]}
            </span>
            <span>
              <strong>{allPhotos.length}</strong>
              {copy.photos[lang]}
            </span>
          </div>
        </div>

        <aside className={`${styles.photoDock} ${activeCountry && !activeLocation ? styles.photoDockVisible : ''}`}>
          {activeCountry && activeCountryDetails && !activeLocation && (
            <>
              <div className={styles.dockTop}>
                <div>
                  <span className={styles.dockLabel}>{copy.selectedCountry[lang]}</span>
                  <h2 className={styles.dockTitle}>{activeCountryDetails.label[lang]}</h2>
                </div>
                <button
                  className={styles.resetButton}
                  onClick={resetGlobe}
                >
                  {copy.reset[lang]}
                </button>
              </div>

              <div className={styles.zoomPath} aria-label="Zoom progress">
                <span className={styles.pathDone}>{copy.earth[lang]}</span>
                <span className={styles.pathDone}>{activeCountryDetails.label[lang]}</span>
                <span>{copy.region[lang]}</span>
              </div>

              <div className={styles.countryStats}>
                <span>
                  <strong>{countryLocations.length}</strong>
                  {copy.places[lang]}
                </span>
                <span>
                  <strong>{countryLocations.reduce((total, location) => total + location.count, 0)}</strong>
                  {copy.photos[lang]}
                </span>
              </div>
              <div className={styles.regionPicker}>
                <span className={styles.dockLabel}>{copy.chooseRegion[lang]}</span>
                {countryLocations.map((location, index) => (
                  <button
                    key={location.key}
                    className={styles.regionButton}
                    style={{ '--spot-color': location.color } as SpotStyle}
                    onClick={() => selectLocation(location.key)}
                  >
                    <span className={styles.regionNumber}>{String(index + 1).padStart(2, '0')}</span>
                    <span className={styles.regionName}>{location.label}</span>
                    <span className={styles.regionCount}>{location.count}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </aside>

        {activeLocation && activeDetails && (
          <section className={styles.photoStage} aria-labelledby="photo-stage-title">
            <div className={styles.photoStageTop}>
              <div>
                <span className={styles.dockLabel}>{copy.selectedRegion[lang]}</span>
                <h2 id="photo-stage-title" className={styles.photoStageTitle}>
                  {dict.photos[activeLocation][lang]}
                </h2>
                <p className={styles.photoStageMood}>{activeDetails.mood[lang]}</p>
              </div>
              <button className={styles.resetButton} onClick={returnToCountry}>
                {copy.backCountry[lang]}
              </button>
            </div>
            <div className={styles.photoStageGrid}>
              {activeEntries.map(({ photo, index }) => (
                <button
                  key={`${photo.src}-${index}`}
                  className={styles.thumbButton}
                  onClick={() => openLightbox(index)}
                  aria-label={`${copy.openPhoto[lang]}: ${photo.cap}`}
                >
                  <Image
                    src={photo.src}
                    alt={photo.cap}
                    fill
                    sizes="(max-width: 860px) 46vw, 240px"
                    className={styles.thumbImage}
                  />
                  <span className={styles.thumbCaption}>{photo.cap}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className={styles.locationRail} aria-label="Photo map navigation">
          {zoomStage === 'earth'
            ? globeCountries.map((country, index) => (
              <button
                key={country.key}
                className={styles.locationButton}
                style={{ '--spot-color': country.color } as SpotStyle}
                onClick={() => selectCountry(country.key)}
              >
                <span className={styles.locationIndex}>{String(index + 1).padStart(2, '0')}</span>
                <span className={styles.locationName}>{country.label}</span>
                <span className={styles.locationCount}>{country.count}</span>
              </button>
            ))
            : countryLocations.map((location, index) => (
              <button
                key={location.key}
                className={`${styles.locationButton} ${
                  activeLocation === location.key ? styles.locationButtonActive : ''
                }`}
                style={{ '--spot-color': location.color } as SpotStyle}
                onClick={() => selectLocation(location.key)}
              >
                <span className={styles.locationIndex}>{String(index + 1).padStart(2, '0')}</span>
                <span className={styles.locationName}>{location.label}</span>
                <span className={styles.locationCount}>{location.count}</span>
              </button>
            ))}
        </div>

        <div className={styles.hint}>{copy.hint[lang]}</div>
      </section>

      {lightboxIndex !== null && lightboxPhoto && (
        <div
          className={styles.lightbox}
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={lightboxPhoto.cap}
        >
          <div className={styles.lbContent} onClick={(event) => event.stopPropagation()}>
            <button className={styles.lbClose} onClick={closeLightbox} aria-label={copy.close[lang]}>
              x
            </button>
            <div className={styles.lbViewport}>
              <Image
                src={lightboxPhoto.src}
                alt={lightboxPhoto.cap}
                fill
                sizes="100vw"
                className={styles.lbImage}
                loading="eager"
              />
            </div>
            <div className={styles.lbInfo}>
              <div className={styles.lbMeta}>
                <span className={styles.lbCaption}>{lightboxPhoto.cap}</span>
                <span className={styles.lbLoc}>
                  {dict.photos[lightboxPhoto.loc][lang]} · {lightboxPhoto.year}
                </span>
              </div>
              <span className={styles.lbCount}>
                {String(lightboxPosition + 1).padStart(2, '0')} / {String(activeEntries.length).padStart(2, '0')}
              </span>
            </div>
            <button
              className={`${styles.lbNav} ${styles.lbPrev}`}
              onClick={goPrev}
              aria-label={copy.previous[lang]}
            >
              ←
            </button>
            <button
              className={`${styles.lbNav} ${styles.lbNext}`}
              onClick={goNext}
              aria-label={copy.next[lang]}
            >
              →
            </button>
          </div>
        </div>
      )}
    </>
  );
}
