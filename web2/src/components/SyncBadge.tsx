import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CircleDot, CloudCheck, CloudOff, GitMerge, LoaderCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSync, type SyncStatus } from '../state/stores';

// Wording follows the live client so students meet the same messages after integration.
export const SYNC: Record<SyncStatus, { label: string; short: string; detail: string; tone: string; Icon: typeof CloudCheck }> = {
  saved: { label: 'Barcha o‘zgarishlar saqlandi', short: 'Saqlandi', detail: 'Server ishingizni tasdiqladi. Boshqa qurilmada ham shu holat ochiladi.', tone: 'text-ok', Icon: CloudCheck },
  saving: { label: 'Saqlanmoqda…', short: 'Saqlanmoqda', detail: 'O‘zgarishlar serverga yuborilmoqda. Yozishda davom etavering.', tone: 'text-info', Icon: LoaderCircle },
  unsaved: { label: 'Saqlanmagan o‘zgarishlar', short: 'Kutilmoqda', detail: 'Qurilmada saqlandi. Bir necha soniyadan keyin serverga yuboriladi.', tone: 'text-warn', Icon: CircleDot },
  offline: { label: 'Internet aloqasi mavjud emas', short: 'Oflayn', detail: 'Ish shu brauzerda saqlanmoqda. Aloqa tiklanganda o‘zi yuboriladi. Sahifani yopmang.', tone: 'text-warn', Icon: CloudOff },
  conflict: { label: 'Ikki xil nusxa topildi', short: 'Tiklash', detail: 'Ba’zi mashqlar boshqa qurilmada ham o‘zgargan. Hech narsa o‘chmadi: ikkala nusxa ham saqlangan, kerakligini tanlang.', tone: 'text-accent2', Icon: GitMerge },
  error: { label: 'Sinxronlashda xatolik yuz berdi', short: 'Xatolik', detail: 'Server javob bermadi. Ish qurilmada saqlangan, qayta urinib ko‘ring.', tone: 'text-bad', Icon: AlertTriangle },
};

export function SyncBadge({ compact = false }: { compact?: boolean }) {
  const { status, at, set } = useSync();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false); addEventListener('mousedown', f); return () => removeEventListener('mousedown', f); }, [open]);
  const s = SYNC[status];
  const ago = Math.max(0, Math.round((Date.now() - at) / 60000));
  return (
    <div ref={ref} className="relative">
      <button className={'flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.78rem] transition-colors hover:bg-ink/8 ' + s.tone} onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={'Sinxronlash: ' + s.label}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={status} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.15 }}>
            <s.Icon size={15} className={status === 'saving' ? 'spin' : status === 'unsaved' ? 'pulse' : ''} />
          </motion.span>
        </AnimatePresence>
        {!compact && <span className="font-mono">{s.short}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="win absolute right-0 top-9 z-40 w-80 p-4 text-sm" style={{ boxShadow: 'var(--shadow-pop)' }} initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
            <p className={'flex items-center gap-2 font-semibold ' + s.tone}><s.Icon size={16} /> {s.label}</p>
            <p className="mt-1.5 text-muted">{s.detail}</p>
            <p className="mt-2 font-mono text-[0.72rem] text-faint">Server tasdiqlagan oxirgi saqlash: {ago === 0 ? 'hozirgina' : ago + ' daq oldin'}</p>
            <div className="mt-3 flex gap-2">
              <button className="btn" data-size="sm" data-variant="primary" onClick={() => { set('saving'); setTimeout(() => set('saved'), 700); }}>Hozir saqlash</button>
              {status === 'conflict' && <button className="btn" data-size="sm">Nusxalarni ko‘rish</button>}
            </div>
            <div className="mt-4 border-t hair pt-3">
              <p className="mb-2 font-mono text-[0.68rem] tracking-wider text-faint uppercase">Prototip: holatni ko‘rish</p>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(SYNC) as SyncStatus[]).map(k => <button key={k} className="btn" data-size="sm" aria-pressed={k === status} onClick={() => set(k, k !== 'saved')}>{SYNC[k].short}</button>)}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
