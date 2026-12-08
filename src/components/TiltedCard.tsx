'use client';

import { useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

interface TiltedCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  /** max tilt in degrees */
  amplitude?: number;
  scale?: number;
  style?: React.CSSProperties;
}

const SPRING = { stiffness: 300, damping: 28, mass: 0.6 };

/**
 * TiltedCard (reactbits port).
 * 3D tilt toward the cursor with a spring, plus a slight lift on hover.
 */
export default function TiltedCard({
  children,
  className,
  onClick,
  amplitude = 12,
  scale = 1.04,
  style,
}: TiltedCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const rotateX = useSpring(useMotionValue(0), SPRING);
  const rotateY = useSpring(useMotionValue(0), SPRING);
  const s = useSpring(useMotionValue(1), SPRING);

  const onMove = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    rotateY.set(px * amplitude);
    rotateX.set(-py * amplitude);
  };

  const onLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    s.set(1);
  };

  const onEnter = () => s.set(scale);

  return (
    <motion.div
      ref={ref}
      className={className}
      onClick={onClick}
      onMouseMove={onMove}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{
        rotateX,
        rotateY,
        scale: s,
        transformPerspective: 900,
        transformStyle: 'preserve-3d',
        ...style,
      }}
    >
      {children}
    </motion.div>
  );
}
