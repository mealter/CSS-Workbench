// The only React on the teacher page: the Serenity wallpaper behind the shell and the icons in the static markup
// (portals into empty [data-icon] spans). Shares its chunks with the student interface.
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import {
  Activity, ArrowLeft, ArrowRight, CalendarCheck, ChevronDown, Eye, EyeOff, FileBarChart, GraduationCap, Info, KeyRound, LayoutDashboard,
  LockKeyhole, LogOut, MonitorUp, Search, Settings, Trophy, User, Users, type LucideIcon,
} from 'lucide-react';
import { Artwork } from '../../src/components/Artwork';
import { wallpaperById } from '../../src/theme/themes';
import { THEME } from '../ui/theme';

const WALLPAPER = wallpaperById(THEME.wallpaperId);

const ICONS: Record<string, LucideIcon> = {
  teacher: GraduationCap, user: User, lock: LockKeyhole, overview: LayoutDashboard, students: Users, activity: Activity, weekly: CalendarCheck,
  reports: FileBarChart, trophy: Trophy, settings: Settings, classic: MonitorUp, chevron: ChevronDown, key: KeyRound, logout: LogOut,
  arrow: ArrowRight, search: Search, info: Info, back: ArrowLeft,
};

function Icons() {
  const [spans] = useState(() => [...document.querySelectorAll<HTMLElement>('[data-icon]')]);
  return <>{spans.map((el, i) => {
    const key = el.dataset.icon!;
    if (key === 'eye') return createPortal(<><Eye className="i-off" size={20} /><EyeOff className="i-on" size={20} /></>, el, 'i' + i);
    const I = ICONS[key];
    return I ? createPortal(<I size={key === 'teacher' ? 28 : 18} aria-hidden="true" />, el, 'i' + i) : null;
  })}</>;
}

const dashboard = () => document.getElementById('dashboard')!;
function useSignedIn() {
  const [signedIn, setSignedIn] = useState(() => !dashboard().hidden);
  useEffect(() => {
    const o = new MutationObserver(() => setSignedIn(!dashboard().hidden));
    o.observe(dashboard(), { attributes: true, attributeFilter: ['hidden'] });
    setSignedIn(!dashboard().hidden);
    return () => o.disconnect();
  }, []);
  return signedIn;
}

function Root() {
  const signedIn = useSignedIn();
  // Sign-in: the wallpaper softly dimmed; dashboard: mostly calm surface, the wallpaper only as a hint.
  return <><Artwork spec={WALLPAPER} className="h-full w-full" /><div className="t-calm" style={{ opacity: signedIn ? 0.9 : 0.3 }} /><Icons /></>;
}

export function mountReact(slot: HTMLElement) {
  createRoot(slot).render(<Root />);
}
