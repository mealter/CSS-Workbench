// Entry for /v2/ (integrated build). One React root; the other slots are portals. React renders only into
// [data-react-slot] elements; every engine-managed element is static markup in index.html (see the comment there).
import { StrictMode, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/jetbrains-mono';
import '@fontsource-variable/inter/wght.css';
import '../src/assets/kanji/kanji.css';
import './integrated.css';
import { Backdrop } from '../src/components/Shell';
import { useAppearance } from '../src/state/stores';
import { themeVars } from '../src/theme/apply';
import { useResolvedTheme } from '../src/theme/useTheme';
import { bootEngines } from '../src/legacy/engines';
import { AuthClock, Nav, SyncIcon } from './Chrome';
import { Home } from './Home';

// Start the engines first: the session request must not wait for React.
void bootEngines();
window.wbV2Debug ??= { boots: 0, accounts: 0, trackers: 0, restores: 0 };

const slot = (name: string) => document.querySelector<HTMLElement>('[data-react-slot="' + name + '"]')!;

function Root() {
  const { theme, editor } = useResolvedTheme();
  const effects = useAppearance(s => s.effects);
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [k, v] of Object.entries(themeVars(theme, editor, effects))) root.style.setProperty(k, v);
    root.dataset.motion = effects.motion; root.dataset.theme = theme.id;
  }, [theme, editor, effects]);
  return (
    <MotionConfig reducedMotion={effects.motion === 'reduced' ? 'always' : effects.motion === 'full' ? 'never' : 'user'}>
      <Backdrop calm={0} />
      {createPortal(<AuthClock />, slot('clock'))}
      {createPortal(<Nav />, slot('nav'))}
      {createPortal(<SyncIcon />, slot('sync-icon'))}
      {createPortal(<Home />, slot('screen'))}
    </MotionConfig>
  );
}

let root = createRoot(slot('backdrop'));
root.render(<StrictMode><Root /></StrictMode>);
// Test hook: tear down and recreate the whole React tree (what an error boundary reset or a route change can do).
window.wbV2Debug!.remount = () => { root.unmount(); root = createRoot(slot('backdrop')); root.render(<StrictMode><Root /></StrictMode>); };
