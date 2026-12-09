import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useAppearance, useToasts } from '../state/stores';

export function Window({ title, kanji, icon, actions, children, className = '', bodyClassName = 'p-4', calm, index = 0, style, active }: {
  title: ReactNode; kanji?: string; icon?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string; calm?: boolean; index?: number; style?: React.CSSProperties; active?: boolean;
}) {
  return (
    <motion.section
      className={'win flex min-h-0 flex-col ' + className} data-calm={calm || undefined} data-active={active || undefined} style={style}
      initial={{ opacity: 0, scale: 0.965, y: 10 }} animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.42, delay: 0.04 * index, ease: [0.22, 1, 0.36, 1] }}
    >
      <header className="flex h-9 shrink-0 items-center gap-2 border-b hair px-3.5 text-[0.78rem]">
        {icon && <span className="text-accent [&>svg]:size-3.5">{icon}</span>}
        <h2 className="min-w-0 truncate font-mono text-[0.76rem] font-medium tracking-tight text-muted">{title}</h2>
        <div className="ml-auto flex items-center gap-1.5">{actions}{kanji && <span aria-hidden="true" className="kanji text-[0.95rem] leading-none text-gold/70">{kanji}</span>}</div>
      </header>
      <div className={'relative min-h-0 flex-1 ' + bodyClassName}>{children}</div>
    </motion.section>
  );
}

const GRADS = ['#7e9cd8,#957fb8', '#98bb6c,#6a9589', '#e6c384,#ffa066', '#d27e99,#957fb8', '#7fb4ca,#7e9cd8', '#e46876,#e6c384'];
export function Avatar({ name, size = 36, frame = 'none', online }: { name: string; size?: number; frame?: string; online?: boolean }) {
  const initials = name.split(' ').map(p => p[0]).slice(0, 2).join('');
  const g = GRADS[name.length % GRADS.length];
  return (
    <span className={'relative inline-grid shrink-0 place-items-center rounded-full font-semibold text-[#16161d] frame-' + frame} style={{ width: size, height: size, fontSize: size * 0.36, background: `linear-gradient(135deg,${g})` }} aria-hidden="true">
      {initials}
      {online !== undefined && <span className={'absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-surface ' + (online ? 'bg-ok' : 'bg-faint')} />}
    </span>
  );
}

export function Ring({ value, size = 96, stroke = 8, color = 'var(--c-accent)', children, label }: { value: number; size?: number; stroke?: number; color?: string; children?: ReactNode; label: string }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--c-line)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - value) }} transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

