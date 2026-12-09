import { motion } from 'motion/react';
import { ArrowRight, BookOpen, ClipboardList, Code2, Flame, Play, Timer } from 'lucide-react';
import { useClock } from '../components/Shell';
import { Ring, Window, fmtDur } from '../components/ui';
import { COURSES, SAMPLES, findStep, topicSteps, type Course } from '../data/curriculum';
import { ME, RESUME_KEY, WEEKLY_TESTS, courseProgress, done } from '../data/mock';
import { useNav } from '../state/stores';
import { useResolvedTheme } from '../theme/useTheme';

/*
  Student homepage: greeting, continue learning, the two courses, today in one line, and the weekly test
  only while one is open. Everything else (charts, ranking, fetch panel, achievements, appearance) lives on
  its own page. The wallpaper is meant to show; do not add widgets to fill space.
*/

const greeting = (h: number) => (h < 5 ? 'Xayrli tun' : h < 11 ? 'Xayrli tong' : h < 17 ? 'Xayrli kun' : h < 22 ? 'Xayrli kech' : 'Xayrli tun');
const ease = [0.22, 1, 0.36, 1] as const;
const md = (s: string) => s.replace(/`([^`]+)`/g, '<code>$1</code>');
const codeCls = '[&_code]:rounded [&_code]:bg-surface-alt [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.92em] [&_code]:text-ink';

function Greeting() {
  const { now, date } = useClock();
  const { theme } = useResolvedTheme();
  return (
    <motion.div className="scrim flex gap-4 [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]" initial={{ opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.7, ease }}>
      {theme.decor.kanji && <span aria-hidden="true" className="kanji shrink-0 self-end text-lead leading-none tracking-[0.4em] text-gold/75 select-none [writing-mode:vertical-rl]">学びの道</span>}
      <div className="min-w-0">
      <p className="font-mono text-small tracking-[0.22em] text-gold uppercase">{ME.group} · {date}</p>
      <h1 className="font-display mt-2 text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.08] font-semibold text-ink">{greeting(now.getHours())}, {ME.first}.</h1>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-body text-ink/90" aria-label="Bugungi faollik">
        <span className="flex items-center gap-2"><Timer size={17} className="text-info" />Bugun {fmtDur(ME.todayActive)} o‘qidingiz</span>
        <span className="flex items-center gap-2"><Code2 size={17} className="text-ok" />{fmtDur(ME.todayCoding)} kod</span>
        <span className="flex items-center gap-2"><Flame size={17} className="text-gold" />{ME.streak} kunlik izchillik</span>
      </p>
      </div>
    </motion.div>
  );
}

function Resume() {
  const go = useNav(s => s.go);
  const at = findStep(RESUME_KEY)!;
  const sample = SAMPLES[RESUME_KEY];
  const tDone = at.steps.filter(s => done.has(s.key)).length;
  return (
    <Window className="lg:col-span-7" index={1} title="~/davom-etish" kanji="続" icon={<Play />} bodyClassName="p-7" active>
      <p className="text-small text-muted">{at.course.title} kursi · {at.topic.title} · {at.index + 1}-qadam</p>
      <h2 className="mt-2 text-[1.75rem] leading-tight font-semibold">{at.step.title}</h2>
      <div className={'mt-3 line-clamp-3 text-lead text-ink/85 ' + codeCls} dangerouslySetInnerHTML={{ __html: md(sample.task) }} />
      <div className="mt-6">
        <div className="mb-2 flex justify-between text-small text-muted"><span>Mavzu bo‘yicha</span><span className="tabular">{tDone} / {at.steps.length} qadam</span></div>
        <div className="flex gap-1.5">{at.steps.map((s, i) => <span key={s.key} title={s.title} className={'h-2 flex-1 rounded-full ' + (done.has(s.key) ? 'bg-ok' : i === at.index ? 'bg-accent' : 'bg-line-strong/60')} />)}</div>
      </div>
      <div className="mt-7 flex flex-wrap gap-3">
        <button className="btn" data-variant="primary" data-size="lg" onClick={() => go('workspace', RESUME_KEY)}><Play size={18} />Davom etish</button>
        <button className="btn" data-variant="ghost" data-size="lg" onClick={() => go('explorer', 'css/' + at.topic.id)}><BookOpen size={18} />Mavzu tarkibi</button>
      </div>
    </Window>
  );
}

function CourseCard({ c, i }: { c: Course; i: number }) {
  const go = useNav(s => s.go);
  const p = courseProgress(c);
  const next = c.topics.find(t => !topicSteps(t).every(s => done.has(s.key)));
  return (
    <button onClick={() => go('explorer', c.id)} className="group flex w-full items-center gap-5 rounded-xl p-1 text-left">
      <Ring value={p.pct} size={88} stroke={8} color={i ? 'var(--c-accent)' : 'var(--c-highlight)'} label={`${c.title}: ${Math.round(p.pct * 100)}%`}>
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

function WeeklyTest() {
  const go = useNav(s => s.go);
  const t = WEEKLY_TESTS.find(x => x.state === 'open');
  if (!t) return null; // only while a test is open
  return (
    <Window className="lg:col-span-12" index={3} title="~/haftalik-test" kanji="試" icon={<ClipboardList />} bodyClassName="flex flex-wrap items-center gap-5 px-7 py-5">
      <Ring value={t.answered / t.questions} size={56} stroke={5} color="var(--c-warning)" label={`${t.questions} savoldan ${t.answered} tasiga javob berilgan`}>
        <span className="font-mono text-small tabular">{t.answered}/{t.questions}</span>
      </Ring>
      <div className="min-w-0 flex-1">
        <p className="text-lead font-semibold">{t.title}</p>
        <p className="text-body text-warn">Tugallanmagan · muddat: {t.due}</p>
      </div>
      <button className="btn" onClick={() => go('quiz', 'weekly')}>Testni davom ettirish <ArrowRight size={17} /></button>
    </Window>
  );
}

export default function Desktop() {
  return (
    <div className="min-h-0 flex-1 overflow-auto">
      <div className="mx-auto flex min-h-full max-w-[1320px] flex-col justify-end gap-6 px-6 pt-[clamp(48px,16vh,240px)] pb-10 lg:px-10">
        <Greeting />
        <div className="grid gap-6 lg:grid-cols-12">
          <Resume />
          <Window className="lg:col-span-5" index={2} title="~/kurslar" kanji="道" icon={<BookOpen />} bodyClassName="flex h-full flex-col justify-center gap-7 p-7">
            {COURSES.map((c, i) => <CourseCard key={c.id} c={c} i={i} />)}
          </Window>
          <WeeklyTest />
        </div>
      </div>
    </div>
  );
}
