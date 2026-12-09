import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownUp, BarChart3, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardList, Download, FileText, GraduationCap, KeyRound, LoaderCircle, LogOut, Search, ShieldCheck, Trophy, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Bar, Dialog, Window, fmtDur, pct } from '../components/ui';
import { COURSES, topicSteps } from '../data/curriculum';
import { ME, STUDENTS, WEEKLY_TESTS, done, yearActivity, type Student } from '../data/mock';
import { useNav, useToasts } from '../state/stores';

type Key = 'name' | 'html' | 'css' | 'active' | 'streak' | 'weekly';
const COLS: Array<{ k: Key; label: string; cls?: string }> = [{ k: 'name', label: 'O‘quvchi' }, { k: 'html', label: 'HTML' }, { k: 'css', label: 'CSS' }, { k: 'active', label: 'Faollik (hafta)', cls: 'hidden md:table-cell' }, { k: 'streak', label: 'Izchillik', cls: 'hidden lg:table-cell' }, { k: 'weekly', label: '48-hafta testi', cls: 'hidden xl:table-cell' }];
const NAV = [{ id: 'students', label: 'O‘quvchilar', Icon: Users }, { id: 'activity', label: 'Faollik', Icon: BarChart3 }, { id: 'tests', label: 'Haftalik testlar', Icon: ClipboardList }, { id: 'reports', label: 'Hisobotlar', Icon: FileText }, { id: 'board', label: 'Reyting', Icon: Trophy }];

function Kpi({ label, value, sub, tone = 'text-ink' }: { label: string; value: string; sub: string; tone?: string }) {
  return <div className="win px-4 py-3"><p className="text-[0.72rem] text-muted">{label}</p><p className={'mt-0.5 font-mono text-[1.35rem] font-semibold tabular ' + tone}>{value}</p><p className="text-[0.7rem] text-faint">{sub}</p></div>;
}

