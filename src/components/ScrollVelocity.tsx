'use client';

import { useRef } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import styles from './ScrollVelocity.module.css';

const wrap = (min: number, max: number, v: number) => {
  const range = max - min;
  const mod = (((v - min) % range) + range) % range;
  return mod + min;
};

interface RowProps {
  children: string;
  baseVelocity: number;
  accent?: boolean;
}

function VelocityRow({ children, baseVelocity, accent }: RowProps) {
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 50,
    stiffness: 400,
  });
  const velocityFactor = useTransform(smoothVelocity, [0, 1000], [0, 5], {
    clamp: false,
  });
  const skew = useTransform(smoothVelocity, [-2000, 2000], [-6, 6], {
    clamp: true,
  });

  // two identical halves -> wrapping across one half is seamless
  const x = useTransform(baseX, (v) => `${wrap(0, -50, v)}%`);
  const directionFactor = useRef(1);

  useAnimationFrame((_, delta) => {
    let moveBy = directionFactor.current * baseVelocity * (delta / 1000);
    if (velocityFactor.get() < 0) directionFactor.current = -1;
    else if (velocityFactor.get() > 0) directionFactor.current = 1;
    moveBy += directionFactor.current * moveBy * velocityFactor.get();
    baseX.set(baseX.get() + moveBy);
  });

  const half = `${children} ✺ `;

  return (
    <div className={`${styles.row} ${accent ? styles.accent : ''}`}>
      <motion.div className={styles.track} style={{ x, skewX: skew }}>
        <span>{half.repeat(3)}</span>
        <span>{half.repeat(3)}</span>
      </motion.div>
    </div>
  );
}

interface ScrollVelocityProps {
  rows?: { text: string; velocity: number }[];
}

const DEFAULT_ROWS = [
  { text: 'PHOTOGRAPHIE ✺ 摄影 ✺ LUMIÈRE ✺ 影像', velocity: 4 },
  { text: 'DEVELOPMENT ✺ 代码 ✺ CYBERSÉCURITÉ ✺ 巴黎', velocity: -4 },
];

/**
 * ScrollVelocity (reactbits port).
 * Big marquee rows whose speed and direction react to scroll velocity,
 * with a subtle skew while scrolling.
 */
export default function ScrollVelocity({
  rows = DEFAULT_ROWS,
}: ScrollVelocityProps) {
  return (
    <section className={styles.wrap} aria-hidden>
      {rows.map((r, i) => (
        <VelocityRow key={i} baseVelocity={r.velocity} accent={i % 2 === 1}>
          {r.text}
        </VelocityRow>
      ))}
    </section>
  );
}
