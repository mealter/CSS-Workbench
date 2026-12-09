import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Effects } from '../theme/apply';

// ---------------------------------------------------------------- appearance (prototype-only key)
interface Appearance {
  themeId: string;
  wallpaperId: string | null;   // null = the theme's own wallpaper
  editorId: string | null;      // null = the theme's own editor scheme
  frameId: string;
  effects: Effects;
  preview: string | null;       // Rice Studio "try on" without equipping
  set: (p: Partial<Omit<Appearance, 'set' | 'setFx'>>) => void;
  setFx: (p: Partial<Effects>) => void;
}
export const useAppearance = create<Appearance>()(persist((set) => ({
  themeId: 'serenity', wallpaperId: null, editorId: null, frameId: 'none',
  effects: { glass: true, motion: 'system', decor: true, particles: true, wallpaperDim: 0, fontScale: 1, contrast: 'normal' },
  preview: null,
  set: p => set(p),
  setFx: p => set(s => ({ effects: { ...s.effects, ...p } })),
}), { name: 'wb2-prototype-appearance', partialize: ({ preview: _p, set: _s, setFx: _f, ...rest }) => rest }));

// ---------------------------------------------------------------- navigation (hash based, deep-linkable)
export type Screen = 'login' | 'desktop' | 'workspace' | 'explorer' | 'studio' | 'leaderboard' | 'teacher' | 'quiz' | 'stats';
const SCREENS: Screen[] = ['login', 'desktop', 'workspace', 'explorer', 'studio', 'leaderboard', 'teacher', 'quiz', 'stats'];
function parse(): { screen: Screen; arg: string } {
  const [s, ...rest] = location.hash.replace(/^#\/?/, '').split('/');
  return { screen: (SCREENS as string[]).includes(s) ? (s as Screen) : 'login', arg: decodeURIComponent(rest.join('/')) };
}
interface Nav { screen: Screen; arg: string; go: (screen: Screen, arg?: string) => void }
export const useNav = create<Nav>()(set => ({
  ...parse(),
  go: (screen, arg = '') => { const h = '#/' + screen + (arg ? '/' + arg : ''); if (location.hash !== h) history.pushState(null, '', h); set({ screen, arg }); },
}));
addEventListener('popstate', () => useNav.setState(parse()));

// ---------------------------------------------------------------- coursework sync (simulated)
export type SyncStatus = 'saved' | 'saving' | 'unsaved' | 'offline' | 'conflict' | 'error';
interface Sync { status: SyncStatus; at: number; forced: boolean; set: (s: SyncStatus, forced?: boolean) => void; edit: () => void }
let timer: ReturnType<typeof setTimeout> | undefined;
export const useSync = create<Sync>()((set, get) => ({
  status: 'saved', at: Date.now() - 4 * 60_000, forced: false,
  set: (status, forced = false) => { clearTimeout(timer); set({ status, forced, at: status === 'saved' ? Date.now() : get().at }); },
  // Mirrors the real client: edits are stored on the device at once and sent after a short pause.
  edit: () => {
    if (get().forced) return;
    clearTimeout(timer); set({ status: 'unsaved' });
    timer = setTimeout(() => { set({ status: 'saving' }); timer = setTimeout(() => set({ status: 'saved', at: Date.now() }), 700); }, 1200);
  },
}));

// ---------------------------------------------------------------- transient interface state
export const useUi = create<{ focus: boolean; setFocus: (v: boolean) => void }>()(set => ({ focus: false, setFocus: focus => set({ focus }) }));

// ---------------------------------------------------------------- toasts
export interface Toast { id: number; kind: 'info' | 'success' | 'achievement' | 'error'; title: string; body?: string; kanji?: string }
interface Toasts { items: Toast[]; push: (t: Omit<Toast, 'id'>) => void; dismiss: (id: number) => void }
let seq = 0;
export const useToasts = create<Toasts>()(set => ({
  items: [],
  push: t => { const id = ++seq; set(s => ({ items: [...s.items, { ...t, id }] })); setTimeout(() => set(s => ({ items: s.items.filter(x => x.id !== id) })), t.kind === 'achievement' ? 6500 : 3800); },
  dismiss: id => set(s => ({ items: s.items.filter(x => x.id !== id) })),
}));