export default function Teacher() {
  const go = useNav(s => s.go);
  const [q, setQ] = useState(''), [sort, setSort] = useState<{ k: Key; dir: 1 | -1 }>({ k: 'name', dir: 1 });
  const [page, setPage] = useState(1), size = 14;
  const [sel, setSel] = useState<Student>(STUDENTS[3]);
  const list = useMemo(() => {
    const f = STUDENTS.filter(s => s.name.toLowerCase().includes(q.toLowerCase()));
    const val = (s: Student) => sort.k === 'name' ? s.name : sort.k === 'weekly' ? s.weekly ?? -1 : s[sort.k];
    return f.sort((a, b) => { const x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y as string) : (x as number) - (y as number)) * sort.dir; });
  }, [q, sort]);
  const pages = Math.max(1, Math.ceil(list.length / size)), view = list.slice((page - 1) * size, page * size);
  const avg = (k: 'html' | 'css') => STUDENTS.reduce((a, s) => a + s[k], 0) / STUDENTS.length;
  const onlineToday = STUDENTS.filter(s => s.lastSeen === 'hozir' || s.lastSeen.includes('daq') || s.lastSeen.includes('soat')).length;
  const tested = STUDENTS.filter(s => s.weekly !== null).length;

  return (
    <div className="flex min-h-0 flex-1 gap-[var(--win-gap)] p-[var(--win-gap)]">
      <Window title="o‘qituvchi" icon={<GraduationCap />} bodyClassName="flex flex-col p-2" className="hidden w-56 shrink-0 md:flex">
        <div className="flex items-center gap-2.5 px-2 pt-1 pb-3"><span className="kanji grid size-9 place-items-center rounded-lg bg-gold/15 text-lg text-gold">学</span><div><p className="text-[0.9rem] font-semibold">Web Workbench</p><p className="text-[0.7rem] text-muted">O‘qituvchi paneli</p></div></div>
        <nav className="space-y-0.5" aria-label="O‘qituvchi bo‘limlari">
          {NAV.map((n, k) => <button key={n.id} onClick={() => n.id === 'board' && go('leaderboard')} aria-current={k === 0 ? 'page' : undefined} className={'flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-[0.85rem] ' + (k === 0 ? 'bg-accent/14 text-ink ring-1 ring-accent/30' : 'text-muted hover:bg-ink/5 hover:text-ink')}><n.Icon size={15} />{n.label}</button>)}
        </nav>
        <div className="mt-auto border-t hair pt-3">
          <div className="flex items-center gap-2.5 px-2"><Avatar name="Dilfuza Rahimova" size={30} /><div className="min-w-0"><p className="truncate text-[0.82rem] font-medium">Dilfuza Rahimova</p><p className="text-[0.68rem] text-faint">9-B · informatika</p></div></div>
          <button className="mt-2 flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-left text-[0.8rem] text-muted hover:bg-ink/5" onClick={() => go('desktop')}><Users size={14} />O‘quvchi ko‘rinishi (prototip)</button>
          <button className="flex w-full items-center gap-2 rounded-md px-3 py-1.5 text-[0.8rem] text-bad hover:bg-bad/10" onClick={() => go('login')}><LogOut size={14} />Chiqish</button>
        </div>
      </Window>

      <div className="flex min-w-0 flex-1 flex-col gap-[var(--win-gap)] overflow-auto">
        <div className="grid shrink-0 grid-cols-2 gap-[var(--win-gap)] xl:grid-cols-5">
          <Kpi label="Bugun faol" value={`${onlineToday}/${STUDENTS.length}`} sub="o‘quvchi platformaga kirgan" tone="text-ok" />
          <Kpi label="O‘rtacha HTML" value={pct(avg('html'))} sub="77 qadamdan" />
          <Kpi label="O‘rtacha CSS" value={pct(avg('css'))} sub="183 qadamdan · yangi mavzular qo‘shildi" />
          <Kpi label="Haftalik o‘rtacha faollik" value={fmtDur(STUDENTS.reduce((a, s) => a + s.active, 0) / STUDENTS.length / 4)} sub="har bir o‘quvchiga" />
          <Kpi label="48-hafta testi" value={`${tested}/${STUDENTS.length}`} sub="topshirgan" tone="text-warn" />
        </div>
        <div className="grid min-h-0 flex-1 gap-[var(--win-gap)] 2xl:grid-cols-[1fr_30rem]">
          <Window title="o‘quvchilar · 9-B" icon={<Users />} bodyClassName="flex min-h-0 flex-col" className="min-h-[28rem]"
            actions={<div className="relative"><Search size={13} className="absolute top-1/2 left-2.5 -translate-y-1/2 text-faint" /><input className="field !h-7 w-52 pl-8 text-[0.8rem]" placeholder="O‘quvchini qidirish" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} aria-label="O‘quvchini qidirish" /></div>}>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-[0.84rem]">
                <thead className="sticky top-0 z-10 bg-surface text-left text-[0.72rem] text-muted">
                  <tr>{COLS.map(c => <th key={c.k} className={'px-3 py-2 font-medium ' + (c.cls ?? '')}><button className="flex items-center gap-1 hover:text-ink" onClick={() => setSort(s => ({ k: c.k, dir: s.k === c.k ? (s.dir * -1) as 1 | -1 : c.k === 'name' ? 1 : -1 }))} aria-label={c.label + ' bo‘yicha saralash'}>{c.label}<ArrowDownUp size={11} className={sort.k === c.k ? 'text-accent' : 'opacity-40'} /></button></th>)}<th className="px-3 py-2 font-medium">Oxirgi faollik</th></tr>
                </thead>
                <tbody>
                  {view.map(s => (
                    <tr key={s.id} onClick={() => setSel(s)} aria-selected={sel.id === s.id} className={'cursor-pointer border-t hair transition-colors ' + (sel.id === s.id ? 'bg-accent/10' : 'hover:bg-ink/4')}>
                      <td className="px-3 py-2"><span className="flex items-center gap-2.5"><Avatar name={s.name} size={26} online={s.online} /><span className="truncate">{s.name}</span></span></td>
                      <td className="px-3 py-2"><span className="flex items-center gap-2"><span className="w-12 font-mono tabular">{pct(s.html)}</span><Bar value={s.html} className="hidden h-1 w-16 lg:block" color="var(--c-highlight)" /></span></td>
                      <td className="px-3 py-2"><span className="flex items-center gap-2"><span className="w-12 font-mono tabular">{pct(s.css)}</span><Bar value={s.css} className="hidden h-1 w-16 lg:block" /></span></td>
                      <td className="hidden px-3 py-2 font-mono tabular md:table-cell">{fmtDur(s.active / 4)}</td>
                      <td className="hidden px-3 py-2 font-mono tabular lg:table-cell">{s.streak} kun</td>
                      <td className="hidden px-3 py-2 xl:table-cell">{s.weekly === null ? <span className="rounded bg-warn/12 px-1.5 py-0.5 text-[0.72rem] text-warn">topshirmagan</span> : <span className="font-mono tabular">{s.weekly}%</span>}</td>
                      <td className="px-3 py-2 text-muted">{s.lastSeen}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-2 border-t hair px-3 py-2 text-[0.78rem]">
              <span className="font-mono text-faint tabular">{(page - 1) * size + 1}–{Math.min(page * size, list.length)} / {list.length}</span>
              <div className="ml-auto flex gap-1">
                <button className="btn" data-size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Oldingi sahifa"><ChevronLeft size={14} /></button>
                {Array.from({ length: pages }, (_, n) => <button key={n} className="btn !w-8 !px-0" data-size="sm" data-variant={n + 1 === page ? 'primary' : undefined} onClick={() => setPage(n + 1)}>{n + 1}</button>)}
                <button className="btn" data-size="sm" disabled={page === pages} onClick={() => setPage(p => p + 1)} aria-label="Keyingi sahifa"><ChevronRight size={14} /></button>
              </div>
            </div>
          </Window>
          <StudentPanel key={sel.id} s={sel} />
        </div>
      </div>
    </div>
  );
}

function StudentPanel({ s }: { s: Student }) {
  const push = useToasts(p => p.push);
  const [tab, setTab] = useState<'progress' | 'activity' | 'tests'>('progress');
  const [range, setRange] = useState<'day' | 'week' | 'year'>('week');
  const [dialog, setDialog] = useState<null | 'complete' | 'password'>(null);
  const [busy, setBusy] = useState<string | null>(null), [temp, setTemp] = useState('');
  const [topic, setTopic] = useState('text-shadow');
  const year = useMemo(() => yearActivity(s.id), [s.id]);
  const css = COURSES[1];
  // Localized busy state: only the pressed button waits; the rest of the dashboard stays usable.
  const act = (id: string, done: () => void) => { setBusy(id); setTimeout(() => { setBusy(null); done(); }, 800); };
  const report = () => act('report', () => {
    const html = `<!doctype html><meta charset="utf-8"><title>${s.name} — hisobot</title><body style="font:15px system-ui;max-width:640px;margin:40px auto"><h1>${s.name}</h1><p>${s.group} sinfi · Web Workbench</p><ul><li>HTML: ${pct(s.html)}</li><li>CSS: ${pct(s.css)}</li><li>Izchillik: ${s.streak} kun</li><li>Faollik (jami): ${fmtDur(s.active)}</li></ul><p><i>Prototip hisobot — namunaviy ma’lumotlar.</i></p></body>`;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' })); a.download = `hisobot-${s.id}.html`; a.click(); URL.revokeObjectURL(a.href);
    push({ kind: 'success', title: 'Ota-onaga hisobot tayyor', body: `${s.name} — fayl yuklab olindi.` });
  });
  const max = Math.max(...year);
  const weeks = Array.from({ length: 52 }, (_, w) => year.slice(w * 7, w * 7 + 7));
  const bars = range === 'day' ? Array.from({ length: 12 }, (_, h) => ({ l: String(8 + h), v: [0, 0, 18, 32, 41, 12, 0, 0, 22, 35, 8, 0][h] })) : range === 'week' ? ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'].map((l, k) => ({ l, v: year[357 + k] })) : [];
  const bmax = Math.max(1, ...bars.map(b => b.v));
  return (
    <Window title={'profil · ' + s.name} icon={<Users />} bodyClassName="flex min-h-0 flex-col" className="min-h-[28rem]">
      <div className="flex items-center gap-3 border-b hair p-4">
        <Avatar name={s.name} size={44} online={s.online} />
        <div className="min-w-0 flex-1"><p className="truncate font-semibold">{s.name}</p><p className="font-mono text-[0.72rem] text-muted">{s.group} · {s.online ? 'hozir faol' : s.lastSeen}</p></div>
        <div className="text-right font-mono text-[0.75rem]"><p>HTML <b className="tabular">{pct(s.html)}</b></p><p>CSS <b className="tabular">{pct(s.css)}</b></p></div>
      </div>
      <div className="flex flex-wrap gap-2 border-b hair px-4 py-2.5">
        <button className="btn" data-size="sm" onClick={() => setDialog('complete')}><Check size={13} />Bajarilgan deb belgilash</button>
        <button className="btn" data-size="sm" onClick={() => setDialog('password')}><KeyRound size={13} />Parolni tiklash</button>
        <button className="btn" data-size="sm" aria-busy={busy === 'report'} onClick={report}>{busy === 'report' ? <LoaderCircle size={13} className="spin" /> : <Download size={13} />}Ota-onaga hisobot</button>
      </div>
      <div className="flex gap-1 px-4 pt-3" role="tablist">
        {([['progress', 'Kurs bo‘yicha'], ['activity', 'Faollik'], ['tests', 'Testlar']] as const).map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={'rounded-md px-3 py-1.5 text-[0.8rem] ' + (tab === id ? 'bg-surface-alt text-ink ring-1 ring-line-strong' : 'text-muted hover:text-ink')}>{l}</button>)}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {tab === 'progress' && (
              <ul className="space-y-2">
                {css.topics.map((t, k) => { const st = topicSteps(t), n = st.length; const v = s.name === ME.name ? st.filter(x => done.has(x.key)).length / n : Math.max(0, Math.min(1, s.css * 1.6 - k * 0.11)); return (
                  <li key={t.id} className="grid grid-cols-[1fr_7rem_3rem] items-center gap-3 text-[0.8rem]"><span className="truncate text-muted">{t.title}</span><Bar value={v} className="h-1.5" color={v >= 1 ? 'var(--c-success)' : 'var(--c-accent)'} /><span className="text-right font-mono text-faint tabular">{Math.round(v * n)}/{n}</span></li>); })}
              </ul>
            )}
            {tab === 'activity' && (
              <div>
                <div className="seg mb-4">{([['day', 'Kunlik'], ['week', 'Haftalik'], ['year', 'Yillik']] as const).map(([k, l]) => <button key={k} aria-pressed={range === k} onClick={() => setRange(k)}>{l}</button>)}</div>
                {range === 'year' ? (
                  <div>
                    <div className="flex gap-[3px] overflow-x-auto pb-1" role="img" aria-label="Yillik faollik xaritasi">
                      {weeks.map((w, k) => <div key={k} className="flex flex-col gap-[3px]">{w.map((v, d) => <span key={d} title={`${v} daq`} className="size-[9px] rounded-[2px]" style={{ background: v ? `color-mix(in oklab, var(--c-success) ${20 + (v / max) * 80}%, var(--c-surface-alt))` : 'var(--c-surface-alt)' }} />)}</div>)}
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-1 text-[0.68rem] text-faint">Kam{[0, 0.25, 0.5, 0.75, 1].map(v => <span key={v} className="size-[9px] rounded-[2px]" style={{ background: v ? `color-mix(in oklab, var(--c-success) ${20 + v * 80}%, var(--c-surface-alt))` : 'var(--c-surface-alt)' }} />)}Ko‘p</div>
                    <p className="mt-3 text-[0.78rem] text-muted">So‘nggi 52 hafta: {year.filter(Boolean).length} faol kun, jami {fmtDur(year.reduce((a, b) => a + b, 0) * 60)}.</p>
                  </div>
                ) : (
                  <div className="flex h-40 items-end gap-1.5 border-b hair">
                    {bars.map((b, k) => <div key={k} className="flex flex-1 flex-col items-center gap-1" title={`${b.l}: ${b.v} daq`}><motion.span className="w-full max-w-6 rounded-t-[4px] bg-accent" initial={{ height: 0 }} animate={{ height: (b.v / bmax) * 128 }} transition={{ delay: k * 0.03 }} /><span className="font-mono text-[0.62rem] text-faint">{b.l}</span></div>)}
                  </div>
                )}
                {range !== 'year' && <p className="mt-2 flex items-center gap-1.5 text-[0.72rem] text-faint"><CalendarDays size={12} />{range === 'day' ? 'Bugun, soatlar bo‘yicha (daqiqa)' : 'Shu hafta, kunlar bo‘yicha (daqiqa)'}</p>}
              </div>
            )}
            {tab === 'tests' && (
              <ul className="space-y-2">
                {WEEKLY_TESTS.map((t, k) => { const score = k === 0 ? s.weekly : Math.max(30, (s.weekly ?? 60) - k * 7); return (
                  <li key={t.id} className="flex items-center gap-3 rounded-lg border hair px-3 py-2 text-[0.82rem]"><span className="min-w-0 flex-1 truncate">{t.title}</span>{score === null ? <span className="rounded bg-warn/12 px-1.5 text-[0.72rem] text-warn">topshirmagan</span> : <><Bar value={score / 100} className="h-1.5 w-20" color={score >= 80 ? 'var(--c-success)' : 'var(--c-warning)'} /><span className="w-10 text-right font-mono tabular">{score}%</span></>}</li>); })}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <Dialog open={dialog === 'complete'} onClose={() => setDialog(null)} title="Mavzuni bajarilgan deb belgilash" kanji="印"
        footer={<><button className="btn" onClick={() => setDialog(null)}>Bekor qilish</button><button className="btn" data-variant="primary" aria-busy={busy === 'complete'} onClick={() => act('complete', () => { setDialog(null); push({ kind: 'success', title: 'Belgilandi', body: `${s.name}: “${css.topics.find(t => t.id === topic)?.title}” bajarilgan.` }); })}>{busy === 'complete' ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}Belgilash</button></>}>
        <label className="text-[0.82rem] text-muted" htmlFor="topic">Mavzu</label>
        <select id="topic" className="field mt-1.5" value={topic} onChange={e => setTopic(e.target.value)}>{COURSES.flatMap(c => c.topics.map(t => <option key={t.id} value={t.id}>{c.title} · {t.title}</option>))}</select>
        <p className="mt-3 flex gap-2 text-[0.8rem] text-muted"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-ok" />O‘quvchining yozgan kodi va test javoblari o‘zgarmaydi. Belgi o‘quvchining yozuvlaridan alohida saqlanadi.</p>
      </Dialog>
      <Dialog open={dialog === 'password'} onClose={() => { setDialog(null); setTemp(''); }} title="Parolni tiklash" kanji="鍵"
        footer={temp ? <button className="btn" data-variant="primary" onClick={() => { setDialog(null); setTemp(''); }}>Tayyor</button> : <><button className="btn" onClick={() => setDialog(null)}>Bekor qilish</button><button className="btn" data-variant="primary" aria-busy={busy === 'password'} onClick={() => act('password', () => setTemp('bambuk-' + (1000 + (s.id.charCodeAt(3) * 137) % 9000)))}>{busy === 'password' ? <LoaderCircle size={14} className="spin" /> : <KeyRound size={14} />}Yangi parol yaratish</button></>}>
        {temp ? <div><p className="text-sm text-muted">Vaqtinchalik parol (prototip — haqiqiy emas). Uni o‘quvchiga shaxsan bering:</p><p className="mt-3 rounded-lg border hair bg-surface-alt px-4 py-3 text-center font-mono text-lg tracking-wider">{temp}</p></div>
          : <p className="text-sm text-muted"><b className="text-ink">{s.name}</b> uchun yangi vaqtinchalik parol yaratiladi. Eski parol darhol ishlamay qoladi. O‘quvchining ishlari va natijalari o‘zgarmaydi.</p>}
      </Dialog>
    </Window>
  );
}
