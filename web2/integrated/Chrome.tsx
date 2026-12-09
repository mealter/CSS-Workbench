import { AlertTriangle, BookOpen, ChartColumn, CircleDot, CloudCheck, CloudOff, GitMerge, House, LoaderCircle, MonitorUp, Trophy } from 'lucide-react';
import { useAccountView } from '../src/legacy/accountView';
import { useClock } from './kit';
import { useHash } from './router';

/** Large clock above the sign-in form (the form itself is engine-owned markup). */
export function AuthClock() {
  const { time, date } = useClock();
  return (
    <div className="text-center [text-shadow:0_2px_24px_rgb(0_0_0/0.5)]">
      <p className="font-display text-[clamp(4rem,10vw,8rem)] leading-none font-semibold tabular text-ink">{time}</p>
      <p className="mt-2 font-mono text-body tracking-[0.25em] text-ink/80 uppercase">{date}</p>
    </div>
  );
}

const ITEMS = [
  { href: '#home', label: 'Ish stoli', Icon: House, match: (h: string) => h === '' || h === 'home' },
  { href: '#course/css', label: 'Kurslar', Icon: BookOpen, match: (h: string) => h.startsWith('course/') },
  { href: '#statistika', label: 'Statistika', Icon: ChartColumn, match: (h: string) => h === 'statistika' },
  { href: '/v2/leaderboard.html', label: 'Reyting', Icon: Trophy, match: () => false },
];

export function Nav() {
  const hash = useHash().replace(/^#\/?/, '');
  return (
    <>
      <a href="#home" className="kanji px-1.5 text-lead leading-none text-gold" aria-label="Web Workbench: bosh sahifa">学</a>
      {ITEMS.map(i => (
        <a key={i.href} className="v2-nav-item" aria-current={i.match(hash) ? 'page' : undefined} href={i.href}><i.Icon size={16} /><span className="v2-nav-label">{i.label}</span></a>
      ))}
      {/* Same screen in the classic interface: the hash formats are identical. */}
      <a className="v2-nav-item" href={'/' + (hash ? '#' + hash : '')} title="Shu sahifani klassik interfeysda ochish"><MonitorUp size={16} /><span className="v2-nav-label">Klassik</span></a>
    </>
  );
}

/** Icon beside the engine's own #sync text; derived from it, never written into it. */
export function SyncIcon() {
  const { status } = useAccountView();
  const s = SYNC_ICON[status];
  return <s.Icon size={16} className={s.tone + (status === 'saving' ? ' spin' : '')} aria-hidden="true" />;
}

const SYNC_ICON = {
  saved: { Icon: CloudCheck, tone: 'text-ok' }, saving: { Icon: LoaderCircle, tone: 'text-info' }, unsaved: { Icon: CircleDot, tone: 'text-warn' },
  offline: { Icon: CloudOff, tone: 'text-warn' }, conflict: { Icon: GitMerge, tone: 'text-accent2' }, error: { Icon: AlertTriangle, tone: 'text-bad' },
};