export function Bar({ value, color = 'var(--c-accent)', className = 'h-1.5', label }: { value: number; color?: string; className?: string; label?: string }) {
  return (
    <div className={'w-full overflow-hidden rounded-full bg-line ' + className} role={label ? 'progressbar' : undefined} aria-label={label} aria-valuenow={label ? Math.round(value * 100) : undefined} aria-valuemin={0} aria-valuemax={100}>
      <motion.div className="h-full rounded-full" style={{ background: color }} initial={{ width: 0 }} animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

export const Kbd = ({ children }: { children: ReactNode }) => <kbd className="rounded border hair bg-surface-alt px-1.5 py-px font-mono text-[0.7rem] text-muted">{children}</kbd>;

export function Dialog({ open, onClose, title, kanji, children, footer, wide }: { open: boolean; onClose: () => void; title: string; kanji?: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const t = setTimeout(() => ref.current?.querySelector<HTMLElement>('input,button:not([data-close]),[tabindex="0"]')?.focus(), 30);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    addEventListener('keydown', key);
    return () => { clearTimeout(t); removeEventListener('keydown', key); prev?.focus(); };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 grid place-items-center bg-black/45 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={e => e.target === e.currentTarget && onClose()}>
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={'win w-full ' + (wide ? 'max-w-3xl' : 'max-w-md')} style={{ boxShadow: 'var(--shadow-pop)' }}
            initial={{ opacity: 0, scale: 0.94, y: 14 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97, y: 6 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}>
            <header className="flex items-center gap-3 border-b hair px-5 py-3.5">
              {kanji && <span aria-hidden="true" className="kanji text-xl text-gold">{kanji}</span>}
              <h2 className="text-[0.95rem] font-semibold">{title}</h2>
              <button data-close className="btn ml-auto" data-variant="ghost" data-size="icon" onClick={onClose} aria-label="Yopish"><X size={16} /></button>
            </header>
            <div className="max-h-[70vh] overflow-auto px-5 py-4">{children}</div>
            {footer && <footer className="flex justify-end gap-2 border-t hair px-5 py-3">{footer}</footer>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function Toasts() {
  const { items, dismiss } = useToasts();
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-2" role="status" aria-live="polite">
      <AnimatePresence>
        {items.map(t => (
          <motion.div key={t.id} layout className="win pointer-events-auto overflow-hidden" style={{ boxShadow: 'var(--shadow-pop)' }} data-active={t.kind === 'achievement' || undefined}
            initial={{ opacity: 0, x: 40, scale: 0.95 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }} transition={{ type: 'spring', stiffness: 380, damping: 30 }}>
            <div className="flex items-start gap-3 p-3.5">
              {t.kanji ? <motion.span aria-hidden="true" className="kanji grid size-11 shrink-0 place-items-center rounded-lg bg-gold/15 text-2xl text-gold" initial={{ rotate: -20, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.1 }}>{t.kanji}</motion.span>
                : <span className={'mt-1.5 size-2 shrink-0 rounded-full ' + (t.kind === 'error' ? 'bg-bad' : t.kind === 'success' ? 'bg-ok' : 'bg-accent')} />}
              <div className="min-w-0 flex-1">
                {t.kind === 'achievement' && <p className="font-mono text-[0.68rem] tracking-widest text-gold uppercase">Yutuq ochildi</p>}
                <p className="text-sm font-semibold">{t.title}</p>
                {t.body && <p className="mt-0.5 text-[0.8rem] text-muted">{t.body}</p>}
              </div>
              <button className="btn" data-variant="ghost" data-size="sm" onClick={() => dismiss(t.id)} aria-label="Yopish"><X size={14} /></button>
            </div>
            {t.kind === 'achievement' && <motion.div className="h-0.5 bg-gradient-to-r from-accent via-accent2 to-gold" initial={{ scaleX: 1 }} animate={{ scaleX: 0 }} style={{ transformOrigin: 'left' }} transition={{ duration: 6.4, ease: 'linear' }} />}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** A handful of drifting particles; only transform animates, and they disappear with reduced motion. */
export function Particles({ kind }: { kind: 'none' | 'petals' | 'fireflies' | 'snow' }) {
  const enabled = useAppearance(s => s.effects.particles && s.effects.motion !== 'reduced');
  if (!enabled || kind === 'none') return null;
  return (
    <div className="particles pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 14 }, (_, i) => {
        const left = (i * 53) % 100, delay = -(i * 2.7), dur = 14 + (i % 5) * 3;
        const style: React.CSSProperties = kind === 'fireflies'
          ? { left: left + '%', top: 30 + ((i * 37) % 60) + '%', width: 4, height: 4, borderRadius: 9, background: 'var(--c-accent)', boxShadow: '0 0 10px var(--c-accent)', opacity: 0.4, animation: `float ${5 + (i % 4)}s ease-in-out ${delay}s infinite` }
          : { left: left + 10 + '%', top: 0, width: kind === 'snow' ? 3 : 9, height: kind === 'snow' ? 3 : 6, borderRadius: kind === 'snow' ? 9 : '60% 0 60% 0', background: kind === 'snow' ? '#fff' : 'var(--c-accent)', opacity: 0.6, animation: `fall ${dur}s linear ${delay}s infinite` };
        return <span key={i} className="absolute will-change-transform" style={style} />;
      })}
    </div>
  );
}

export const fmtDur = (sec: number) => { if (!sec) return '0 daq'; if (sec < 60) return '<1 daq'; const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60); return h ? h + ' soat' + (m ? ' ' + m + ' daq' : '') : m + ' daq'; };
export const pct = (v: number) => (Math.round(v * 1000) / 10).toString().replace('.', ',') + '%';
