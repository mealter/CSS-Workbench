import { motion } from 'motion/react';
import { ArrowRight, Clock, Lock, Sparkles, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Avatar, Bar, Ring, Window, fmtDur, pct } from '../components/ui';
import { COURSES } from '../data/curriculum';
import { ME, PRACTICE_DONE, STUDENTS, WEEK, WEEKLY_TESTS, courseProgress } from '../data/mock';
import { ACHIEVEMENTS, isUnlocked } from '../data/progression';
import { useNav } from '../state/stores';
import { useResolvedTheme } from '../theme/useTheme';

// Detailed numbers live here, so the homepage can stay quiet.
function Fetch({ index }: { index: number }) {
  const { theme } = useResolvedTheme();
  const css = courseProgress(COURSES[1]);
  const rows: Array<[string, string]> = [['sinf', ME.group], ['kurs', 'CSS ' + Math.round(css.pct * 100) + '%'], ['izchil', `${ME.streak} kun (rekord ${ME.best})`], ['faol', fmtDur(ME.todayActive) + ' bugun'], ['kod', fmtDur(ME.todayCoding) + ' bugun'], ['hafta', fmtDur(WEEK.reduce((a, d) => a + d.coding, 0)) + ' kod'], ['mashq', PRACTICE_DONE + ' ta bajarilgan'], ['mavzu', theme.name]];
  return (
    <Window index={index} title="~/workbench-fetch" icon={<Clock />} bodyClassName="p-4 font-mono text-meta">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="kanji grid size-14 place-items-center rounded-lg bg-gradient-to-br from-accent/25 to-accent2/25 text-h2 text-accent">{theme.kanji}</span>
          <div><p><span className="text-accent">{ME.login}</span><span className="text-faint">@</span><span className="text-gold">workbench</span></p><p className="text-faint">{'─'.repeat(18)}</p></div>
        </div>
        <dl className="mt-3 grid grid-cols-[4.2rem_1fr] gap-y-1.5">
          {rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-accent2">{k}</dt><dd className="truncate text-ink tabular">{v}</dd></div>)}
        </dl>
        <p className="mt-3 text-faint">Kod yozish, so‘nggi 14 kun</p>
        <div className="mt-1.5 flex h-9 items-end gap-[3px]" role="img" aria-label="So‘nggi 14 kunlik kod yozish vaqti">
          {[22, 31, 8, 40, 26, 55, 0, 31, 40, 9, 55, 30, 62, 48].map((v, i) => <motion.span key={i} className="flex-1 rounded-t-[3px] bg-ok/80" initial={{ height: 0 }} animate={{ height: Math.max(2, (v / 62) * 36) }} transition={{ delay: 0.3 + i * 0.03, duration: 0.5 }} />)}
        </div>
        <div className="mt-auto flex gap-1 pt-3" aria-hidden="true">{['bg-bad', 'bg-ok', 'bg-warn', 'bg-accent', 'bg-accent2', 'bg-info', 'bg-gold', 'bg-ink'].map(c => <span key={c} className={'h-3 flex-1 rounded-sm ' + c} />)}</div>
      </div>
    </Window>
  );
}

function WeekChart({ index }: { index: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...WEEK.map(d => d.active));
  const ticks = [0, 30, 60, 90];
  const top = Math.max(max / 60, 90);
  const total = WEEK.reduce((a, d) => a + d.active, 0);
  return (
    <Window index={index} title="~/haftalik-faollik" kanji="週" icon={<Sparkles />} bodyClassName="p-4">
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p><span className="text-h2 font-semibold tabular">{fmtDur(total)}</span> <span className="text-ui text-muted">shu hafta</span></p>
          <div className="flex gap-3 text-meta text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" />Faol o‘qish</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gold" />Kod yozish</span>
          </div>
        </div>
        <div className="relative mt-3 min-h-[180px] flex-1">
          <div className="absolute inset-0 bottom-6 left-8">
            {ticks.map(t => <div key={t} className="absolute right-0 left-0 border-t border-line" style={{ bottom: `${(t / top) * 100}%` }}><span className="absolute -top-2 -left-8 w-6 text-right font-mono text-meta text-faint">{t}</span></div>)}
            <div className="absolute inset-0 flex items-end justify-around gap-2">
              {WEEK.map((d, i) => (
                <div key={d.d} className="relative flex h-full flex-1 items-end justify-center gap-[2px]" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.d}: faol ${fmtDur(d.active)}, kod ${fmtDur(d.coding)}`}>
                  {hover === i && <div className="absolute inset-x-[-4px] inset-y-0 rounded-md bg-ink/5" />}
                  <motion.span className="relative w-[34%] max-w-4 rounded-t-[4px] bg-accent" initial={{ height: 0 }} animate={{ height: `${(d.active / 60 / top) * 100}%` }} transition={{ delay: 0.25 + i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                  <motion.span className="relative w-[34%] max-w-4 rounded-t-[4px] bg-gold" initial={{ height: 0 }} animate={{ height: `${(d.coding / 60 / top) * 100}%` }} transition={{ delay: 0.3 + i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                  {hover === i && (
                    <div className="win absolute bottom-full z-10 mb-2 w-max px-3 py-2 text-meta" style={{ boxShadow: 'var(--shadow-pop)' }}>
                      <p className="font-semibold">{['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'][i]}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-muted"><span className="size-2 rounded-sm bg-accent" />Faol: <b className="text-ink">{fmtDur(d.active)}</b></p>
                      <p className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-sm bg-gold" />Kod: <b className="text-ink">{fmtDur(d.coding)}</b></p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="absolute right-0 bottom-0 left-8 flex justify-around">{WEEK.map((d, i) => <span key={d.d} className={'flex-1 text-center font-mono text-meta ' + (i === 6 ? 'text-accent' : 'text-faint')}>{d.d}</span>)}</div>
        </div>
        <p className="mt-2 font-mono text-meta text-faint">daqiqa · faqat sahifa faol va siz ishlayotgan vaqt hisoblanadi</p>
      </div>
    </Window>
  );
}

function Rank({ index }: { index: number }) {
  const go = useNav(s => s.go);
  const list = [...STUDENTS].sort((a, b) => b.overall - a.overall);
  const at = list.findIndex(s => s.name === ME.name);
  const near = list.slice(Math.max(0, at - 1), at + 2);
  return (
    <Window index={index} title="~/reyting" kanji="順" icon={<Trophy />} bodyClassName="p-4" className="self-start">
      <div className="flex items-center gap-5">
        <div className="text-center">
          <p className="font-display text-[2.6rem] leading-none font-semibold text-gold">{at + 1}</p>
          <p className="mt-1 font-mono text-meta text-faint">/{list.length} · umumiy</p>
        </div>
        <ol className="min-w-0 flex-1 space-y-1">
          {near.map(s => {
            const me = s.name === ME.name, r = list.indexOf(s) + 1;
            return (
              <li key={s.id} className={'flex items-center gap-2.5 rounded-md px-2 py-1 text-small ' + (me ? 'bg-accent/12 ring-1 ring-accent/40' : '')}>
                <span className="w-4 text-right font-mono text-faint tabular">{r}</span><Avatar name={s.name} size={22} frame={s.frame} />
                <span className="min-w-0 flex-1 truncate">{me ? 'Siz' : s.name}</span><span className="font-mono text-muted tabular">{pct(s.overall)}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <button className="btn mt-3 w-full" data-size="sm" onClick={() => go('leaderboard')}>Sinf reytingi <ArrowRight size={14} /></button>
    </Window>
  );
}

function Tests({ index }: { index: number }) {
  const go = useNav(s => s.go);
  const open = WEEKLY_TESTS[0];
  return (
    <Window index={index} title="~/haftalik-test" kanji="試" icon={<Clock />} bodyClassName="p-4">
      <div className="flex items-center gap-4 rounded-lg border border-warn/35 bg-warn/8 p-3">
        <Ring value={open.answered / open.questions} size={52} stroke={5} color="var(--c-warning)" label={`${open.answered} ta savolga javob berilgan, jami ${open.questions}`}><span className="font-mono text-meta tabular">{open.answered}/{open.questions}</span></Ring>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{open.title}</p>
          <p className="text-meta text-warn">Tugallanmagan · muddat: {open.due}</p>
        </div>
        <button className="btn" data-variant="primary" data-size="sm" onClick={() => go('quiz', 'weekly')}>Davom</button>
      </div>
      <ul className="mt-3 space-y-1.5 text-small">
        {WEEKLY_TESTS.slice(1).map(t => <li key={t.id} className="flex items-center justify-between gap-3"><span className="truncate text-muted">{t.title}</span><span className="font-mono tabular">{t.score}/{t.questions}</span></li>)}
      </ul>
    </Window>
  );
}

function Achievements({ index }: { index: number }) {
  const go = useNav(s => s.go);
  const got = ACHIEVEMENTS.filter(isUnlocked).slice(-4).reverse();
  const next = ACHIEVEMENTS.filter(a => !isUnlocked(a)).sort((a, b) => b.current / b.goal - a.current / a.goal)[0];
  return (
    <Window index={index} title="~/yutuqlar" kanji="誉" icon={<Trophy />} bodyClassName="p-4" actions={<button className="btn" data-variant="ghost" data-size="sm" onClick={() => go('studio', 'achievements')}>Hammasi</button>}>
      <ul className="grid grid-cols-2 gap-2">
        {got.map((a, i) => (
          <motion.li key={a.id} className="flex items-center gap-2.5 rounded-lg border hair bg-surface-alt/50 p-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.06 }}>
            <span aria-hidden="true" className="kanji grid size-9 shrink-0 place-items-center rounded-md bg-gold/15 text-lg text-gold">{a.kanji}</span>
            <span className="min-w-0"><span className="block truncate text-small font-medium">{a.title}</span><span className="block truncate text-meta text-muted">{a.reward.label}</span></span>
          </motion.li>
        ))}
      </ul>
      {next && (
        <div className="mt-3 rounded-lg border border-dashed border-line-strong p-3">
          <div className="flex items-center justify-between gap-2 text-small"><span className="flex items-center gap-1.5 text-muted"><Lock size={13} />Keyingi: <b className="font-medium text-ink">{next.title}</b></span><span className="font-mono text-muted tabular">{next.current}/{next.goal} {next.unit}</span></div>
          <Bar value={next.current / next.goal} className="mt-2 h-1.5" color="var(--c-highlight)" label={next.title} />
          <p className="mt-1.5 text-meta text-faint">Mukofot: {next.reward.label}</p>
        </div>
      )}
    </Window>
  );
}

export default function Stats() {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="mx-auto max-w-[1500px] px-[calc(var(--win-gap)*2)] pt-8 pb-12">
        <p className="font-mono text-small tracking-[0.25em] text-gold uppercase">{ME.group} · statistika</p>
        <h1 className="mt-1 text-h2 font-semibold">Sizning o‘qishingiz</h1>
        <p className="mt-2 max-w-2xl text-body text-muted">Faqat sahifa ochiq va siz faol ishlayotgan vaqt hisoblanadi.</p>
        <div className="mt-8 grid gap-[var(--win-gap)] lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <Fetch index={0} />
          <WeekChart index={1} />
          <Rank index={2} />
          <Achievements index={3} />
          <Tests index={4} />
        </div>
      </div>
    </div>
  );
}
