'use client';

import { useRef } from 'react';
import Link from 'next/link';
import styles from './FlowingMenu.module.css';

export interface FlowingMenuItem {
  link: string;
  idx: string;
  title: string;
  meta: string;
  year: string | number;
  /** per-row fill color for the hover marquee panel (defaults to --accent) */
  color?: string;
}

interface FlowingMenuProps {
  items: FlowingMenuItem[];
}

/**
 * FlowingMenu (reactbits port).
 * On hover an accent panel with a horizontally-scrolling marquee of the row
 * title slides in from whichever edge the cursor crossed, and out the same way.
 */
export default function FlowingMenu({ items }: FlowingMenuProps) {
  return (
    <nav className={styles.menu}>
      {items.map((item) => (
        <MenuRow key={item.link} item={item} />
      ))}
    </nav>
  );
}

function MenuRow({ item }: { item: FlowingMenuItem }) {
  const rowRef = useRef<HTMLDivElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  const edgeOf = (ev: React.MouseEvent) => {
    const rect = rowRef.current?.getBoundingClientRect();
    if (!rect) return 'top';
    return ev.clientY - rect.top < rect.height / 2 ? 'top' : 'bottom';
  };

  const animateIn = (ev: React.MouseEvent) => {
    const edge = edgeOf(ev);
    const marquee = marqueeRef.current;
    const inner = innerRef.current;
    if (!marquee || !inner) return;
    const from = edge === 'top' ? '-101%' : '101%';
    marquee.style.transition = 'none';
    inner.style.transition = 'none';
    marquee.style.transform = `translateY(${from})`;
    inner.style.transform = `translateY(${edge === 'top' ? '101%' : '-101%'})`;
    // force reflow so the reset above is committed before we transition
    void marquee.offsetHeight;
    marquee.style.transition = 'transform 0.5s cubic-bezier(0.19, 1, 0.22, 1)';
    inner.style.transition = 'transform 0.5s cubic-bezier(0.19, 1, 0.22, 1)';
    marquee.style.transform = 'translateY(0%)';
    inner.style.transform = 'translateY(0%)';
  };

  const animateOut = (ev: React.MouseEvent) => {
    const edge = edgeOf(ev);
    const marquee = marqueeRef.current;
    const inner = innerRef.current;
    if (!marquee || !inner) return;
    marquee.style.transition = 'transform 0.5s cubic-bezier(0.19, 1, 0.22, 1)';
    inner.style.transition = 'transform 0.5s cubic-bezier(0.19, 1, 0.22, 1)';
    marquee.style.transform = `translateY(${edge === 'top' ? '-101%' : '101%'})`;
    inner.style.transform = `translateY(${edge === 'top' ? '101%' : '-101%'})`;
  };

  const marqueeText = `${item.title}`;

  return (
    <div className={styles.row} ref={rowRef}>
      <Link
        href={item.link}
        className={styles.rowLink}
        onMouseEnter={animateIn}
        onMouseLeave={animateOut}
      >
        <span className={styles.idx}>{item.idx}</span>
        <span className={styles.title}>{item.title}</span>
        <span className={styles.meta}>{item.meta}</span>
        <span className={styles.year}>{item.year}</span>
      </Link>

      <div
        className={styles.marquee}
        ref={marqueeRef}
        aria-hidden
        style={item.color ? { background: item.color } : undefined}
      >
        <div className={styles.marqueeInner} ref={innerRef}>
          <div className={styles.marqueeTrack}>
            {Array.from({ length: 8 }).map((_, i) => (
              <span key={i} className={styles.marqueeItem}>
                {marqueeText}
                <span className={styles.marqueeDot}>↗</span>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
