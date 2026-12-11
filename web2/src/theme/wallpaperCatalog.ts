// The wallpaper catalog: every background an interface can offer, with stable ids, display names, thumbnail and
// full-size paths, who may choose it (audience) and how it becomes available (unlock).
//
// Today only the teacher dashboard offers a choice, and every entry is unlocked by default. Student appearances and
// achievement unlocks plug in here later without a new shape: give an entry audience 'student' and an
// { kind: 'achievement', achievementId } unlock, and pass an `isUnlocked` check to wallpapersFor().
import catalog from './wallpaper-catalog.json';
import assets from './wallpaper-assets.json';
import type { ThemeDefinition } from './types';

export type Audience = 'teacher' | 'student';
export type Unlock = ThemeDefinition['unlock'];

export interface CatalogWallpaper {
  id: string;
  name: string;
  /** 'scene': the procedural Japanese Serenity artwork (no image file); 'image': an optimised painting. */
  kind: 'scene' | 'image';
  thumb?: string;            // gallery thumbnail (480 px wide WebP)
  full?: string;             // the wallpaper itself (≤ 2560 px wide WebP); only the selected one is ever downloaded
  width?: number;
  height?: number;
  color: string;             // average colour: the placeholder while the image loads
  focus: string;             // object-position when the screen's aspect ratio crops the image
  pixelated?: boolean;       // pixel art: scale without smoothing
  minDim: number;            // the least dimming that keeps text readable (scripts/wallpapers.mjs computes it)
  signInDim: number;         // the same behind the sign-in card's panel
  audience: Audience[];
  unlock: Unlock;
  /** 'project': made for this project; 'unverified': redistribution permission not confirmed by the owner. */
  license: 'project' | 'unverified';
  flags: string[];
}

export const DEFAULT_WALLPAPER_ID = 'serenity';
const BASE = '/wallpapers/';
type Assets = Record<string, { width: number; height: number; color: string; minDim: number; signInDim: number }>;
type Item = { id: string; name: string; focus?: string; pixelated?: boolean; flags?: string[] };

export const WALLPAPER_CATALOG: readonly CatalogWallpaper[] = [
  {
    id: DEFAULT_WALLPAPER_ID, name: 'Yapon osoyishtaligi', kind: 'scene', color: '#16161d', focus: '60% 50%',
    // The scene's horizon band (#c9a27e) needs 65 %: same rule as the paintings (98 % of the picture).
    minDim: 0.65, signInDim: 0.3, audience: ['teacher', 'student'], unlock: { kind: 'default' }, license: 'project', flags: [],
  },
  ...(catalog.items as Item[]).map((it): CatalogWallpaper => {
    const a = (assets as Assets)[it.id];
    return {
      id: it.id, name: it.name, kind: 'image', thumb: BASE + 'thumb/' + it.id + '.webp', full: BASE + 'full/' + it.id + '.webp',
      width: a.width, height: a.height, color: a.color, focus: it.focus ?? '50% 50%', pixelated: it.pixelated,
      minDim: a.minDim, signInDim: a.signInDim, audience: ['teacher'], unlock: { kind: 'default' }, license: 'unverified', flags: it.flags ?? [],
    };
  }),
];

export const wallpaperEntry = (id: string | undefined) => WALLPAPER_CATALOG.find(w => w.id === id) ?? WALLPAPER_CATALOG[0];

/** The wallpapers an audience may choose. Unlocks other than 'default' count only when `isUnlocked` says so. */
export function wallpapersFor(audience: Audience, isUnlocked: (u: Unlock) => boolean = u => u.kind === 'default') {
  return WALLPAPER_CATALOG.filter(w => w.audience.includes(audience) && isUnlocked(w.unlock));
}
