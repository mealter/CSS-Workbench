import { motion } from 'motion/react';
import { ArrowRight, BookOpen, ChevronRight, Clock, Lock, Palette, Play, Sparkles, Trophy } from 'lucide-react';
import { useState } from 'react';
import { Scene } from '../components/Scene';
import { useClock } from '../components/Shell';
import { Avatar, Bar, Ring, Window, fmtDur, pct } from '../components/ui';
import { COURSES, SAMPLES, findStep } from '../data/curriculum';
import { ME, PRACTICE_DONE, RESUME_KEY, STUDENTS, WEEK, WEEKLY_TESTS, courseProgress, done } from '../data/mock';
import { ACHIEVEMENTS, isUnlocked } from '../data/progression';
import { useAppearance, useNav } from '../state/stores';
import { themeById, wallpaperById } from '../theme/themes';
import { useResolvedTheme } from '../theme/useTheme';

const greeting = (h: number) => h < 5 ? 'Xayrli tun' : h < 11 ? 'Xayrli tong' : h < 17 ? 'Xayrli kun' : h < 22 ? 'Xayrli kech' : 'Xayrli tun';

function Conky() {
  const { now } = useClock();
  const { theme } = useResolvedTheme();
  return (
    <motion.div style={{ gridArea: 'conky' }} className={"relative flex min-h-[150px] flex-col justify-end pb-1 " + (theme.decor.kanji ? "pl-9 " : "pl-1 ") + "[text-shadow:0_2px_18px_rgb(0_0_0/0.65)]"} initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
      {theme.decor.kanji && <span aria-hidden="true" className="kanji pointer-events-none absolute bottom-2 left-0 text-[1.05rem] tracking-[0.55em] text-gold/75 select-none [writing-mode:vertical-rl]">学びの道</span>}
      <p className="font-mono text-[0.72rem] tracking-[0.3em] text-gold uppercase">{ME.group} · o‘quv ish stoli</p>
      <h1 className="font-display mt-1 text-[clamp(1.9rem,3.2vw,3rem)] leading-[1.05] font-semibold text-ink">{greeting(now.getHours())}, {ME.first}.</h1>
      <p className="mt-2 max-w-md text-[0.95rem] text-ink/85">Bugun <b className="font-semibold text-ink">{fmtDur(ME.todayActive)}</b> o‘qidingiz. Izchillik — <b className="font-semibold text-gold">{ME.streak}-kun</b>. Sabr qilgan murodiga yetar.</p>
    </motion.div>
  );
}

