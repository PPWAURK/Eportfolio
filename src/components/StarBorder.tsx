'use client';

import styles from './StarBorder.module.css';

interface StarBorderProps {
  children: React.ReactNode;
  /** seconds per lap of the traveling star */
  speed?: number;
  className?: string;
}

/**
 * StarBorder (reactbits port, square variant).
 * A bright arc travels around the element's border via a masked conic gradient,
 * tuned to the site's square editorial buttons.
 */
export default function StarBorder({
  children,
  speed = 4,
  className,
}: StarBorderProps) {
  return (
    <span
      className={`${styles.wrap} ${className ?? ''}`}
      style={{ ['--sb-speed' as string]: `${speed}s` }}
    >
      {children}
    </span>
  );
}
