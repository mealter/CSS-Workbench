import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, BookOpen, ChartColumn, CircleDot, CloudCheck, CloudOff, GitMerge, House, Info, KeyRound, LoaderCircle, LogOut,
  MonitorUp, RefreshCw, Settings, Trophy, User, type LucideIcon,
} from 'lucide-react';
import { useAccountView } from '../src/legacy/accountView';
import type { SyncStatus } from '../src/state/stores';
import { Avatar, useClock } from './kit';
import { useHash } from './router';
import { popover } from './ui/popover';

/** Large clock above the sign-in form (the form itself is engine-owned markup). */
export function AuthClock() {
  const { time, date } = useClock();
  return (
    <div className="text-center [text-shadow:0_2px_24px_rgb(0_0_0/0.5)]">
      <p className="font-display text-[clamp(3.5rem,10vw,8rem)] leading-none font-semibold tabular text-ink">{time}</p>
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
      <a href="#home" className="v2-brand kanji" aria-label="Web Workbench: bosh sahifa">学</a>
      {ITEMS.map(i => (
        <a key={i.href} className="v2-nav-item" aria-current={i.match(hash) ? 'page' : undefined} href={i.href}><i.Icon size={18} aria-hidden="true" /><span className="v2-nav-label">{i.label}</span></a>
      ))}
    </>
  );
}

/** Sync state in the bar: icon + short word. Derived from the engine's own #sync/#pending, never written into them. */
const SYNC: Record<SyncStatus, { Icon: LucideIcon; tone: string; label: string }> = {
  saved: { Icon: CloudCheck, tone: 'ok', label: 'Saqlandi' },
  saving: { Icon: LoaderCircle, tone: 'info', label: 'Saqlanmoqda' },
  unsaved: { Icon: CircleDot, tone: 'warn', label: 'Saqlanmagan' },
  offline: { Icon: CloudOff, tone: 'warn', label: 'Aloqa yo‘q' },
  conflict: { Icon: GitMerge, tone: 'conflict', label: 'Ziddiyat' },
  error: { Icon: AlertTriangle, tone: 'bad', label: 'Xato' },
};
export function SyncIcon() {
  const { status } = useAccountView();
  const s = SYNC[status];
  return <s.Icon size={18} className={'v2-tone-' + s.tone + (status === 'saving' ? ' spin' : '')} aria-hidden="true" />;
}
export function SyncLabel() {
  const { status, text } = useAccountView();
  const s = SYNC[status];
  // Everything except "saved" stays visible in the bar (unsaved, offline, conflict and error must never hide in a menu).
  return <span className="v2-sync-text" data-tone={s.tone} data-quiet={status === 'saved' || undefined} title={text}>{s.label}</span>;
}

export function AccountAvatar({ size }: { size: number }) {
  const { user, name } = useAccountView();
  return <Avatar name={name || user || '?'} size={size} />;
}

/** Icons for static (engine-owned) markup: React renders only into the empty [data-icon] spans. */
const ICONS: Record<string, LucideIcon> = { user: User, refresh: RefreshCw, settings: Settings, key: KeyRound, info: Info, classic: MonitorUp, logout: LogOut };
export function StaticIcons() {
  const [spans] = useState(() => [...document.querySelectorAll<HTMLElement>('[data-icon]')]);
  return <>{spans.map((el, i) => { const I = ICONS[el.dataset.icon!]; return I ? createPortal(<I size={18} aria-hidden="true" />, el, 'i' + i) : null; })}</>;
}

/** Account menu (static markup) and the classic-interface link for the current screen. Set up once per page, outside
 *  React's lifecycle, so remounting the interface never adds listeners. */
let menuReady = false;
export function initAccountMenu() {
  if (menuReady) return;
  menuReady = true;
  const menu = document.getElementById('accountMenu')!, link = document.getElementById('classicLink') as HTMLAnchorElement;
  const { close } = popover([document.getElementById('syncChip')!, document.getElementById('profileButton')!], menu);
  const classic = () => {
    // Same screen in the classic interface (identical hash formats); /v2/-only screens open the classic home.
    const hash = location.hash.replace(/^#\/?/, ''), own = hash === 'statistika' || hash === 'profil' || hash === 'sozlamalar';
    link.href = '/' + (hash && !own ? '#' + hash : '');
  };
  classic();
  window.addEventListener('hashchange', () => { close(); classic(); });
}