function Resume({ index }: { index: number }) {
  const go = useNav(s => s.go);
  const at = findStep(RESUME_KEY)!;
  const sample = SAMPLES[RESUME_KEY];
  const tDone = at.steps.filter(s => done.has(s.key)).length;
  return (
    <Window style={{ gridArea: 'resume' }} index={index} title="~/davom-etish" kanji="続" icon={<Play />} bodyClassName="p-5" active>
      <div className="flex h-full flex-col gap-5 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="font-mono text-[0.72rem] text-faint">{at.course.title} kursi · {at.topic.title} · {at.index + 1}/{at.steps.length}-qadam</p>
          <h3 className="mt-1.5 text-[1.45rem] leading-tight font-semibold">{at.step.title}</h3>
          <div className="mt-2 line-clamp-2 text-[0.9rem] text-muted [&_code]:rounded [&_code]:bg-surface-alt [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.82rem] [&_code]:text-ink" dangerouslySetInnerHTML={{ __html: sample.task.replace(/`([^`]+)`/g, '<code>$1</code>') }} />
          <div className="mt-auto pt-4">
            <div className="mb-1.5 flex justify-between font-mono text-[0.72rem] text-muted"><span>Mavzu bo‘yicha</span><span className="tabular">{tDone}/{at.steps.length}</span></div>
            <div className="flex gap-1">{at.steps.map((s, i) => <span key={s.key} title={s.title} className={'h-1.5 flex-1 rounded-full ' + (done.has(s.key) ? 'bg-ok' : i === at.index ? 'bg-accent' : 'bg-line')} />)}</div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="btn" data-variant="primary" onClick={() => go('workspace', RESUME_KEY)}><Play size={15} />Davom etish</button>
              <button className="btn" onClick={() => go('explorer', 'css/' + at.topic.id)}><BookOpen size={15} />Mavzu tarkibi</button>
            </div>
          </div>
        </div>
        <div className="hidden w-[46%] min-w-0 shrink-0 overflow-hidden rounded-lg border hair sm:block" style={{ background: 'var(--ed-bg)' }}>
          <div className="flex items-center gap-1.5 border-b hair px-3 py-1.5 font-mono text-[0.7rem] text-faint"><span className="size-2 rounded-full bg-bad/70" /><span className="size-2 rounded-full bg-warn/70" /><span className="size-2 rounded-full bg-ok/70" /><span className="ml-2">style.css</span></div>
          <pre className="overflow-hidden p-3 font-mono text-[0.8rem] leading-relaxed" style={{ color: 'var(--ed-fg)' }}>
            <span style={{ color: 'var(--ed-tag)' }}>.neon</span> <span style={{ color: 'var(--ed-punct)' }}>{'{'}</span>{'\n'}
            {'  '}<span style={{ color: 'var(--ed-property)' }}>color</span><span style={{ color: 'var(--ed-punct)' }}>:</span> <span style={{ color: 'var(--ed-number)' }}>#fde68a</span><span style={{ color: 'var(--ed-punct)' }}>;</span>{'\n'}
            {'  '}<span style={{ color: 'var(--ed-property)' }}>text-shadow</span><span style={{ color: 'var(--ed-punct)' }}>:</span> <span className="rounded bg-accent/15 px-0.5" style={{ color: 'var(--ed-number)' }}>0 0 8px #facc15</span><span style={{ color: 'var(--ed-punct)' }}>;</span><span className="pulse ml-px inline-block h-4 w-[2px] translate-y-0.5" style={{ background: 'var(--ed-cursor)' }} />{'\n'}
            <span style={{ color: 'var(--ed-punct)' }}>{'}'}</span>{'\n\n'}
            <span style={{ color: 'var(--ed-comment)' }}>{'/* oxirgi tahrir: 18 daq oldin */'}</span>
          </pre>
        </div>
      </div>
    </Window>
  );
}

function Progress({ index }: { index: number }) {
  const go = useNav(s => s.go);
  return (
    <Window style={{ gridArea: 'prog' }} index={index} title="~/kurslar" kanji="道" icon={<BookOpen />} bodyClassName="p-4">
      <div className="flex h-full flex-col justify-around gap-4">
        {COURSES.map((c, i) => {
          const p = courseProgress(c);
          return (
            <button key={c.id} onClick={() => go('explorer', c.id)} className="group flex items-center gap-4 rounded-lg p-1 text-left hover:bg-ink/5">
              <Ring value={p.pct} size={78} stroke={7} color={i ? 'var(--c-accent)' : 'var(--c-highlight)'} label={`${c.title}: ${pct(p.pct)}`}>
                <span className="font-mono text-[0.95rem] font-semibold tabular">{Math.round(p.pct * 100)}<span className="text-[0.65rem] text-muted">%</span></span>
              </Ring>
              <div className="min-w-0">
                <p className="font-semibold">{c.title} <ChevronRight size={14} className="inline text-faint transition-transform group-hover:translate-x-0.5" /></p>
                <p className="font-mono text-[0.75rem] text-muted tabular">{p.practice}/{p.practiceTotal} mashq</p>
                <p className="font-mono text-[0.75rem] text-muted tabular">{p.quizzes}/{p.quizTotal} test</p>
              </div>
            </button>
          );
        })}
      </div>
    </Window>
  );
}

function Fetch({ index }: { index: number }) {
  const { theme } = useResolvedTheme();
  const css = courseProgress(COURSES[1]);
  const rows: Array<[string, string]> = [['sinf', ME.group], ['kurs', 'CSS ' + Math.round(css.pct * 100) + '%'], ['izchil', `${ME.streak} kun (rekord ${ME.best})`], ['faol', fmtDur(ME.todayActive) + ' bugun'], ['kod', fmtDur(ME.todayCoding) + ' bugun'], ['hafta', fmtDur(WEEK.reduce((a, d) => a + d.coding, 0)) + ' kod'], ['mashq', PRACTICE_DONE + ' ta bajarilgan'], ['mavzu', theme.name]];
  return (
    <Window style={{ gridArea: 'fetch' }} index={index} title="~/workbench-fetch" icon={<Clock />} bodyClassName="p-4 font-mono text-[0.78rem]">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="kanji grid size-14 place-items-center rounded-lg bg-gradient-to-br from-accent/25 to-accent2/25 text-[2rem] text-accent">{theme.kanji}</span>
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
    <Window style={{ gridArea: 'week' }} index={index} title="~/haftalik-faollik" kanji="週" icon={<Sparkles />} bodyClassName="p-4">
      <div className="flex h-full flex-col">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p><span className="text-[1.6rem] font-semibold tabular">{fmtDur(total)}</span> <span className="text-sm text-muted">shu hafta</span></p>
          <div className="flex gap-3 text-[0.75rem] text-muted">
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-accent" />Faol o‘qish</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-gold" />Kod yozish</span>
          </div>
        </div>
        <div className="relative mt-3 min-h-[180px] flex-1">
          <div className="absolute inset-0 bottom-6 left-8">
            {ticks.map(t => <div key={t} className="absolute right-0 left-0 border-t border-line" style={{ bottom: `${(t / top) * 100}%` }}><span className="absolute -top-2 -left-8 w-6 text-right font-mono text-[0.65rem] text-faint">{t}</span></div>)}
            <div className="absolute inset-0 flex items-end justify-around gap-2">
              {WEEK.map((d, i) => (
                <div key={d.d} className="relative flex h-full flex-1 items-end justify-center gap-[2px]" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.d}: faol ${fmtDur(d.active)}, kod ${fmtDur(d.coding)}`}>
                  {hover === i && <div className="absolute inset-x-[-4px] inset-y-0 rounded-md bg-ink/5" />}
                  <motion.span className="relative w-[34%] max-w-4 rounded-t-[4px] bg-accent" initial={{ height: 0 }} animate={{ height: `${(d.active / 60 / top) * 100}%` }} transition={{ delay: 0.25 + i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                  <motion.span className="relative w-[34%] max-w-4 rounded-t-[4px] bg-gold" initial={{ height: 0 }} animate={{ height: `${(d.coding / 60 / top) * 100}%` }} transition={{ delay: 0.3 + i * 0.05, duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
                  {hover === i && (
                    <div className="win absolute bottom-full z-10 mb-2 w-max px-3 py-2 text-[0.75rem]" style={{ boxShadow: 'var(--shadow-pop)' }}>
                      <p className="font-semibold">{['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'][i]}</p>
                      <p className="mt-1 flex items-center gap-1.5 text-muted"><span className="size-2 rounded-sm bg-accent" />Faol: <b className="text-ink">{fmtDur(d.active)}</b></p>
                      <p className="flex items-center gap-1.5 text-muted"><span className="size-2 rounded-sm bg-gold" />Kod: <b className="text-ink">{fmtDur(d.coding)}</b></p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="absolute right-0 bottom-0 left-8 flex justify-around">{WEEK.map((d, i) => <span key={d.d} className={'flex-1 text-center font-mono text-[0.7rem] ' + (i === 6 ? 'text-accent' : 'text-faint')}>{d.d}</span>)}</div>
        </div>
        <p className="mt-2 font-mono text-[0.68rem] text-faint">daqiqa · faqat sahifa faol va siz ishlayotgan vaqt hisoblanadi</p>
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
    <Window style={{ gridArea: 'rank' }} index={index} title="~/reyting" kanji="順" icon={<Trophy />} bodyClassName="p-4" className="self-start">
      <div className="flex items-center gap-5">
        <div className="text-center">
          <p className="font-display text-[2.6rem] leading-none font-semibold text-gold">{at + 1}</p>
          <p className="mt-1 font-mono text-[0.68rem] text-faint">/{list.length} · umumiy</p>
        </div>
        <ol className="min-w-0 flex-1 space-y-1">
          {near.map(s => {
            const me = s.name === ME.name, r = list.indexOf(s) + 1;
            return (
              <li key={s.id} className={'flex items-center gap-2.5 rounded-md px-2 py-1 text-[0.82rem] ' + (me ? 'bg-accent/12 ring-1 ring-accent/40' : '')}>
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
    <Window style={{ gridArea: 'tests' }} index={index} title="~/haftalik-test" kanji="試" icon={<Clock />} bodyClassName="p-4">
      <div className="flex items-center gap-4 rounded-lg border border-warn/35 bg-warn/8 p-3">
        <Ring value={open.answered / open.questions} size={52} stroke={5} color="var(--c-warning)" label={`${open.answered} ta savolga javob berilgan, jami ${open.questions}`}><span className="font-mono text-[0.72rem] tabular">{open.answered}/{open.questions}</span></Ring>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{open.title}</p>
          <p className="text-[0.78rem] text-warn">Tugallanmagan · muddat: {open.due}</p>
        </div>
        <button className="btn" data-variant="primary" data-size="sm" onClick={() => go('quiz', 'weekly')}>Davom</button>
      </div>
      <ul className="mt-3 space-y-1.5 text-[0.82rem]">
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
    <Window style={{ gridArea: 'ach' }} index={index} title="~/yutuqlar" kanji="誉" icon={<Trophy />} bodyClassName="p-4" actions={<button className="btn" data-variant="ghost" data-size="sm" onClick={() => go('studio', 'achievements')}>Hammasi</button>}>
      <ul className="grid grid-cols-2 gap-2">
        {got.map((a, i) => (
          <motion.li key={a.id} className="flex items-center gap-2.5 rounded-lg border hair bg-surface-alt/50 p-2" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.06 }}>
            <span aria-hidden="true" className="kanji grid size-9 shrink-0 place-items-center rounded-md bg-gold/15 text-lg text-gold">{a.kanji}</span>
            <span className="min-w-0"><span className="block truncate text-[0.82rem] font-medium">{a.title}</span><span className="block truncate text-[0.7rem] text-muted">{a.reward.label}</span></span>
          </motion.li>
        ))}
      </ul>
      {next && (
        <div className="mt-3 rounded-lg border border-dashed border-line-strong p-3">
          <div className="flex items-center justify-between gap-2 text-[0.8rem]"><span className="flex items-center gap-1.5 text-muted"><Lock size={13} />Keyingi: <b className="font-medium text-ink">{next.title}</b></span><span className="font-mono text-muted tabular">{next.current}/{next.goal} {next.unit}</span></div>
          <Bar value={next.current / next.goal} className="mt-2 h-1.5" color="var(--c-highlight)" label={next.title} />
          <p className="mt-1.5 text-[0.72rem] text-faint">Mukofot: {next.reward.label}</p>
        </div>
      )}
    </Window>
  );
}

function Rice({ index }: { index: number }) {
  const go = useNav(s => s.go);
  const themeId = useAppearance(s => s.themeId);
  const next = ACHIEVEMENTS.filter(a => a.reward.kind === 'theme' && !isUnlocked(a)).sort((a, b) => b.current / b.goal - a.current / a.goal)[0];
  const t = themeById(next?.reward.id ?? themeId);
  return (
    <Window style={{ gridArea: 'rice' }} index={index} title="~/rice" kanji="彩" icon={<Palette />} bodyClassName="p-3">
      <button onClick={() => go('studio')} className="group relative block h-full min-h-[120px] w-full overflow-hidden rounded-lg border hair text-left">
        <Scene spec={wallpaperById(t.wallpaperId)} mini className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
        <div className="absolute right-3 bottom-2.5 left-3 text-white">
          <p className="flex items-center gap-1.5 font-mono text-[0.66rem] tracking-wider text-white/80 uppercase"><Lock size={11} />{next ? Math.round((next.current / next.goal) * 100) + '% ochildi' : 'Rice Studio'}</p>
          <p className="font-semibold">{t.name} <span className="kanji">{t.kanji}</span></p>
        </div>
      </button>
    </Window>
  );
}

export default function Desktop() {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="desk-grid">
        <Conky />
        <Rank index={1} />
        <Resume index={2} />
        <Fetch index={3} />
        <WeekChart index={4} />
        <Progress index={5} />
        <Achievements index={6} />
        <Rice index={7} />
        <Tests index={8} />
      </div>
    </div>
  );
}
