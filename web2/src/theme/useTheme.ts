import { useAppearance, useNav } from '../state/stores';
import { TEACHER_OVERRIDES, editorById, themeById, wallpaperById } from './themes';
import type { ThemeDefinition } from './types';
import { achievementFor, isUnlocked } from '../data/progression';

export function useResolvedTheme() {
  const { themeId, wallpaperId, editorId, preview } = useAppearance();
  const screen = useNav(s => s.screen);
  const teacher = screen === 'teacher';
  let theme: ThemeDefinition = themeById(teacher ? 'serenity' : preview ?? themeId);
  if (teacher) theme = { ...theme, ...TEACHER_OVERRIDES } as ThemeDefinition;
  const wallpaper = wallpaperById(teacher || preview ? theme.wallpaperId : wallpaperId ?? theme.wallpaperId);
  const editor = editorById(preview ? theme.editorSchemeId : editorId ?? theme.editorSchemeId);
  return { theme, wallpaper, editor, teacher };
}

export function themeUnlocked(id: string) {
  const t = themeById(id);
  if (t.unlock.kind === 'default') return true;
  const achievementId = t.unlock.achievementId;
  const a = achievementFor('theme', id);
  return !!a && a.id === achievementId && isUnlocked(a);
}
