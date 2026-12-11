// Appearance preferences per audience: which catalog wallpaper and how strongly it is dimmed. Stored only in this
// browser (localStorage), never sent anywhere. Each audience has its own key, so the teacher's choice never reaches the
// student interface (which today always shows Japanese Serenity and does not read these preferences at all).
// Panels and motion stay in theme.ts (wb.v2.prefs): this module only adds the wallpaper on top of them.
import { DEFAULT_WALLPAPER_ID, wallpaperEntry, wallpapersFor, type Audience, type CatalogWallpaper } from '../../src/theme/wallpaperCatalog';

export interface Appearance { wallpaper: string; dim: number }
export const DEFAULT_DIM = 0.9;
export const MAX_DIM = 0.95;
const key = (a: Audience) => 'wb.' + a + '.appearance';
const EVENT = 'wb-appearance';

/** The dimming actually used: never below what keeps text readable on this wallpaper. */
export const effectiveDim = (w: CatalogWallpaper, dim: number) => Math.min(MAX_DIM, Math.max(w.minDim, dim));
const allowed = (audience: Audience, id: unknown) => typeof id === 'string' && wallpapersFor(audience).some(w => w.id === id);

export function readAppearance(audience: Audience): Appearance {
  try {
    const p = JSON.parse(localStorage.getItem(key(audience)) || '{}');
    const wallpaper = allowed(audience, p.wallpaper) ? p.wallpaper : DEFAULT_WALLPAPER_ID;
    const dim = typeof p.dim === 'number' && isFinite(p.dim) ? p.dim : DEFAULT_DIM;
    return { wallpaper, dim: effectiveDim(wallpaperEntry(wallpaper), dim) };
  } catch { return { wallpaper: DEFAULT_WALLPAPER_ID, dim: DEFAULT_DIM }; }
}

export function saveAppearance(audience: Audience, a: Appearance) {
  const wallpaper = allowed(audience, a.wallpaper) ? a.wallpaper : DEFAULT_WALLPAPER_ID;
  const next = { wallpaper, dim: effectiveDim(wallpaperEntry(wallpaper), a.dim) };
  try { localStorage.setItem(key(audience), JSON.stringify(next)); } catch { /* private mode: this page only */ }
  current.set(audience, next);
  window.dispatchEvent(new Event(EVENT));
}

export function resetAppearance(audience: Audience) {
  try { localStorage.removeItem(key(audience)); } catch { /* ignore */ }
  current.delete(audience); preview = null;
  window.dispatchEvent(new Event(EVENT));
}

// ── Live state for React (useSyncExternalStore) ──────────────────────────────────────────────────────────────────
// A preview is a wallpaper shown before it is applied: it lives only in memory and disappears on reload.
const current = new Map<Audience, Appearance>();
let preview: string | null = null;
export function setPreview(id: string | null) { preview = id; window.dispatchEvent(new Event(EVENT)); }
export const getPreview = () => preview;
export function getAppearance(audience: Audience) {
  let a = current.get(audience);
  if (!a) { a = readAppearance(audience); current.set(audience, a); }
  return a;
}
export function subscribeAppearance(fn: () => void) {
  // Another tab of the same browser changed it: follow along.
  const storage = (e: StorageEvent) => { if (e.key === null || e.key.endsWith('.appearance')) { current.clear(); fn(); } };
  window.addEventListener(EVENT, fn); window.addEventListener('storage', storage);
  return () => { window.removeEventListener(EVENT, fn); window.removeEventListener('storage', storage); };
}
