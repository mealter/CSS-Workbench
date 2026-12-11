// Serenity theme + the student's or teacher's interface preferences (solid panels, reduced motion). Plain TypeScript,
// shared by the student interface and the teacher dashboard so both apply exactly the same variables.
import { themeVars, type Effects } from '../../src/theme/apply';
import { editorById, themeById } from '../../src/theme/themes';

// The integrated build ships no monospace web font (≈90 KB saved): the system ones are close enough for code.
const SERENITY = themeById('serenity');
export const THEME = { ...SERENITY, fonts: { ...SERENITY.fonts, mono: "ui-monospace, 'Cascadia Mono', Consolas, 'SF Mono', Menlo, monospace" } };
export const EDITOR = editorById(THEME.editorSchemeId);

export interface Prefs { solid: boolean; motion: 'system' | 'reduced' }
const KEY = 'wb.v2.prefs';
const DEFAULTS: Prefs = { solid: false, motion: 'system' };

export function readPrefs(): Prefs {
  try { const p = JSON.parse(localStorage.getItem(KEY) || '{}'); return { solid: p.solid === true, motion: p.motion === 'reduced' ? 'reduced' : 'system' }; }
  catch { return { ...DEFAULTS }; }
}

/** Applies the theme variables for the given preferences (once at start, and whenever they change). */
export function applyTheme(p: Prefs = readPrefs()) {
  const fx: Effects = { glass: !p.solid, motion: p.motion, decor: true, particles: false, wallpaperDim: 0, fontScale: 1, contrast: 'normal' };
  const root = document.documentElement, vars = themeVars(THEME, EDITOR, fx);
  // Secondary text a step lighter than the theme default: it sits on translucent panels over the wallpaper.
  vars['--c-ink-muted'] = '#bdb9a8';
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  root.dataset.theme = THEME.id;
  root.dataset.motion = p.motion;
  root.dataset.panels = p.solid ? 'solid' : 'glass';
}

export function savePrefs(p: Prefs) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private mode: applies to this page only */ }
  applyTheme(p);
  window.dispatchEvent(new Event('wb-prefs'));
}
