import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, Crown, EyeOff, Lock, Search, Trophy, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Bar, Window, fmtDur, pct } from '../components/ui';
import { ME, STUDENTS, type Student } from '../data/mock';
import { FRAMES } from '../data/progression';

// Same categories, periods and ranking rules as the live leaderboard (public/leaderboard.js).
const CATS = [
  { id: 'overall', label: 'Umumiy natija', unit: 'pct', lifetime: true }, { id: 'html', label: 'HTML', unit: 'pct', lifetime: true }, { id: 'css', label: 'CSS', unit: 'pct', lifetime: true },
  { id: 'active', label: 'Faollik', unit: 'time' }, { id: 'coding', label: 'Kod yozish', unit: 'time' }, { id: 'exercises', label: 'Mashqlar', unit: 'count' }, { id: 'streak', label: 'Izchillik', unit: 'days', current: true },
] as const;
type Cat = (typeof CATS)[number];
const PERIODS = [['today', 'Bugun'], ['week', 'Bu hafta'], ['month', 'Bu oy'], ['year', 'Bu yil'], ['all', 'Jami']] as const;
const FACTOR: Record<string, number> = { today: 0.09, week: 0.3, month: 1, year: 3.2, all: 4.5 };
const SIZES = [10, 20, 50];
const HIDDEN = new Set(['u-15', 'u-21']); // students who chose not to appear (shown to the teacher only)

const show = (c: Cat, v: number) => c.unit === 'pct' ? pct(v) : c.unit === 'time' ? fmtDur(v) : c.unit === 'days' ? v + ' kun' : v + ' ta';
function value(c: Cat, s: Student, period: string) {
  if (c.id === 'overall' || c.id === 'html' || c.id === 'css' || c.id === 'streak') return s[c.id];
  const jitter = 0.75 + ((s.id.charCodeAt(3) * 37 + period.length * 11) % 50) / 100;
  const base = c.id === 'active' ? s.active : c.id === 'coding' ? s.coding : s.exercises;
  return c.id === 'exercises' ? Math.round(base * FACTOR[period] * jitter / 1.2) : Math.round(base * FACTOR[period] * jitter);
}
/** Competition ranking: equal values share a rank (1, 1, 3). Zero is not ranked. */
function ranked(c: Cat, period: string) {
  const list = STUDENTS.filter(s => !HIDDEN.has(s.id)).map(s => ({ s, v: value(c, s, period) })).filter(e => e.v > 0).sort((a, b) => b.v - a.v || a.s.name.localeCompare(b.s.name));
  let rank = 0;
  return list.map((e, i) => { if (i === 0 || e.v !== list[i - 1].v) rank = i + 1; return { ...e, rank }; });
}

