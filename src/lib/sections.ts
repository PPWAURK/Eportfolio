import type { RoomHotspotKey } from '@/components/RoomScene';

/** Section ↔ route ↔ object in the room. Single source for the menu, the hotspots and the camera. */
export const SECTIONS: { key: RoomHotspotKey; route: string }[] = [
  { key: 'projects', route: '/projects' },
  { key: 'photos', route: '/photos' },
  { key: 'about', route: '/about' },
  { key: 'cv', route: '/cv' },
  { key: 'contact', route: '/contact' },
];

export function sectionForPath(pathname: string): RoomHotspotKey | null {
  return SECTIONS.find(({ route }) => pathname === route || pathname.startsWith(`${route}/`))?.key ?? null;
}

export function routeFor(key: RoomHotspotKey): string {
  return SECTIONS.find((section) => section.key === key)!.route;
}

/** Guided-tour stops, in order; each one points at the section it introduces. */
export const TOUR: RoomHotspotKey[] = ['projects', 'cv', 'photos', 'about'];
