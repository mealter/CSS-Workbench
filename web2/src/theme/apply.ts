import type { EditorScheme, ThemeDefinition } from './types';

export interface Effects { glass: boolean; motion: 'system' | 'full' | 'reduced'; decor: boolean; particles: boolean; wallpaperDim: number; fontScale: number; contrast: 'normal' | 'high' }

const kebab = (s: string) => s.replace(/[A-Z]/g, m => '-' + m.toLowerCase());

/** Turns a theme into CSS custom properties. Every screen reads only these variables. */
export function themeVars(theme: ThemeDefinition, editor: EditorScheme, fx: Effects): Record<string, string> {
  const v: Record<string, string> = {};
  for (const [k, val] of Object.entries(theme.colors)) v['--c-' + kebab(k)] = val;
  if (fx.contrast === 'high') { v['--c-ink-muted'] = theme.colors.ink; v['--c-ink-faint'] = theme.colors.inkMuted; v['--c-line'] = theme.colors.lineStrong; }
  for (const [k, val] of Object.entries(editor)) if (k !== 'id' && k !== 'name') v['--ed-' + kebab(k)] = val;
  v['--f-ui'] = theme.fonts.ui; v['--f-mono'] = theme.fonts.mono; v['--f-display'] = theme.fonts.display;
  v['--win-radius'] = theme.window.radius + 'px';
  v['--win-border'] = theme.window.border + 'px';
  v['--win-gap'] = theme.window.gap + 'px';
  const glass = fx.glass;
  v['--panel-alpha'] = String(glass ? theme.panel.opacity : 1);
  v['--panel-blur'] = glass ? `blur(${theme.panel.blur}px) saturate(${theme.panel.saturate})` : 'none';
  v['--shadow-win'] = theme.shadow.window;
  v['--shadow-pop'] = theme.shadow.popover;
  v['--wall-dim'] = String(fx.wallpaperDim);
  v['--ease'] = `cubic-bezier(${theme.motion.ease.join(',')})`;
  v['--font-scale'] = String(fx.fontScale);
  return v;
}
