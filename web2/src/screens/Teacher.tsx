import { AnimatePresence, motion } from 'motion/react';
import { ArrowDownUp, BarChart3, CalendarDays, Check, ChevronLeft, ChevronRight, ClipboardList, Download, FileText, GraduationCap, KeyRound, LoaderCircle, LogOut, Search, ShieldCheck, Trophy, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Avatar, Bar, Dialog, Window, fmtDur, pct } from '../components/ui';
import { COURSES, topicSteps } from '../data/curriculum';
import { ME, STUDENTS, WEEKLY_TESTS, done, yearActivity, type Student } from '../data/mock';
import { useNav, useToasts } from '../state/stores';

type Key = 'name' | 'html' | 'css' | 'active' | 'streak' | 'weekly';
const COLS: Array<{ k: Key; label: string; cls?: string }> = [{ k: 'name', label: 'O‘quvchi' }, { k: 'html', label: 'HTML' }, { k: 'css', label: 'CSS' }, { k: 'active', label: 'Faollik (hafta)', cls: 'hidden lg:table-cell' }, { k: 'streak', label: 'Izchillik', cls: 'hidden 2xl:table-cell' }, { k: 'weekly', label: '48-hafta testi', cls: 'hidden xl:table-cell' }];
const NAV = [{ id: 'students', label: 'O‘quvchilar', Icon: Users }, { id: 'activity', label: 'Faollik', Icon: BarChart3 }, { id: 'tests', label: 'Haftalik testlar', Icon: ClipboardList }, { id: 'reports', label: 'Hisobotlar', Icon: FileText }, { id: 'board', label: 'Reyting', Icon: Trophy }];

function Kpi({ label, value, sub, tone = 'text-ink' }: { label: string; value: string; sub: string; tone?: string }) {
  return <div className="win px-5 py-4"><p className="text-ui font-medium text-muted">{label}</p><p className={'mt-1 text-[1.75rem] leading-tight font-semibold tabular ' + tone}>{value}</p><p className="mt-0.5 text-small text-muted">{sub}</p></div>;
}

