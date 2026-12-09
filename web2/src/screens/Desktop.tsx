import { motion } from 'motion/react';
import { ArrowRight, BookOpen, ChartColumn, Code2, Flame, Play, Sparkles, Timer } from 'lucide-react';
import type { ReactNode } from 'react';
import { Artwork } from '../components/Artwork';
import { useClock } from '../components/Shell';
import { Ring, Window, fmtDur } from '../components/ui';
import { COURSES, SAMPLES, findStep, topicSteps, type Course } from '../data/curriculum';
import { ME, RESUME_KEY, WEEKLY_TESTS, courseProgress, done } from '../data/mock';
import { ACHIEVEMENTS } from '../data/progression';
import { useNav } from '../state/stores';
import { themeById, wallpaperById } from '../theme/themes';
import { useResolvedTheme } from '../theme/useTheme';

/*
  Student homepage. Three compositions of the same six pieces, for the owner to compare:
    a · Ufq       horizon: greeting over open artwork, then one calm row of work
    b · Kakemono  a hanging scroll: one reading column on the left, artwork on the right
    c · Ma (間)   negative space: a single centred column, artwork all around
  Detailed charts, the fetch panel, achievement lists and the ranking moved to Statistika / Reyting / Rice Studio.
*/

const greeting = (h: number) => (h < 5 ? 'Xayrli tun' : h < 11 ? 'Xayrli tong' : h < 17 ? 'Xayrli kun' : h < 22 ? 'Xayrli kech' : 'Xayrli tun');
const ease = [0.22, 1, 0.36, 1] as const;
const rise = (i: number) => ({ initial: { opacity: 0, y: 12 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.55, delay: 0.06 * i, ease } });
const md = (s: string) => s.replace(/`([^`]+)`/g, '<code>$1</code>');
const codeCls = '[&_code]:rounded [&_code]:bg-surface-alt [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.92em] [&_code]:text-ink';

// Fictional: the most recent unlock, shown only while it is new.
const RECENT = { achievement: ACHIEVEMENTS.find(a => a.id === 'css-25')!, when: 'kecha' };
const TODAY = { active: ME.todayActive, coding: ME.todayCoding, streak: ME.streak };

function nextTopic(c: Course) {
  return c.topics.find(t => !topicSteps(t).every(s => done.has(s.key)));
}

/* ------------------------------------------------------------------ pieces */

function Greeting({ center = false, onArt = true }: { center?: boolean; onArt?: boolean }) {
  const { now, date } = useClock();
  // On artwork, a soft ink wash keeps the text readable whatever the wallpaper puts behind it.
  const shadow = onArt ? ' scrim [text-shadow:0_2px_24px_rgb(0_0_0/0.55)]' : '';
  return (
    <motion.div className={(center ? 'text-center' : '') + shadow} {...rise(0)}>
      <p className="font-mono text-small tracking-[0.22em] text-gold uppercase">{ME.group} · {date}</p>
      <h1 className="font-display mt-2 text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.08] font-semibold text-ink">{greeting(now.getHours())}, {ME.first}.</h1>
      <p className={'mt-3 text-lead text-ink/85 ' + (center ? 'mx-auto max-w-xl' : 'max-w-xl')}>Bugun matn soyasi bilan ishlaymiz. Shoshmasdan, bir qadamdan.</p>
    </motion.div>
  );
}

function ResumeBody({ code = false, large = false }: { code?: boolean; large?: boolean }) {
  const go = useNav(s => s.go);
  const at = findStep(RESUME_KEY)!;
  const sample = SAMPLES[RESUME_KEY];
  const tDone = at.steps.filter(s => done.has(s.key)).length;
  return (
    <div className={'flex flex-col gap-8 ' + (code ? 'xl:flex-row' : '')}>
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-small text-muted">{at.course.title} kursi · {at.topic.title} · {at.index + 1}-qadam</p>
        <h2 className={(large ? 'text-h2' : 'text-[1.625rem] leading-tight') + ' mt-2 font-semibold'}>{at.step.title}</h2>
        <div className={'mt-3 line-clamp-3 text-lead text-ink/80 ' + codeCls} dangerouslySetInnerHTML={{ __html: md(sample.task) }} />
        <div className="mt-6">
          <div className="mb-2 flex justify-between text-small text-muted"><span>Mavzu bo‘yicha</span><span className="tabular">{tDone} / {at.steps.length} qadam</span></div>
          <div className="flex gap-1.5">{at.steps.map((s, i) => <span key={s.key} title={s.title} className={'h-2 flex-1 rounded-full ' + (done.has(s.key) ? 'bg-ok' : i === at.index ? 'bg-accent' : 'bg-line-strong/60')} />)}</div>
        </div>
        <div className="mt-7 flex flex-wrap gap-3">
          <button className="btn" data-variant="primary" data-size="lg" onClick={() => go('workspace', RESUME_KEY)}><Play size={18} />Davom etish</button>
          <button className="btn" data-size="lg" data-variant="ghost" onClick={() => go('explorer', 'css/' + at.topic.id)}><BookOpen size={18} />Mavzu tarkibi</button>
        </div>
      </div>
      {code && (
        <div className="hidden min-w-0 shrink-0 overflow-hidden rounded-xl border hair xl:block xl:w-[44%]" style={{ background: 'var(--ed-bg)' }} aria-hidden="true">
          <div className="flex items-center gap-2 border-b hair px-4 py-2.5 font-mono text-meta" style={{ color: 'var(--ed-comment)' }}><span className="size-2.5 rounded-full bg-bad/70" /><span className="size-2.5 rounded-full bg-warn/70" /><span className="size-2.5 rounded-full bg-ok/70" /><span className="ml-2">style.css</span></div>
          <pre className="overflow-hidden p-5 font-mono text-body leading-[1.8]" style={{ color: 'var(--ed-fg)' }}>
            <span style={{ color: 'var(--ed-tag)' }}>.neon</span> <span style={{ color: 'var(--ed-punct)' }}>{'{'}</span>{'\n'}
            {'  '}<span style={{ color: 'var(--ed-property)' }}>color</span><span style={{ color: 'var(--ed-punct)' }}>:</span> <span style={{ color: 'var(--ed-number)' }}>#fde68a</span><span style={{ color: 'var(--ed-punct)' }}>;</span>{'\n'}
            {'  '}<span style={{ color: 'var(--ed-property)' }}>text-shadow</span><span style={{ color: 'var(--ed-punct)' }}>:</span> <span className="pulse ml-px inline-block h-5 w-[2px] translate-y-1" style={{ background: 'var(--ed-cursor)' }} />{'\n'}
            <span style={{ color: 'var(--ed-punct)' }}>{'}'}</span>{'\n\n'}
            <span style={{ color: 'var(--ed-comment)' }}>{'/* 18 daqiqa oldin to‘xtagan edingiz */'}</span>
          </pre>
        </div>
      )}
    </div>
  );
}

function CourseCard({ c, i, compact = false }: { c: Course; i: number; compact?: boolean }) {
  const go = useNav(s => s.go);
  const p = courseProgress(c);
  const next = nextTopic(c);
  const color = i ? 'var(--c-accent)' : 'var(--c-highlight)';
  return (
    <button onClick={() => go('explorer', c.id)} className="group flex w-full items-center gap-5 rounded-xl text-left">
      <Ring value={p.pct} size={compact ? 76 : 92} stroke={compact ? 7 : 8} color={color} label={`${c.title}: ${Math.round(p.pct * 100)}%`}>
        <span className="font-mono text-lead font-semibold tabular">{Math.round(p.pct * 100)}<span className="text-meta text-muted">%</span></span>
      </Ring>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-h3 font-semibold">{c.title}<ArrowRight size={18} className="text-faint transition-transform group-hover:translate-x-1 group-hover:text-accent" /></span>
        <span className="mt-1 block text-small text-muted tabular">{p.practice} / {p.practiceTotal} mashq · {p.quizzes} / {p.quizTotal} test</span>
        {next && <span className="mt-1.5 block truncate text-body text-ink/85">Keyingi: {next.title}</span>}
      </span>
    </button>
  );
}

function Stat({ icon, value, label, tone }: { icon: ReactNode; value: string; label: string; tone: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className={'grid size-10 shrink-0 place-items-center rounded-xl ' + tone}>{icon}</span>
      <span className="min-w-0"><span className="block text-lead leading-tight font-semibold tabular">{value}</span><span className="block text-small text-muted">{label}</span></span>
    </div>
  );
}
const STATS = [
  { icon: <Timer size={19} />, value: fmtDur(TODAY.active), label: 'bugun o‘qidingiz', tone: 'bg-info/15 text-info' },
  { icon: <Code2 size={19} />, value: fmtDur(TODAY.coding), label: 'kod yozdingiz', tone: 'bg-ok/15 text-ok' },
  { icon: <Flame size={19} />, value: TODAY.streak + ' kun', label: 'izchillik', tone: 'bg-gold/15 text-gold' },
];

function TestReminder({ bare = false }: { bare?: boolean }) {
  const go = useNav(s => s.go);
  const t = WEEKLY_TESTS[0];
  return (
    <div className={'flex items-center gap-4 ' + (bare ? '' : 'rounded-xl border border-warn/30 bg-warn/8 p-4')}>
      <Ring value={t.answered / t.questions} size={56} stroke={5} color="var(--c-warning)" label={`${t.questions} savoldan ${t.answered} tasiga javob berilgan`}>
        <span className="font-mono text-small tabular">{t.answered}/{t.questions}</span>
      </Ring>
      <div className="min-w-0 flex-1">
        <p className="text-small font-medium text-warn">Haftalik test · muddat {t.due}</p>
        <p className="mt-0.5 truncate text-body font-semibold">{t.title}</p>
      </div>
      <button className="btn shrink-0" onClick={() => go('quiz', 'weekly')}>Davom etish</button>
    </div>
  );
}

function Unlock({ bare = false, art = true }: { bare?: boolean; art?: boolean }) {
  const go = useNav(s => s.go);
  const a = RECENT.achievement;
  const t = themeById(a.reward.id);
  return (
    <div className={'flex items-center gap-4 ' + (bare ? '' : 'rounded-xl border border-gold/30 bg-gold/8 p-4')}>
      {art ? (
        <span className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg border hair" aria-hidden="true"><Artwork spec={wallpaperById(t.wallpaperId)} mini className="absolute inset-0 h-full w-full" /></span>
      ) : <span aria-hidden="true" className="kanji grid size-14 shrink-0 place-items-center rounded-xl bg-gold/15 text-h3 text-gold">{a.kanji}</span>}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-small font-medium text-gold"><Sparkles size={14} />Yangi ochildi · {RECENT.when}</p>
        <p className="mt-0.5 truncate text-body font-semibold">{a.reward.label}</p>
      </div>
      <button className="btn shrink-0" data-variant="ghost" onClick={() => go('studio')}>Sinab ko‘rish</button>
    </div>
  );
}

const Glass = ({ children, className = '', i = 0 }: { children: ReactNode; className?: string; i?: number }) => (
  <motion.section className={'win p-6 ' + className} {...rise(i)}>{children}</motion.section>
);
const Label = ({ children }: { children: ReactNode }) => <h2 className="mb-4 text-small font-semibold tracking-wide text-muted uppercase">{children}</h2>;
const StatsLink = ({ className = '' }: { className?: string }) => {
  const go = useNav(s => s.go);
  return <button className={'flex items-center gap-2 rounded-lg px-3 py-2 text-ui text-ink/85 [text-shadow:0_1px_8px_rgb(0_0_0/0.6)] hover:text-ink ' + className} onClick={() => go('stats')}><ChartColumn size={16} />Batafsil statistika</button>;
};

/* ------------------------------------------------------------------ a · Ufq (horizon) */

function Ufq() {
  return (
    <div className="mx-auto flex min-h-full max-w-[1440px] flex-col px-6 pb-20 lg:px-12">
      <div className="flex min-h-[clamp(190px,30vh,380px)] flex-wrap items-end justify-between gap-6 pb-8">
        <Greeting />
        <motion.div className="win flex flex-wrap gap-x-8 gap-y-4 px-6 py-4" {...rise(1)} role="group" aria-label="Bugungi natijalar">
          {STATS.map(s => <Stat key={s.label} {...s} />)}
        </motion.div>
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Window className="lg:col-span-7" index={2} title="~/davom-etish" kanji="続" icon={<Play />} bodyClassName="p-7" active>
          <ResumeBody />
        </Window>
        <Glass className="flex flex-col justify-center gap-7 lg:col-span-5" i={3}>
          <Label>Kurslaringiz</Label>
          {COURSES.map((c, i) => <CourseCard key={c.id} c={c} i={i} />)}
        </Glass>
        <Glass className="lg:col-span-7" i={4}><TestReminder bare /></Glass>
        <Glass className="lg:col-span-5" i={5}><Unlock bare /></Glass>
      </div>
      <StatsLink className="mx-auto mt-8" />
    </div>
  );
}

/* ------------------------------------------------------------------ b · Kakemono (hanging scroll) */

function Kakemono() {
  const { theme } = useResolvedTheme();
  return (
    <div className="flex min-h-full flex-col gap-6 p-[var(--win-gap)] lg:h-full lg:flex-row">
      <motion.aside className="win relative flex flex-col lg:w-[min(580px,42%)] lg:shrink-0 lg:overflow-y-auto" data-calm="true" initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.6, ease }}>
        <div className="flex flex-1 flex-col px-8 pt-10 pb-8 lg:px-11">
          <Greeting onArt={false} />
          <div className="mt-8 grid grid-cols-3 gap-4 border-y hair py-5" role="group" aria-label="Bugungi natijalar">
            {STATS.map(s => <div key={s.label}><p className="text-h3 leading-tight font-semibold tabular">{s.value}</p><p className="mt-0.5 text-small text-muted">{s.label}</p></div>)}
          </div>
          <div className="mt-9">
            <Label>Davom etamiz</Label>
            <ResumeBody />
          </div>
          <div className="mt-auto pt-10"><TestReminder /></div>
        </div>
        {theme.decor.kanji && <span aria-hidden="true" className="kanji pointer-events-none absolute top-10 right-5 hidden text-lead tracking-[0.5em] text-gold/45 select-none [writing-mode:vertical-rl] lg:block">学びの道</span>}
      </motion.aside>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-6 lg:pb-16">
        <div className="flex justify-end"><Glass className="w-full max-w-[480px] !p-4" i={2}><Unlock bare /></Glass></div>
        <div>
          <div className="grid gap-6 md:grid-cols-2">
            {COURSES.map((c, i) => <Glass key={c.id} i={3 + i}><CourseCard c={c} i={i} /></Glass>)}
          </div>
          <StatsLink className="mt-3" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ c · Ma (negative space) */

function Ma() {
  return (
    <div className="mx-auto flex min-h-full max-w-[880px] flex-col px-6 pt-[clamp(32px,9vh,120px)] pb-20">
      <Greeting center />
      <motion.p className="scrim mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-ui text-ink/90 [text-shadow:0_1px_10px_rgb(0_0_0/0.7)]" {...rise(1)}>
        <span className="flex items-center gap-2"><Timer size={16} className="text-info" />{fmtDur(TODAY.active)} o‘qish</span>
        <span className="flex items-center gap-2"><Code2 size={16} className="text-ok" />{fmtDur(TODAY.coding)} kod</span>
        <span className="flex items-center gap-2"><Flame size={16} className="text-gold" />{TODAY.streak} kunlik izchillik</span>
      </motion.p>
      <Window className="mt-10" index={2} title="~/davom-etish" kanji="続" icon={<Play />} bodyClassName="p-8" active>
        <ResumeBody large />
      </Window>
      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {COURSES.map((c, i) => <Glass key={c.id} i={3 + i}><CourseCard c={c} i={i} compact /></Glass>)}
      </div>
      <Glass className="mt-6 divide-y divide-line !py-2" i={5}>
        <div className="py-4"><TestReminder bare /></div>
        <div className="py-4"><Unlock bare art={false} /></div>
      </Glass>
      <StatsLink className="mx-auto mt-6" />
    </div>
  );
}

/* ------------------------------------------------------------------ prototype switcher */

const VARIANTS = [{ id: 'a', label: 'Ufq', C: Ufq }, { id: 'b', label: 'Kakemono', C: Kakemono }, { id: 'c', label: 'Ma', C: Ma }];

export default function Desktop() {
  const { arg, go } = useNav();
  const v = VARIANTS.find(x => x.id === arg) ?? VARIANTS[0];
  return (
    <div className="relative min-h-0 flex-1 overflow-auto">
      <v.C key={v.id} />
      <div data-proto className="win fixed right-4 bottom-4 z-40 flex items-center gap-2 py-1.5 pr-1.5 pl-3.5" style={{ boxShadow: 'var(--shadow-pop)' }}>
        <span className="hidden text-small text-muted 2xl:inline">Prototip · bosh sahifa</span>
        <div className="seg" role="group" aria-label="Bosh sahifa varianti">
          {VARIANTS.map(x => <button key={x.id} aria-pressed={x.id === v.id} onClick={() => go('desktop', x.id)}>{x.label}</button>)}
        </div>
      </div>
    </div>
  );
}
