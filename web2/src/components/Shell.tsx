import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Code2, Flame, House, ListChecks, LogOut, Palette, Settings, Timer, Trophy, UserRound, GraduationCap , ChartColumn } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ME } from '../data/mock';
import { useAppearance, useNav, type Screen } from '../state/stores';
import { useResolvedTheme } from '../theme/useTheme';
import { Artwork } from './Artwork';
import { SyncBadge } from './SyncBadge';
import { Avatar, Dialog, Particles, fmtDur } from './ui';

const DAYS = ['Yakshanba', 'Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba'];
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
export function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 15_000); return () => clearInterval(t); }, []);
  return { now, time: now.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit', hour12: false }), date: `${DAYS[now.getDay()]}, ${now.getDate()}-${MONTHS[now.getMonth()]}` };
}

/** Wallpaper layer. `calm` dims it for reading-heavy screens; it is painted once and never animates. */
export function Backdrop({ calm = 0 }: { calm?: number }) {
  const { wallpaper, theme } = useResolvedTheme();
  const userDim = useAppearance(s => s.effects.wallpaperDim);
  const dim = Math.max(calm, userDim);
  return (
    <>
      <div className="fixed inset-0 -z-10 bg-bg" aria-hidden="true">
        <AnimatePresence initial={false}>
          <motion.div key={wallpaper.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            <Artwork spec={wallpaper} grain={theme.decor.grain && calm < 0.5} className="h-full w-full" />
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 bg-bg transition-opacity duration-500" style={{ opacity: dim }} />
      </div>
      {calm < 0.5 && <Particles kind={theme.decor.particles} />}
    </>
  );
}

const SPACES: Array<{ id: Screen; n: string; label: string; Icon: typeof House }> = [
  { id: 'desktop', n: '一', label: 'Ish stoli', Icon: House },
  { id: 'workspace', n: '二', label: 'Kod', Icon: Code2 },
  { id: 'explorer', n: '三', label: 'Kurslar', Icon: BookOpen },
  { id: 'quiz', n: '四', label: 'Testlar', Icon: ListChecks },
  { id: 'stats', n: '五', label: 'Statistika', Icon: ChartColumn },
  { id: 'leaderboard', n: '六', label: 'Reyting', Icon: Trophy },
  { id: 'studio', n: '七', label: 'Rice Studio', Icon: Palette },
];

function Module({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={'flex h-11 items-center gap-1 rounded-xl px-2 ' + className} style={{ background: 'color-mix(in oklab, var(--c-surface) calc(var(--panel-alpha) * 100%), transparent)', backdropFilter: 'var(--panel-blur)', WebkitBackdropFilter: 'var(--panel-blur)', boxShadow: 'inset 0 0 0 1px var(--c-line)' }}>{children}</div>;
}

export function TopBar({ minimal = false }: { minimal?: boolean }) {
  const { screen, go } = useNav();
  const { time, date } = useClock();
  const { theme } = useResolvedTheme();
  const frame = useAppearance(s => s.frameId);
  const [menu, setMenu] = useState(false);
  const [settings, setSettings] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!menu) return; const f = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setMenu(false); addEventListener('mousedown', f); return () => removeEventListener('mousedown', f); }, [menu]);
  return (
    <motion.nav className="relative z-30 flex shrink-0 items-center gap-2 px-[var(--win-gap)] pt-[var(--win-gap)] text-ui" aria-label="Asosiy panel"
      initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
      <Module className="min-w-0 overflow-x-auto">
        <button className="flex shrink-0 items-center gap-1.5 rounded-md px-1.5 py-1 hover:bg-ink/8" onClick={() => go('desktop')} aria-label="Web Workbench — ish stoli">
          {theme.decor.kanji ? <span className="kanji text-lead leading-none text-gold">学</span> : <span className="font-mono font-bold text-accent">wb</span>}
          <span className="hidden font-mono font-semibold tracking-tight lg:inline">workbench</span>
        </button>
        <span className="mx-0.5 h-4 w-px bg-line" />
        <ul className="flex items-center gap-0.5">
          {SPACES.map(s => {
            const active = screen === s.id;
            return (
              <li key={s.id}>
                <button onClick={() => go(s.id)} aria-current={active ? 'page' : undefined} title={s.label}
                  className={'relative flex h-8 items-center gap-2 rounded-lg px-2.5 transition-colors ' + (active ? 'text-accent-ink' : 'text-muted hover:bg-ink/8 hover:text-ink')}>
                  {active && <motion.span layoutId="ws-pill" className="absolute inset-0 rounded-lg bg-accent" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <span className="relative flex items-center gap-1.5">
                    {theme.decor.kanji ? <span className="kanji text-body leading-none">{s.n}</span> : <s.Icon size={16} />}
                    <span className={minimal ? 'hidden' : 'hidden whitespace-nowrap xl:inline'}>{s.label}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Module>
      <Module className="mx-auto hidden px-3 font-mono md:flex">
        <span className="font-semibold tabular text-ink">{time}</span>
        <span className="hidden text-faint 2xl:inline">·</span>
        <span className="hidden whitespace-nowrap text-muted 2xl:inline">{date}</span>
      </Module>
      <Module className="ml-auto shrink-0 md:ml-0">
        {!minimal && <>
          <span className="hidden items-center gap-1 px-1.5 text-gold sm:flex" title="Izchillik: ketma-ket o‘qilgan kunlar"><Flame size={16} /><span className="font-mono tabular">{ME.streak}</span></span>
          <span className="hidden items-center gap-1 px-1.5 whitespace-nowrap text-muted 2xl:flex" title="Bugungi faol o‘qish vaqti"><Timer size={16} className="text-info" /><span className="font-mono tabular">{fmtDur(ME.todayActive)}</span></span>
          <span className="mx-0.5 hidden h-4 w-px bg-line sm:block" />
        </>}
        <SyncBadge compact={minimal} />
        <span className="mx-0.5 h-4 w-px bg-line" />
        <div ref={ref} className="relative">
          <button className="flex items-center gap-2 rounded-md py-0.5 pr-1.5 pl-0.5 hover:bg-ink/8" onClick={() => setMenu(m => !m)} aria-expanded={menu} aria-haspopup="menu">
            <Avatar name={ME.name} size={24} frame={frame} />
            <span className="hidden font-medium sm:inline">{ME.first}</span>
          </button>
          <AnimatePresence>
            {menu && (
              <motion.div role="menu" className="win absolute right-0 top-10 z-40 w-60 p-1.5" style={{ boxShadow: 'var(--shadow-pop)' }} initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.16 }}>
                <div className="flex items-center gap-3 border-b hair px-2.5 pt-1.5 pb-3">
                  <Avatar name={ME.name} size={38} frame={frame} />
                  <div className="min-w-0"><p className="truncate font-semibold">{ME.name}</p><p className="font-mono text-meta text-faint">{ME.login} · {ME.group}</p></div>
                </div>
                {[
                  { Icon: UserRound, label: 'Profil va yutuqlar', act: () => go('studio', 'achievements') },
                  { Icon: Palette, label: 'Rice Studio', act: () => go('studio') },
                  { Icon: Settings, label: 'Sozlamalar', act: () => setSettings(true) },
                  { Icon: GraduationCap, label: 'O‘qituvchi ko‘rinishi (prototip)', act: () => go('teacher') },
                ].map(i => <button key={i.label} role="menuitem" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left hover:bg-ink/8" onClick={() => { setMenu(false); i.act(); }}><i.Icon size={15} className="text-muted" />{i.label}</button>)}
                <button role="menuitem" className="flex w-full items-center gap-2.5 rounded-md border-t hair px-2.5 py-2 text-left text-bad hover:bg-bad/10" onClick={() => go('login')}><LogOut size={15} />Chiqish</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </Module>
      <SettingsDialog open={settings} onClose={() => setSettings(false)} />
    </motion.nav>
  );
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-2.5">
      <span><span className="block text-ui font-medium">{label}</span>{hint && <span className="block text-meta text-muted">{hint}</span>}</span>
      <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={'relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition-colors ' + (checked ? 'bg-accent' : 'bg-line-strong')}>
        <span className={'absolute top-0.5 size-4 rounded-full bg-ink shadow transition-transform ' + (checked ? 'translate-x-4.5 bg-accent-ink' : 'translate-x-0.5')} />
      </button>
    </label>
  );
}

/** Usability settings are never locked behind achievements. */
export function AccessibilityControls() {
  const { effects, setFx } = useAppearance();
  return (
    <div className="divide-y divide-line">
      <Toggle label="Shaffof oynalar" hint="O‘chirilsa, oynalar to‘q rangli bo‘ladi. Kuchsiz kompyuterlar uchun tezroq." checked={effects.glass} onChange={v => setFx({ glass: v })} />
      <Toggle label="Bezak animatsiyalari" hint="Gulbarglar va uchqunlar." checked={effects.particles} onChange={v => setFx({ particles: v })} />
      <div className="py-2.5">
        <p className="text-ui font-medium">Harakat</p>
        <div className="seg mt-2">{([['system', 'Tizim bo‘yicha'], ['full', 'To‘liq'], ['reduced', 'Kamaytirilgan']] as const).map(([k, l]) => <button key={k} aria-pressed={effects.motion === k} onClick={() => setFx({ motion: k })}>{l}</button>)}</div>
      </div>
      <div className="py-2.5">
        <p className="text-ui font-medium">Matn o‘lchami</p>
        <div className="seg mt-2">{([[0.94, 'Kichik'], [1, 'Odatiy'], [1.125, 'Katta'], [1.25, 'Juda katta']] as const).map(([k, l]) => <button key={k} aria-pressed={effects.fontScale === k} onClick={() => setFx({ fontScale: k })}>{l}</button>)}</div>
      </div>
      <Toggle label="Yuqori kontrast" hint="Ikkinchi darajali matnlar ham to‘liq yorqinlikda." checked={effects.contrast === 'high'} onChange={v => setFx({ contrast: v ? 'high' : 'normal' })} />
      <div className="py-2.5">
        <p className="text-ui font-medium">Fon rasmini xiralashtirish</p>
        <input type="range" min={0} max={0.9} step={0.05} value={effects.wallpaperDim} onChange={e => setFx({ wallpaperDim: +e.target.value })} className="mt-2 w-full accent-[var(--c-accent)]" aria-label="Fon rasmini xiralashtirish" />
      </div>
    </div>
  );
}

function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [visible, setVisible] = useState(true);
  return (
    <Dialog open={open} onClose={onClose} title="Sozlamalar" kanji="設" footer={<button className="btn" data-variant="primary" onClick={onClose}>Tayyor</button>}>
      <p className="font-mono text-meta tracking-wider text-faint uppercase">Qulaylik — har doim ochiq</p>
      <AccessibilityControls />
      <p className="mt-4 font-mono text-meta tracking-wider text-faint uppercase">Maxfiylik</p>
      <Toggle label="Reytingda ismim ko‘rinsin" hint="O‘chirilsa, umumiy reytingda ko‘rinmaysiz. Natijalaringizni faqat siz va o‘qituvchi ko‘radi." checked={visible} onChange={setVisible} />
    </Dialog>
  );
}
