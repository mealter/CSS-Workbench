// Entry for /v2/ (integrated build). One React root; the other slots are portals. React renders only into
// [data-react-slot] elements; every engine-managed element is static markup in index.html (see the comment there).
import { StrictMode, Suspense, lazy, useEffect, type ComponentType } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter/wght.css';
import '../src/assets/kanji/kanji.css';
import './integrated.css';
import { useRestores } from '../src/legacy/coursework';
import { bootEngines, courseOf, useEngines, type Engines } from '../src/legacy/engines';
import { useAccountView } from '../src/legacy/accountView';
import { AccountAvatar, AuthClock, Nav, StaticIcons, SyncIcon, SyncLabel, initAccountMenu } from './Chrome';
import { Course, TopicView } from './Explorer';
import { Home } from './Home';
import { Profile } from './Profile';
import { Settings } from './Settings';
import { Backdrop, useTheme } from './kit';
import { parse, useHash, type Route } from './router';
import { Stats } from './Stats';
import { WeeklyLeaderboard, WeeklyTest } from './Weekly';

// Start the engines first: the session request must not wait for React.
void bootEngines();
window.wbV2Debug ??= { boots: 0, accounts: 0, trackers: 0, restores: 0 };

// The step screen (editor, previews, quizzes) is the heaviest chunk: fetched while the student is on the home screen.
type StepProps = { engines: Engines; topicId: string; index: number };
// A page opened before a deploy may ask for a chunk the new deploy no longer has (deploys are atomic). Instead of a
// blank screen: say so, and reload only after the update guard has sent every change (the same guard app-update.js uses).
const Stale = () => (
  <div className="mx-auto max-w-[640px] px-6 pt-16"><div className="win p-6" role="alert">
    <p className="text-lead">Platformaning yangi versiyasi chiqdi. Davom etish uchun sahifani yangilang.</p>
    <button className="btn mt-4" data-variant="primary" type="button" onClick={async () => { if (await window.wbUpdateGuard?.flush?.() !== false) location.reload(); }}>Yangilash</button>
  </div></div>
);
const loadStep = (): Promise<{ default: ComponentType<StepProps> }> => import('./Step').catch(() => ({ default: Stale }));
let StepScreen: ComponentType<StepProps> = lazy(loadStep);
// Fetched right away (6.6 KB gzip, fetched in every session anyway): waiting for idle time could leave a weak PC
// fetching it only when the student opens the first lesson.
setTimeout(() => void loadStep().then(m => { StepScreen = m.default; }), 0);

const slot = (name: string) => document.querySelector<HTMLElement>('[data-react-slot="' + name + '"]')!;
// How strongly each screen dims the wallpaper: reading and coding screens stay quiet.
const CALM: Record<Route['view'], number> = { home: 0, stats: 0.45, profile: 0.55, settings: 0.55, course: 0.45, topic: 0.55, step: 0.88, weekly: 0.88, weeklyLeaderboard: 0.6 };

/** Activity context with the classic page's values (public/index.html activityContext). */
function activityView(r: Route, engines: Engines) {
  if (r.view === 'step') {
    const T = engines.topics.find(t => t.id === r.topicId)!, st = T.steps[r.index];
    return { view: st.questions ? 'quiz' : 'lesson', course: courseOf(T), lesson: T.id + '/' + st.id };
  }
  if (r.view === 'topic') return { view: 'topic', course: courseOf(engines.topics.find(t => t.id === r.topicId)!), lesson: null };
  if (r.view === 'course') return { view: 'course', course: r.course, lesson: null };
  if (r.view === 'weekly') return { view: 'weekly', course: null, lesson: 'weekly/' + r.id };
  if (r.view === 'weeklyLeaderboard') return { view: 'leaderboard', course: null, lesson: null };
  return { view: 'home', course: null, lesson: null };
}

function Screen({ route, engines }: { route: Route; engines: Engines }) {
  const restores = useRestores();
  switch (route.view) {
    case 'course': return <Course engines={engines} course={route.course} />;
    case 'topic': return <TopicView engines={engines} topicId={route.topicId} />;
    case 'stats': return <Stats engines={engines} />;
    case 'profile': return <Profile />;
    case 'settings': return <Settings />;
    case 'step': return <Suspense fallback={<div className="p-10" aria-busy="true"><div className="skeleton h-40" /></div>}><StepScreen key={'@' + restores} engines={engines} topicId={route.topicId} index={route.index} /></Suspense>;
    case 'weekly': return <WeeklyTest id={route.id} />;
    case 'weeklyLeaderboard': return <WeeklyLeaderboard />;
    default: return <Home engines={engines} />;
  }
}

function Root() {
  useTheme();
  const engines = useEngines();
  const hash = useHash();
  const account = useAccountView();
  const route = parse(hash, engines?.topics ?? null);
  useEffect(() => { if (engines) engines.setView(activityView(route, engines)); }, [engines, hash]);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Backdrop calm={CALM[route.view]} />
      {createPortal(<AuthClock />, slot('clock'))}
      {createPortal(<Nav />, slot('nav'))}
      {createPortal(<SyncIcon />, slot('sync-icon'))}
      {createPortal(<SyncLabel />, slot('sync-label'))}
      {createPortal(<AccountAvatar size={36} />, slot('avatar'))}
      {createPortal(<AccountAvatar size={44} />, slot('avatar-lg'))}
      <StaticIcons />
      {/* Like the classic route(), screens render only for a signed-in student (their requests need the session);
          keyed by student so another sign-in starts from fresh screens. */}
      {createPortal(engines && account.signedIn && account.user ? <Screen key={account.user} route={route} engines={engines} /> : <div className="mx-auto max-w-[1320px] px-10 pt-[16vh]" aria-busy="true"><div className="skeleton h-12 w-1/2" /></div>, slot('screen'))}
    </>
  );
}

initAccountMenu();
let root = createRoot(slot('backdrop'));
root.render(<StrictMode><Root /></StrictMode>);
// Test hook: tear down and recreate the whole React tree (what an error boundary reset or a route change can do).
window.wbV2Debug!.remount = () => { root.unmount(); root = createRoot(slot('backdrop')); root.render(<StrictMode><Root /></StrictMode>); };
