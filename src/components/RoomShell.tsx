'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import ContentPanel from './ContentPanel';
import LangSwitcher from './LangSwitcher';
import Preloader from './Preloader';
import type { RoomEvent, RoomHotspotKey } from './RoomScene';
import { useLang } from '@/i18n/context';
import { dict } from '@/i18n/dict';
import { SECTIONS, TOUR, routeFor, sectionForPath } from '@/lib/sections';
import styles from './RoomShell.module.css';

const RoomScene = dynamic(() => import('./RoomScene'), { ssr: false });

const noSubscribe = () => () => {};
let webglSupport: boolean | null = null;
function hasWebGL() {
  if (webglSupport === null) {
    try {
      const canvas = document.createElement('canvas');
      webglSupport = Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      webglSupport = false;
    }
  }
  return webglSupport;
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

const PAD: { key: string; x: number; y: number; glyph: string }[] = [
  { key: 'up', x: 0, y: -1, glyph: '▲' },
  { key: 'left', x: -1, y: 0, glyph: '◀' },
  { key: 'right', x: 1, y: 0, glyph: '▶' },
  { key: 'down', x: 0, y: 1, glyph: '▼' },
];

/**
 * The whole site lives in one room. The room stays mounted across routes;
 * the route decides where the camera parks and which page opens in the panel.
 */
export default function RoomShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang } = useLang();
  const webgl = useSyncExternalStore(noSubscribe, hasWebGL, () => true);
  const narrow = useMedia('(max-width: 900px)');
  const touch = useMedia('(pointer: coarse)');

  const [night, setNight] = useState(false);
  const [ready, setReady] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tourStop, setTourStop] = useState(0);
  const [game, setGame] = useState(0);
  const [score, setScore] = useState({ score: 0, time: 30, best: 0, over: false });
  const [toys, setToys] = useState<{ found: number; total: number } | null>(null);
  const [toast, setToast] = useState<{ id: number; text: keyof typeof dict.room } | null>(null);
  const gameInput = useRef({ x: 0, y: 0 });
  const wheel = useRef({ sum: 0, last: 0 });
  const toastId = useRef(0);

  const section = sectionForPath(pathname);
  const home = pathname === '/';
  const touring = home && !game ? tourStop : 0;
  const playing = home ? game : 0;

  const goHome = useCallback(() => router.push('/'), [router]);
  const open = useCallback(
    (key: RoomHotspotKey) => {
      setMenuOpen(false);
      setTourStop(0);
      setGame(0);
      router.push(routeFor(key));
    },
    [router],
  );

  const onEvent = useCallback(
    (event: RoomEvent) => {
      const say = (text: keyof typeof dict.room) => setToast({ id: (toastId.current += 1), text });
      switch (event.type) {
        case 'toggleNight':
          setNight((value) => !value);
          break;
        case 'background':
          router.push('/');
          break;
        case 'exitTour':
          setTourStop(0);
          break;
        case 'toys':
          setToys({ found: event.found, total: event.total });
          if (event.fresh) say(event.complete ? 'toysDone' : 'toyFound');
          break;
        case 'secret':
          say('secret');
          break;
        case 'game':
          setScore({ score: event.score, time: event.time, best: event.best, over: event.over });
          break;
      }
    },
    [router],
  );
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(timeout);
  }, [toast]);

  const hotspots = useMemo(() => SECTIONS.map(({ key }) => ({ key, label: dict.nav[key][lang] })), [lang]);

  // The admin pages are ordinary pages, outside the room.
  if (pathname.startsWith('/manage')) return <>{children}</>;

  const step = (direction: number) =>
    setTourStop((stop) => {
      const next = stop + direction;
      return next > TOUR.length ? 0 : Math.max(0, next);
    });
  const onWheel = (event: React.WheelEvent) => {
    if (!home || playing) return;
    const now = event.timeStamp;
    if (now - wheel.current.last < 650) return;
    wheel.current.sum += event.deltaY;
    if (Math.abs(wheel.current.sum) < 50) return;
    step(Math.sign(wheel.current.sum));
    wheel.current = { sum: 0, last: now };
  };
  const startGame = () => {
    setTourStop(0);
    setScore((value) => ({ ...value, score: 0, time: 30, over: false }));
    setGame((round) => round + 1);
  };

  const menu = (
    <nav className={styles.menu} aria-label={dict.room.menu[lang]}>
      <Link href="/" className={home ? styles.menuActive : undefined} onClick={() => setMenuOpen(false)}>
        {dict.nav.home[lang]}
      </Link>
      {SECTIONS.map(({ key, route }) => (
        <Link key={key} href={route} className={section === key ? styles.menuActive : undefined} onClick={() => setMenuOpen(false)}>
          {dict.nav[key][lang]}
        </Link>
      ))}
    </nav>
  );

  const bar = (
    <header className={styles.bar}>
      <Link href="/" className={styles.brand}>
        王世洪 <span>Shihong Wang</span>
      </Link>
      {toys && webgl && (
        <span className={styles.toys} data-done={toys.found === toys.total}>
          {dict.room.toys[lang]} {toys.found}/{toys.total}
        </span>
      )}
      <div className={styles.tools}>
        <div className={styles.lang}>
          <LangSwitcher />
        </div>
        {webgl && (
          <button type="button" className={styles.chip} aria-pressed={night} onClick={() => setNight((value) => !value)}>
            {night ? dict.room.day[lang] : dict.room.night[lang]}
          </button>
        )}
        <button type="button" className={styles.chip} aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)}>
          {dict.room.menu[lang]}
        </button>
      </div>
      {menuOpen && menu}
    </header>
  );

  // No WebGL: the same pages, as plain documents.
  if (!webgl) {
    return (
      <div className={styles.plain}>
        {bar}
        <main>{children}</main>
      </div>
    );
  }

  const stop = touring ? dict.room.stops[touring - 1] : null;

  return (
    <div className={styles.shell} data-night={night}>
      <div className={styles.room} onWheel={onWheel}>
        <RoomScene
          night={night}
          focus={section}
          panel={section ? (narrow ? 'bottom' : 'side') : 'none'}
          tourStop={touring}
          game={playing}
          gameInput={gameInput}
          hotspots={hotspots}
          onHotspot={open}
          onReady={onReady}
          onEvent={onEvent}
        />
      </div>

      {bar}

      {home && !playing && !touring && (
        <div className={styles.dock}>
          <p className={styles.hint}>{touch ? dict.room.hintTouch[lang] : dict.room.hint[lang]}</p>
          <div className={styles.dockButtons}>
            <button type="button" className={styles.pill} onClick={() => setTourStop(1)}>
              {dict.room.tour[lang]}
            </button>
            <button type="button" className={`${styles.pill} ${styles.pillAccent}`} onClick={startGame}>
              {dict.room.play[lang]}
            </button>
          </div>
        </div>
      )}

      {stop && (
        <section className={styles.card} aria-live="polite">
          <div className={styles.cardStep}>
            {String(touring).padStart(2, '0')} / {String(TOUR.length).padStart(2, '0')}
          </div>
          <h2 className={styles.cardTitle}>{stop.title[lang]}</h2>
          <p className={styles.cardText}>{stop.text[lang]}</p>
          <button type="button" className={styles.cardOpen} onClick={() => open(TOUR[touring - 1])}>
            {dict.room.open[lang]}
          </button>
          <div className={styles.cardNav}>
            <button type="button" className={styles.pill} onClick={() => step(-1)}>
              {touring === 1 ? dict.room.endTour[lang] : dict.room.prev[lang]}
            </button>
            <button type="button" className={`${styles.pill} ${styles.pillAccent}`} onClick={() => step(1)}>
              {touring === TOUR.length ? dict.room.endTour[lang] : dict.room.next[lang]}
            </button>
          </div>
        </section>
      )}

      {playing > 0 && (
        <div className={styles.game}>
          <div className={styles.gameBar}>
            <span>★ {score.score}</span>
            <span>{score.time}s</span>
            <span>
              {dict.room.best[lang]} {score.best}
            </span>
            <button type="button" className={styles.pill} onClick={() => setGame(0)}>
              {dict.room.quit[lang]}
            </button>
          </div>
          {score.over ? (
            <div className={styles.gameOver}>
              <strong>
                {dict.room.gameOver[lang]} · ★ {score.score}
              </strong>
              <button type="button" className={`${styles.pill} ${styles.pillAccent}`} onClick={startGame}>
                {dict.room.again[lang]}
              </button>
            </div>
          ) : (
            <p className={styles.gameHelp}>{dict.room.gameHelp[lang]}</p>
          )}
          {!score.over && (
            <div className={styles.pad}>
              {PAD.map(({ key, x, y, glyph }) => (
                <button
                  key={key}
                  type="button"
                  aria-label={key}
                  className={styles.padKey}
                  data-key={key}
                  onPointerDown={() => {
                    gameInput.current = { x, y };
                  }}
                  onPointerUp={() => {
                    gameInput.current = { x: 0, y: 0 };
                  }}
                  onPointerLeave={() => {
                    gameInput.current = { x: 0, y: 0 };
                  }}
                >
                  {glyph}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {section ? (
        <ContentPanel contentKey={pathname} label={dict.nav[section][lang]} closeLabel={dict.room.close[lang]} onClose={goHome}>
          {children}
        </ContentPanel>
      ) : (
        <div className={styles.srOnly}>{children}</div>
      )}

      {toast && (
        <div key={toast.id} className={styles.toast} role="status">
          {(dict.room[toast.text] as { zh: string; en: string; fr: string })[lang]}
        </div>
      )}

      <Preloader ready={ready} />
    </div>
  );
}
