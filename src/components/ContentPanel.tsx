'use client';

import { useEffect, useRef } from 'react';
import styles from './RoomShell.module.css';

interface ContentPanelProps {
  /** Changes when the content does, so the panel scrolls back to the top. */
  contentKey: string;
  label: string;
  closeLabel: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** The sheet a section's page opens in: beside the room on wide screens, a drawer over it on narrow ones. */
export default function ContentPanel({ contentKey, label, closeLabel, onClose, children }: ContentPanelProps) {
  const panelRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panelRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [contentKey]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (document.querySelector('[aria-modal="true"]')) return; // a lightbox inside handles its own Escape
      onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside ref={panelRef} className={styles.panel} role="dialog" aria-label={label} tabIndex={-1}>
      <div className={styles.panelBar}>
        <span className={styles.panelTitle}>{label}</span>
        <button type="button" className={styles.panelClose} onClick={onClose}>
          {closeLabel} <span aria-hidden="true">✕</span>
        </button>
      </div>
      <div ref={scrollRef} className={styles.panelScroll}>
        {children}
      </div>
    </aside>
  );
}
