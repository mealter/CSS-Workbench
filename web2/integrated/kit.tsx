// Motion-free building blocks for the integrated interface. Same look as the prototype's components, but CSS
// transitions instead of the animation library: smaller bundle, less work per render on weak school computers.
import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Artwork } from '../src/components/Artwork';
import { wallpaperById } from '../src/theme/themes';
import { avatarTone, initials } from './ui/avatar';
import { THEME, applyTheme } from './ui/theme';

const WALLPAPER = wallpaperById(THEME.wallpaperId);

/** Applies the Serenity theme with the saved interface preferences (and again when they change). */
export function useTheme() {
  useLayoutEffect(() => {
    applyTheme();
    const again = () => applyTheme();
    window.addEventListener('wb-prefs', again);
    return () => window.removeEventListener('wb-prefs', again);
  }, []);
}

/** Initials avatar with a deterministic colour (same as the teacher dashboard's). */
export function Avatar({ name, size = 36, className = '' }: { name: string; size?: number; className?: string }) {
  return (
    <span className={'v2-avatar ' + className} aria-hidden="true" style={{ ['--av' as string]: avatarTone(name || '?'), width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {initials(name || '?')}
    </span>
  );
}

/** Wallpaper, painted once. `calm` (0–1) dims it for reading and coding screens. */
export function Backdrop({ calm }: { calm: number }) {
  return (
    <div className="fixed inset-0 -z-10 bg-bg" aria-hidden="true">
      <Artwork spec={WALLPAPER} className="h-full w-full" />
      <div className="absolute inset-0 bg-bg transition-opacity duration-500" style={{ opacity: calm }} />
    </div>
  );
}

export function Window({ title, kanji, actions, children, className = '', bodyClassName = 'p-4', active, calm }: {
  title: ReactNode; kanji?: string; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; active?: boolean; calm?: boolean;
}) {
  return (
    <section className={'win v2-enter flex min-h-0 flex-col ' + className} data-active={active || undefined} data-calm={calm || undefined}>
      <header className="flex h-11 shrink-0 items-center gap-2.5 border-b hair px-4">
        <h2 className="min-w-0 truncate font-mono text-small font-medium tracking-tight text-muted">{title}</h2>
        <div className="ml-auto flex items-center gap-1.5">{actions}{kanji && <span aria-hidden="true" className="kanji text-lead leading-none text-gold/70">{kanji}</span>}</div>
      </header>
      <div className={'relative min-h-0 flex-1 ' + bodyClassName}>{children}</div>
    </section>
  );
}

export function Ring({ value, size = 88, stroke = 8, label, children }: { value: number; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-line)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-accent)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value)} className="transition-[stroke-dashoffset] duration-700" />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, label, className = 'h-1.5' }: { value: number; label?: string; className?: string }) {
  return (
    <div className={'w-full overflow-hidden rounded-full bg-line ' + className} role={label ? 'progressbar' : undefined} aria-label={label} aria-valuenow={label ? Math.round(value * 100) : undefined} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: Math.max(0, Math.min(1, value)) * 100 + '%' }} />
    </div>
  );
}

export const pct = (v: number) => (Math.round(v * 1000) / 10).toString().replace('.', ',') + '%';

const DAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
/** Minute clock (updates every 15 s; no per-second renders). */
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return { now, time: now.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false }), date: `${DAYS[now.getDay()]}, ${now.getDate()}-${MONTHS[now.getMonth()]}` };
}