export default function Teacher() {
  const go = useNav(s => s.go);
  const push = useToasts(p => p.push);
  const soon = (t: string) => push({ kind: 'info', title: t, body: 'Prototipda bu bo‘lim hali chizilmagan.' });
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
      <Window title={<span className="hidden 2xl:inline">o‘qituvchi</span>} icon={<GraduationCap />} bodyClassName="flex flex-col p-2" className="hidden shrink-0 md:flex md:w-[4.75rem] 2xl:w-64">
        <div className="flex items-center gap-3 px-2 pt-2 pb-4"><span className="kanji grid size-10 shrink-0 place-items-center rounded-lg bg-gold/15 text-xl text-gold">学</span><div className="hidden 2xl:block"><p className="text-body font-semibold">Web Workbench</p><p className="text-small text-muted">O‘qituvchi paneli</p></div></div>
        <nav className="space-y-1" aria-label="O‘qituvchi bo‘limlari">
          {NAV.map((n, k) => <button key={n.id} onClick={() => n.id === 'board' && go('leaderboard')} aria-current={k === 0 ? 'page' : undefined} title={n.label} className={'flex h-11 w-full items-center justify-center gap-3 rounded-lg px-3 text-left text-ui font-medium 2xl:justify-start ' + (k === 0 ? 'bg-accent/16 text-ink ring-1 ring-accent/35' : 'text-muted hover:bg-ink/6 hover:text-ink')}><n.Icon size={19} className="shrink-0" /><span className="hidden 2xl:inline">{n.label}</span></button>)}
        </nav>
        <div className="mt-auto border-t hair pt-3">
          <div className="flex items-center justify-center gap-3 px-2 2xl:justify-start"><Avatar name="Dilfuza Rahimova" size={36} /><div className="hidden min-w-0 2xl:block"><p className="truncate text-ui font-medium">Dilfuza Rahimova</p><p className="text-small text-muted">9-B · informatika</p></div></div>
          <button title="O‘quvchi ko‘rinishi (prototip)" className="mt-3 flex h-10 w-full items-center justify-center gap-2.5 rounded-lg px-3 text-left text-ui text-muted hover:bg-ink/5 2xl:justify-start" onClick={() => go('desktop')}><Users size={17} className="shrink-0" /><span className="hidden 2xl:inline">O‘quvchi ko‘rinishi</span></button>
          <button title="Chiqish" className="flex h-10 w-full items-center justify-center gap-2.5 rounded-lg px-3 text-ui text-bad hover:bg-bad/10 2xl:justify-start" onClick={() => go('login')}><LogOut size={17} className="shrink-0" /><span className="hidden 2xl:inline">Chiqish</span></button>
        </div>
      </Window>

      <div className="flex min-w-0 flex-1 flex-col gap-[var(--win-gap)] overflow-auto">
        <header className="flex flex-wrap items-end justify-between gap-4 px-1 pt-1">
          <div><p className="text-ui text-muted">9-B sinfi · informatika · {STUDENTS.length} o‘quvchi</p><h1 className="mt-0.5 text-h2 font-semibold">O‘quvchilar</h1></div>
          <div className="flex gap-2"><button className="btn" onClick={() => soon('48-hafta natijalari')}><ClipboardList size={17} />48-hafta natijalari</button><button className="btn" data-variant="primary" onClick={() => soon('Sinf hisoboti')}><Download size={17} />Sinf hisoboti</button></div>
        </header>
        <div className="grid shrink-0 grid-cols-2 gap-[var(--win-gap)] xl:grid-cols-5">
          <Kpi label="Bugun faol" value={`${onlineToday}/${STUDENTS.length}`} sub="o‘quvchi platformaga kirgan" tone="text-ok" />
          <Kpi label="O‘rtacha HTML" value={pct(avg('html'))} sub="77 qadamdan" />
          <Kpi label="O‘rtacha CSS" value={pct(avg('css'))} sub="183 qadamdan · yangi mavzular qo‘shildi" />
          <Kpi label="Haftalik o‘rtacha faollik" value={fmtDur(STUDENTS.reduce((a, s) => a + s.active, 0) / STUDENTS.length / 4)} sub="har bir o‘quvchiga" />
          <Kpi label="48-hafta testi" value={`${tested}/${STUDENTS.length}`} sub="topshirgan" tone="text-warn" />
        </div>
        <div className="grid min-h-0 flex-1 gap-[var(--win-gap)] xl:grid-cols-[minmax(0,1fr)_25rem] 2xl:grid-cols-[minmax(0,1fr)_32rem]">
          <Window title="o‘quvchilar · 9-B" icon={<Users />} bodyClassName="flex min-h-0 flex-col" className="min-h-[28rem]"
            actions={<div className="relative"><Search size={17} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" /><input className="field !h-9 w-60 !pl-10 text-ui" placeholder="O‘quvchini qidirish" value={q} onChange={e => { setQ(e.target.value); setPage(1); }} aria-label="O‘quvchini qidirish" /></div>}>
            <div className="min-h-0 flex-1 overflow-auto">
              <table className="w-full text-body whitespace-nowrap">
                <thead className="sticky top-0 z-10 bg-surface text-left text-small text-muted">
                  <tr>{COLS.map(c => <th key={c.k} className={'px-4 py-3 font-semibold ' + (c.cls ?? '')}><button className="flex items-center gap-1 hover:text-ink" onClick={() => setSort(s => ({ k: c.k, dir: s.k === c.k ? (s.dir * -1) as 1 | -1 : c.k === 'name' ? 1 : -1 }))} aria-label={c.label + ' bo‘yicha saralash'}>{c.label}<ArrowDownUp size={14} className={sort.k === c.k ? 'text-accent' : 'opacity-40'} /></button></th>)}<th className="px-3 py-2 font-medium">Oxirgi faollik</th></tr>
                </thead>
                <tbody>
                  {view.map(s => (
                    <tr key={s.id} onClick={() => setSel(s)} aria-selected={sel.id === s.id} className={'cursor-pointer border-t hair transition-colors ' + (sel.id === s.id ? 'bg-accent/10' : 'hover:bg-ink/4')}>
                      <td className="px-4 py-3"><span className="flex items-center gap-3"><Avatar name={s.name} size={34} online={s.online} /><span className="truncate font-medium">{s.name}</span></span></td>
                      <td className="px-4 py-3"><span className="flex items-center gap-2"><span className="w-14 tabular">{pct(s.html)}</span><Bar value={s.html} className="hidden h-1.5 w-16 2xl:block" color="var(--c-highlight)" /></span></td>
                      <td className="px-4 py-3"><span className="flex items-center gap-2"><span className="w-14 tabular">{pct(s.css)}</span><Bar value={s.css} className="hidden h-1.5 w-16 2xl:block" /></span></td>
                      <td className="hidden px-4 py-3 tabular lg:table-cell">{fmtDur(s.active / 4)}</td>
                      <td className="hidden px-4 py-3 tabular 2xl:table-cell">{s.streak} kun</td>
                      <td className="hidden px-4 py-3 xl:table-cell">{s.weekly === null ? <span className="rounded-md bg-warn/14 px-2 py-0.5 text-small font-medium text-warn">topshirmagan</span> : <span className="tabular">{s.weekly}%</span>}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-muted">{s.lastSeen}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center gap-2 border-t hair px-4 py-2.5 text-small">
              <span className="text-muted tabular">{(page - 1) * size + 1}–{Math.min(page * size, list.length)} / {list.length}</span>
              <div className="ml-auto flex gap-1">
                <button className="btn" data-size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)} aria-label="Oldingi sahifa"><ChevronLeft size={14} /></button>
                {Array.from({ length: pages }, (_, n) => <button key={n} className="btn !w-9 !px-0" data-size="sm" data-variant={n + 1 === page ? 'primary' : undefined} onClick={() => setPage(n + 1)}>{n + 1}</button>)}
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
      <div className="flex items-center gap-4 border-b hair p-5">
        <Avatar name={s.name} size={56} online={s.online} />
        <div className="min-w-0 flex-1"><h2 className="truncate text-h3 font-semibold">{s.name}</h2><p className="text-ui text-muted">{s.group} · {s.online ? 'hozir faol' : 'oxirgi faollik: ' + s.lastSeen}</p></div>
      </div>
      <div className="grid grid-cols-3 divide-x divide-line border-b hair text-center">
        {([['HTML', pct(s.html)], ['CSS', pct(s.css)], ['Izchillik', s.streak + ' kun']] as const).map(([l, v]) => <div key={l} className="py-3"><p className="text-lead font-semibold tabular">{v}</p><p className="text-small text-muted">{l}</p></div>)}
      </div>
      <div className="grid grid-cols-2 gap-2 border-b hair p-4 [&>button]:!h-auto [&>button]:min-h-11 [&>button]:py-2 [&>button]:whitespace-normal [&>button:last-child]:col-span-2">
        <button className="btn" onClick={() => setDialog('complete')}><Check size={17} />Bajarilgan deb belgilash</button>
        <button className="btn" onClick={() => setDialog('password')}><KeyRound size={17} />Parolni tiklash</button>
        <button className="btn" aria-busy={busy === 'report'} onClick={report}>{busy === 'report' ? <LoaderCircle size={17} className="spin" /> : <Download size={17} />}Ota-onaga hisobot</button>
      </div>
      <div className="flex gap-1 border-b hair px-4" role="tablist">
        {([['progress', 'Kurs bo‘yicha'], ['activity', 'Faollik'], ['tests', 'Testlar']] as const).map(([id, l]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={'-mb-px border-b-2 px-3 py-3 text-ui font-medium ' + (tab === id ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink')}>{l}</button>)}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-5">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
            {tab === 'progress' && (
              <ul className="space-y-3">
                {css.topics.map((t, k) => { const st = topicSteps(t), n = st.length; const v = s.name === ME.name ? st.filter(x => done.has(x.key)).length / n : Math.max(0, Math.min(1, s.css * 1.6 - k * 0.11)); return (
                  <li key={t.id} className="grid grid-cols-[1fr_6.5rem_3.5rem] items-center gap-3 text-body"><span className="truncate">{t.title}</span><Bar value={v} className="h-1.5" color={v >= 1 ? 'var(--c-success)' : 'var(--c-accent)'} /><span className="text-right text-small text-muted tabular">{Math.round(v * n)}/{n}</span></li>); })}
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
                    <div className="mt-2 flex items-center justify-end gap-1 text-meta text-faint">Kam{[0, 0.25, 0.5, 0.75, 1].map(v => <span key={v} className="size-[9px] rounded-[2px]" style={{ background: v ? `color-mix(in oklab, var(--c-success) ${20 + v * 80}%, var(--c-surface-alt))` : 'var(--c-surface-alt)' }} />)}Ko‘p</div>
                    <p className="mt-3 text-meta text-muted">So‘nggi 52 hafta: {year.filter(Boolean).length} faol kun, jami {fmtDur(year.reduce((a, b) => a + b, 0) * 60)}.</p>
                  </div>
                ) : (
                  <div className="flex h-40 items-end gap-1.5 border-b hair">
                    {bars.map((b, k) => <div key={k} className="flex flex-1 flex-col items-center gap-1" title={`${b.l}: ${b.v} daq`}><motion.span className="w-full max-w-6 rounded-t-[4px] bg-accent" initial={{ height: 0 }} animate={{ height: (b.v / bmax) * 128 }} transition={{ delay: k * 0.03 }} /><span className="font-mono text-meta text-muted">{b.l}</span></div>)}
                  </div>
                )}
                {range !== 'year' && <p className="mt-2 flex items-center gap-1.5 text-meta text-faint"><CalendarDays size={12} />{range === 'day' ? 'Bugun, soatlar bo‘yicha (daqiqa)' : 'Shu hafta, kunlar bo‘yicha (daqiqa)'}</p>}
              </div>
            )}
            {tab === 'tests' && (
              <ul className="space-y-3">
                {WEEKLY_TESTS.map((t, k) => { const score = k === 0 ? s.weekly : Math.max(30, (s.weekly ?? 60) - k * 7); return (
                  <li key={t.id} className="flex items-center gap-3 rounded-lg border hair px-4 py-3 text-body"><span className="min-w-0 flex-1 truncate">{t.title}</span>{score === null ? <span className="rounded bg-warn/12 px-1.5 text-meta text-warn">topshirmagan</span> : <><Bar value={score / 100} className="h-1.5 w-20" color={score >= 80 ? 'var(--c-success)' : 'var(--c-warning)'} /><span className="w-10 text-right font-mono tabular">{score}%</span></>}</li>); })}
              </ul>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <Dialog open={dialog === 'complete'} onClose={() => setDialog(null)} title="Mavzuni bajarilgan deb belgilash" kanji="印"
        footer={<><button className="btn" onClick={() => setDialog(null)}>Bekor qilish</button><button className="btn" data-variant="primary" aria-busy={busy === 'complete'} onClick={() => act('complete', () => { setDialog(null); push({ kind: 'success', title: 'Belgilandi', body: `${s.name}: “${css.topics.find(t => t.id === topic)?.title}” bajarilgan.` }); })}>{busy === 'complete' ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}Belgilash</button></>}>
        <label className="text-small text-muted" htmlFor="topic">Mavzu</label>
        <select id="topic" className="field mt-1.5" value={topic} onChange={e => setTopic(e.target.value)}>{COURSES.flatMap(c => c.topics.map(t => <option key={t.id} value={t.id}>{c.title} · {t.title}</option>))}</select>
        <p className="mt-3 flex gap-2 text-small text-muted"><ShieldCheck size={15} className="mt-0.5 shrink-0 text-ok" />O‘quvchining yozgan kodi va test javoblari o‘zgarmaydi. Belgi o‘quvchining yozuvlaridan alohida saqlanadi.</p>
      </Dialog>
      <Dialog open={dialog === 'password'} onClose={() => { setDialog(null); setTemp(''); }} title="Parolni tiklash" kanji="鍵"
        footer={temp ? <button className="btn" data-variant="primary" onClick={() => { setDialog(null); setTemp(''); }}>Tayyor</button> : <><button className="btn" onClick={() => setDialog(null)}>Bekor qilish</button><button className="btn" data-variant="primary" aria-busy={busy === 'password'} onClick={() => act('password', () => setTemp('bambuk-' + (1000 + (s.id.charCodeAt(3) * 137) % 9000)))}>{busy === 'password' ? <LoaderCircle size={14} className="spin" /> : <KeyRound size={14} />}Yangi parol yaratish</button></>}>
        {temp ? <div><p className="text-ui text-muted">Vaqtinchalik parol (prototip — haqiqiy emas). Uni o‘quvchiga shaxsan bering:</p><p className="mt-3 rounded-lg border hair bg-surface-alt px-4 py-3 text-center font-mono text-lg tracking-wider">{temp}</p></div>
          : <p className="text-ui text-muted"><b className="text-ink">{s.name}</b> uchun yangi vaqtinchalik parol yaratiladi. Eski parol darhol ishlamay qoladi. O‘quvchining ishlari va natijalari o‘zgarmaydi.</p>}
      </Dialog>
    </Window>
  );
}
