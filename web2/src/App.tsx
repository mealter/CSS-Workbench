import { MotionConfig, motion } from 'motion/react';
import { Suspense, lazy, useLayoutEffect, type ComponentType } from 'react';
import { Backdrop, TopBar } from './components/Shell';
import { Toasts } from './components/ui';
import { useAppearance, useNav, useUi, type Screen } from './state/stores';
import { themeVars } from './theme/apply';
import { Eye } from 'lucide-react';
import { useResolvedTheme } from './theme/useTheme';
import Desktop from './screens/Desktop';

// Secondary screens are split into their own chunks. A lazy() component suspends on its first render even
// when its chunk is already downloaded, and React then holds the fallback for ~300 ms; so once a chunk is
// prefetched, the resolved component replaces the lazy one and later navigation renders synchronously.
type Loader = () => Promise<{ default: ComponentType }>;
const SCREENS = {} as Record<Screen, ComponentType>;
const LOADERS: Partial<Record<Screen, Loader>> = {
  login: () => import('./screens/Login'), workspace: () => import('./screens/Workspace'), explorer: () => import('./screens/Explorer'),
  studio: () => import('./screens/Studio'), leaderboard: () => import('./screens/Leaderboard'), teacher: () => import('./screens/Teacher'), quiz: () => import('./screens/Quiz'), stats: () => import('./screens/Stats'),
};
SCREENS.desktop = Desktop;
for (const [k, load] of Object.entries(LOADERS) as Array<[Screen, Loader]>) SCREENS[k] = lazy(load);
const preload = (k: Screen) => LOADERS[k]?.().then(m => { SCREENS[k] = m.default; });
// The editor is the heaviest chunk; fetch it (then the rest) while the student is still on the desktop.
const idle = (f: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 2500));
idle(() => { void preload('workspace')?.then(() => idle(() => (['explorer', 'quiz', 'stats', 'leaderboard', 'studio'] as Screen[]).forEach(preload))); });

// How strongly each screen calms the wallpaper: reading and coding screens stay quiet.
const CALM: Record<Screen, number> = { login: 0, desktop: 0, studio: 0, explorer: 0.35, leaderboard: 0.3, quiz: 0.55, workspace: 0.86, teacher: 0.9, stats: 0.3 };

function Loading() {
  return <div className="grid flex-1 grid-cols-3 gap-[var(--win-gap)] p-[var(--win-gap)]" aria-busy="true" aria-label="Yuklanmoqda">{[0, 1, 2].map(i => <div key={i} className="win p-4"><div className="skeleton h-4 w-1/3" /><div className="skeleton mt-4 h-24" /></div>)}</div>;
}

export function App() {
  const { theme, editor } = useResolvedTheme();
  const effects = useAppearance(s => s.effects), preview = useAppearance(s => s.preview), setAppearance = useAppearance(s => s.set);
  const go = useNav(s => s.go);
  const screen = useNav(s => s.screen);
  const focus = useUi(s => s.focus);
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(themeVars(theme, editor, effects))) root.style.setProperty(k, v);
    root.dataset.motion = effects.motion; root.dataset.theme = theme.id;
  }, [theme, editor, effects]);
  const Current = SCREENS[screen];
  const bar = screen !== 'login' && screen !== 'teacher' && !(screen === 'workspace' && focus);
  return (
    <MotionConfig reducedMotion={effects.motion === 'reduced' ? 'always' : effects.motion === 'full' ? 'never' : 'user'}>
      <Backdrop calm={CALM[screen]} />
      <div className="flex h-full flex-col">
        {bar && <TopBar minimal={screen === 'workspace'} />}
        {/* No exit animation: the next screen mounts in the same frame as the click and fades in. */}
        <motion.main key={screen} className="flex min-h-0 flex-1 flex-col" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}>
          <Suspense fallback={<Loading />}><Current /></Suspense>
        </motion.main>
      </div>
      {preview && screen !== 'teacher' && (
        <motion.div className="win fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 py-1.5 pr-1.5 pl-4 text-small" data-active="true" initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
          <Eye size={15} className="text-accent" /><span>Sinov: <b>{theme.name}</b></span>
          {screen !== 'studio' && <button className="btn" data-size="sm" onClick={() => go('studio')}>Rice Studio</button>}
          <button className="btn" data-size="sm" data-variant="primary" onClick={() => setAppearance({ preview: null })}>Tugatish</button>
        </motion.div>
      )}
      <Toasts />
    </MotionConfig>
  );
}
