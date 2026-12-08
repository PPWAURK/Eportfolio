'use client';

import { useRef, useState } from 'react';
import { motion, useAnimationFrame, useMotionValue } from 'motion/react';

interface CircularTextProps {
  text: string;
  /** seconds per revolution at rest */
  spinDuration?: number;
  /** diameter in px */
  size?: number;
  center?: string;
}

/**
 * Rotating circular-text seal (reactbits port).
 * Letters are laid around a ring; the whole thing spins and speeds up on hover.
 */
export default function CircularText({
  text,
  spinDuration = 18,
  size = 116,
  center = '★',
}: CircularTextProps) {
  const letters = Array.from(text);
  const rotation = useMotionValue(0);
  const speedRef = useRef(0);
  const [hovered, setHovered] = useState(false);

  useAnimationFrame((_, delta) => {
    const base = 360 / (spinDuration * 1000); // deg per ms
    const target = hovered ? base * 2.6 : base;
    speedRef.current += (target - speedRef.current) * 0.06;
    rotation.set(rotation.get() + speedRef.current * delta);
  });

  const radius = size / 2 - 13;

  return (
    <motion.div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={text.trim()}
      style={{
        rotate: rotation,
        width: size,
        height: size,
        position: 'relative',
        borderRadius: '50%',
        background: 'var(--accent)',
        color: '#fff',
        flexShrink: 0,
        cursor: 'default',
      }}
    >
      {letters.map((letter, i) => {
        const angle = (360 / letters.length) * i;
        return (
          <span
            key={i}
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              fontFamily: "var(--font-space-mono), 'Space Mono', monospace",
              fontWeight: 700,
              fontSize: 12.5,
              transformOrigin: 'center',
              transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${radius}px)`,
            }}
          >
            {letter === ' ' ? ' ' : letter}
          </span>
        );
      })}
      <span
        aria-hidden
        style={{
          position: 'absolute',
          inset: 0,
          display: 'grid',
          placeItems: 'center',
          fontSize: 16,
        }}
      >
        {center}
      </span>
    </motion.div>
  );
}