function Podium({ rows, cat, onOpen }: { rows: ReturnType<typeof ranked>; cat: Cat; onOpen: (s: Student) => void }) {
  const order = [rows[1], rows[0], rows[2]];
  const tone = ['#c0c6d6', 'var(--c-highlight)', '#d19a66'];
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-3 items-end gap-3 px-2 pt-8">
      {order.map((e, k) => {
        if (!e) return <div key={k} />;
        const place = k === 1 ? 0 : k === 0 ? 1 : 2, me = e.s.name === ME.name;
        return (
          <motion.button key={e.s.id} onClick={() => onOpen(e.s)} className="group flex flex-col items-center text-center" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + place * 0.1, type: 'spring', stiffness: 220, damping: 22 }}>
            <div className="relative">
              {place === 0 && <Crown size={22} className="absolute -top-6 left-1/2 -translate-x-1/2 text-gold" fill="currentColor" />}
              <Avatar name={e.s.name} size={place === 0 ? 76 : 60} frame={e.s.frame} />
            </div>
            <p className="mt-3 max-w-full truncate px-1 text-[0.9rem] font-semibold group-hover:text-accent">{me ? 'Siz' : e.s.name}</p>
            <p className="font-mono text-[0.85rem] tabular" style={{ color: tone[place] }}>{show(cat, e.v)}</p>
            <div className="mt-3 flex w-full flex-col items-center justify-start rounded-t-xl border border-b-0 pt-3" style={{ height: [118, 86, 64][place], borderColor: `color-mix(in oklab, ${tone[place]} 45%, transparent)`, background: `linear-gradient(to bottom, color-mix(in oklab, ${tone[place]} 22%, transparent), transparent)` }}>
              <span className="kanji text-[1.9rem] leading-none" style={{ color: tone[place] }}>{['一', '二', '三'][place]}</span>
              <span className="mt-1 font-mono text-[0.66rem] text-muted">{e.rank}-o‘rin</span>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
}

export default function Leaderboard() {
  const [cat, setCat] = useState<Cat>(CATS[0]);
  const [period, setPeriod] = useState<string>('week');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1), [size, setSize] = useState(10);
  const [profile, setProfile] = useState<Student | null>(null);
  const fixed = 'lifetime' in cat || 'current' in cat;
  const rows = useMemo(() => ranked(cat, period), [cat, period]);
  const filtered = query ? rows.filter(r => r.s.name.toLowerCase().includes(query.toLowerCase())) : rows;
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const view = filtered.slice((page - 1) * size, page * size);
  const max = rows[0]?.v || 1;
  const mine = rows.find(r => r.s.name === ME.name);
  const mineVisible = view.some(r => r.s.name === ME.name);
  const reset = () => setPage(1);

  return (
    <div className="grid min-h-0 flex-1 gap-[var(--win-gap)] overflow-auto p-[var(--win-gap)] xl:grid-cols-[1fr_24rem] xl:overflow-hidden">
      <Window title="~/reyting" kanji="順" icon={<Trophy />} bodyClassName="flex min-h-0 flex-col" className="min-h-[36rem]">
        <div className="flex flex-wrap items-center gap-3 border-b hair p-4">
          <div>
            <h1 className="text-[1.3rem] font-semibold">Sinf reytingi</h1>
            <p className="text-[0.78rem] text-muted">{ME.group} sinfi · {fixed ? 'Bu reyting davrga bog‘liq emas' : PERIODS.find(p => p[0] === period)?.[1]}</p>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <div className={'seg ' + (fixed ? 'opacity-50' : '')} role="group" aria-label="Davr">
              {PERIODS.map(([id, l]) => <button key={id} aria-pressed={id === period} disabled={fixed} title={fixed ? 'Bu reyting davrga bog‘liq emas' : undefined} onClick={() => { setPeriod(id); reset(); }}>{l}</button>)}
            </div>
            <div className="relative"><Search size={14} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" /><input className="field !h-9 w-48 pl-8 text-sm" placeholder="Ism bo‘yicha qidirish" value={query} onChange={e => { setQuery(e.target.value); reset(); }} aria-label="O‘quvchini qidirish" /></div>
          </div>
          <div className="flex w-full gap-1 overflow-x-auto" role="tablist" aria-label="Toifa">
            {CATS.map(c => (
              <button key={c.id} role="tab" aria-selected={c.id === cat.id} onClick={() => { setCat(c); reset(); }} className={'relative shrink-0 rounded-md px-3 py-1.5 text-[0.82rem] transition-colors ' + (c.id === cat.id ? 'text-ink' : 'text-muted hover:text-ink')}>
                {c.id === cat.id && <motion.span layoutId="lb-cat" className="absolute inset-0 rounded-md bg-surface-alt ring-1 ring-line-strong" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                <span className="relative">{c.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          {!query && page === 1 && rows.length >= 3 && <Podium rows={rows} cat={cat} onOpen={setProfile} />}
          {rows.length === 0 ? <p className="p-10 text-center text-muted">Bu davrda hali natija yo‘q.</p> : (
            <ol className="space-y-1 p-3" aria-label="Reyting jadvali">
              <AnimatePresence initial={false}>
                {view.map((r, k) => {
                  const me = r.s.name === ME.name;
                  return (
                    <motion.li key={r.s.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ delay: Math.min(k, 10) * 0.015 }}>
                      <button onClick={() => setProfile(r.s)} className={'grid w-full grid-cols-[2.5rem_1fr_minmax(6rem,14rem)_6.5rem] items-center gap-3 rounded-lg px-3 py-2 text-left text-[0.86rem] transition-colors ' + (me ? 'bg-accent/12 ring-1 ring-accent/40' : 'hover:bg-ink/5')}>
                        <span className={'text-center font-mono tabular ' + (r.rank <= 3 ? 'font-semibold text-gold' : 'text-faint')}>{r.rank}</span>
                        <span className="flex min-w-0 items-center gap-2.5"><Avatar name={r.s.name} size={30} frame={r.s.frame} /><span className="truncate">{r.s.name}</span>{me && <span className="rounded bg-accent px-1.5 text-[0.68rem] font-semibold text-accent-ink">Siz</span>}</span>
                        <Bar value={r.v / max} className="h-1.5" color={me ? 'var(--c-accent)' : 'color-mix(in oklab, var(--c-accent) 55%, var(--c-line-strong))'} />
                        <span className="text-right font-mono tabular">{show(cat, r.v)}</span>
                      </button>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ol>
          )}
          <p className="px-6 pb-3 text-[0.72rem] text-faint">Natijasi 0 bo‘lgan o‘quvchilar reytingda ko‘rsatilmaydi. Teng natijalar bir xil o‘rinni oladi.</p>
        </div>
        {mine && !mineVisible && !query && (
          <button onClick={() => setPage(Math.ceil((rows.indexOf(mine) + 1) / size))} className="mx-3 mb-2 grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 rounded-lg bg-accent/15 px-3 py-2 text-left text-[0.86rem] ring-1 ring-accent/50">
            <span className="text-center font-mono font-semibold text-accent tabular">{mine.rank}</span><span className="flex items-center gap-2.5"><Avatar name={ME.name} size={26} frame="sakura" />Siz · <span className="text-muted">sahifaga o‘tish</span></span><span className="font-mono tabular">{show(cat, mine.v)}</span>
          </button>
        )}
        <div className="flex items-center gap-3 border-t hair px-4 py-2.5 text-[0.8rem]">
          <label className="flex items-center gap-2 text-muted">Sahifada<select className="field !h-8 !w-auto !py-0 text-sm" value={size} onChange={e => { setSize(+e.target.value); reset(); }}>{SIZES.map(n => <option key={n}>{n}</option>)}</select></label>
          <span className="ml-auto font-mono text-faint tabular">{filtered.length ? (page - 1) * size + 1 : 0}–{Math.min(page * size, filtered.length)} / {filtered.length}</span>
          <div className="flex gap-1">
            <button className="btn" data-size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Oldingi sahifa"><ChevronLeft size={14} /></button>
            {Array.from({ length: pages }, (_, n) => <button key={n} className="btn !w-8 !px-0" data-size="sm" data-variant={n + 1 === page ? 'primary' : undefined} aria-current={n + 1 === page ? 'page' : undefined} onClick={() => setPage(n + 1)}>{n + 1}</button>)}
            <button className="btn" data-size="sm" disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Keyingi sahifa"><ChevronRight size={14} /></button>
          </div>
        </div>
      </Window>
      <Profile student={profile ?? STUDENTS.find(s => s.name === ME.name)!} onClose={profile ? () => setProfile(null) : undefined} />
    </div>
  );
}

function Profile({ student, onClose }: { student: Student; onClose?: () => void }) {
  const me = student.name === ME.name;
  const frame = FRAMES.find(f => f.id === student.frame);
  return (
    <Window key={student.id} title={me ? '~/profilim' : '~/profil'} kanji="人" icon={<Trophy />} bodyClassName="overflow-auto p-0" className="min-h-[30rem]"
      actions={onClose && <button className="btn" data-variant="ghost" data-size="sm" onClick={onClose} aria-label="Profilni yopish"><X size={14} /></button>}>
      <div className="relative h-24 overflow-hidden bg-gradient-to-br from-accent/30 via-accent2/20 to-gold/20"><span aria-hidden="true" className="kanji absolute -right-2 -bottom-6 text-[6rem] text-ink/10">誉</span></div>
      <div className="-mt-10 flex flex-col items-center px-5 text-center">
        <Avatar name={student.name} size={80} frame={student.frame} online={student.online} />
        <h2 className="mt-3 text-[1.15rem] font-semibold">{student.name}</h2>
        <p className="text-[0.78rem] text-muted">{student.group} sinfi · {student.online ? 'hozir faol' : 'oxirgi faollik: ' + student.lastSeen}</p>
        <p className="mt-2 rounded-full border border-dashed border-line-strong px-3 py-0.5 font-mono text-[0.7rem] text-faint">unvon — kelajakda yutuqlar bilan ochiladi</p>
      </div>
      <dl className="mx-5 mt-5 grid grid-cols-2 gap-2">
        {[['Umumiy', pct(student.overall)], ['HTML', pct(student.html)], ['CSS', pct(student.css)], ['Izchillik', student.streak + ' kun'], ['Faollik (jami)', fmtDur(student.active)], ['Mashqlar', student.exercises + ' ta']].map(([k, v]) => (
          <div key={k} className="rounded-lg border hair bg-surface-alt/40 px-3 py-2"><dt className="text-[0.7rem] text-muted">{k}</dt><dd className="font-mono text-[0.95rem] font-semibold tabular">{v}</dd></div>
        ))}
      </dl>
      <div className="mx-5 mt-5 mb-5">
        <p className="mb-2 font-mono text-[0.68rem] tracking-wider text-faint uppercase">Nishonlar · ramka: {frame?.name ?? 'Oddiy'}</p>
        <div className="grid grid-cols-6 gap-1.5">
          {['一', '十', '色', '桜', '週', '心', '半', '骨', '虹', '月', '百', '極'].map((k, n) => {
            const has = n < student.badges;
            return <span key={k} title={has ? 'Ochilgan nishon' : 'Qulflangan'} className={'kanji grid aspect-square place-items-center rounded-lg border text-[1.05rem] ' + (has ? 'border-gold/40 bg-gold/10 text-gold' : 'hair text-faint/50')}>{has ? k : <Lock size={12} />}</span>;
          })}
        </div>
        {me && <p className="mt-4 flex items-start gap-2 rounded-lg bg-ink/5 p-3 text-[0.76rem] text-muted"><EyeOff size={14} className="mt-0.5 shrink-0" />Reytingda ko‘rinishni Sozlamalar → Maxfiylik bo‘limida o‘chirishingiz mumkin. Unda natijalaringizni faqat siz va o‘qituvchi ko‘radi.</p>}
      </div>
    </Window>
  );
}
