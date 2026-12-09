import { motion } from 'motion/react';
import { BookOpen, Check, Circle, CircleCheck, Diamond, Map, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Bar, Ring, Window, pct } from '../components/ui';
import { COURSES, topicSteps, type Course } from '../data/curriculum';
import { RESUME_KEY, courseProgress, done } from '../data/mock';
import { useNav } from '../state/stores';
import { useResolvedTheme } from '../theme/useTheme';

const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二', '十三'];

function Minimap({ course, topicId, onPick }: { course: Course; topicId: string; onPick: (id: string) => void }) {
  return (
    <div className="space-y-1" role="list" aria-label="Kursdagi barcha qadamlar xaritasi">
      {course.topics.map(t => (
        <button key={t.id} role="listitem" onClick={() => onPick(t.id)} title={t.title} className={'flex w-full items-center gap-2 rounded px-1 py-0.5 hover:bg-ink/5 ' + (t.id === topicId ? 'bg-accent/10' : '')}>
          <span className="w-20 shrink-0 truncate text-left text-[0.68rem] text-muted">{t.title}</span>
          <span className="flex flex-1 flex-wrap gap-[2px]">
            {topicSteps(t).map(s => <span key={s.key} className={'size-[7px] ' + (s.kind === 'quiz' ? 'rotate-45 rounded-[1px] ' : 'rounded-[2px] ') + (s.key === RESUME_KEY ? 'bg-accent ring-2 ring-accent/40' : done.has(s.key) ? (s.kind === 'quiz' ? 'bg-accent2' : 'bg-ok') : 'bg-line-strong')} />)}
          </span>
        </button>
      ))}
    </div>
  );
}

export default function Explorer() {
  const { arg, go } = useNav();
  const { theme } = useResolvedTheme();
  const [cid, tid0] = arg.split('/');
  const course = COURSES.find(c => c.id === cid) ?? COURSES[1];
  const [topicId, setTopic] = useState(() => course.topics.find(t => t.id === tid0)?.id ?? course.topics.find(t => topicSteps(t).some(s => s.key === RESUME_KEY))?.id ?? course.topics[0].id);
  const topic = course.topics.find(t => t.id === topicId) ?? course.topics[0];
  const steps = topicSteps(topic);
  const tDone = steps.filter(s => done.has(s.key)).length;
  const firstOpen = steps.find(s => !done.has(s.key));
  const prog = useMemo(() => courseProgress(course), [course]);
  const pick = (c: Course) => { go('explorer', c.id); setTopic(c.topics.find(t => topicSteps(t).some(s => !done.has(s.key)))?.id ?? c.topics[0].id); };
  const open = (key: string, kind: string) => go(kind === 'quiz' ? 'quiz' : 'workspace', key);

  return (
    <div className="grid min-h-0 flex-1 gap-[var(--win-gap)] overflow-auto p-[var(--win-gap)] lg:grid-cols-[19rem_22rem_1fr] lg:overflow-hidden">
      {/* Courses + whole-course map */}
      <div className="flex min-h-0 flex-col gap-[var(--win-gap)]">
        {COURSES.map((c, i) => {
          const p = courseProgress(c), active = c.id === course.id;
          return (
            <Window key={c.id} index={i} title={'~/' + c.id} kanji={i ? '彩' : '骨'} icon={<BookOpen />} active={active} bodyClassName="p-0" className="shrink-0">
              <button onClick={() => pick(c)} className={'flex w-full items-center gap-4 p-4 text-left ' + (active ? '' : 'opacity-80 hover:opacity-100')} aria-pressed={active}>
                <Ring value={p.pct} size={64} stroke={6} color={i ? 'var(--c-accent)' : 'var(--c-highlight)'} label={`${c.title} kursi: ${pct(p.pct)}`}><span className="font-mono text-[0.85rem] font-semibold tabular">{Math.round(p.pct * 100)}%</span></Ring>
                <div className="min-w-0 flex-1">
                  <p className="text-[1.05rem] font-semibold">{c.title} kursi</p>
                  <p className="font-mono text-[0.72rem] text-muted tabular">{p.practiceTotal} mashq · {p.quizTotal} test</p>
                  <p className="mt-1 font-mono text-[0.72rem] text-faint tabular">{p.done}/{p.total} qadam bajarildi</p>
                </div>
              </button>
            </Window>
          );
        })}
        <Window index={2} title="~/xarita" kanji="図" icon={<Map />} className="min-h-[14rem] flex-1" bodyClassName="flex min-h-0 flex-col p-3">
          <div className="min-h-0 flex-1 overflow-auto"><Minimap course={course} topicId={topic.id} onPick={setTopic} /></div>
          <div className="mt-2 flex flex-wrap gap-3 border-t hair pt-2 text-[0.68rem] text-muted">
            <span className="flex items-center gap-1"><span className="size-2 rounded-[2px] bg-ok" />mashq</span>
            <span className="flex items-center gap-1"><span className="size-2 rotate-45 rounded-[1px] bg-accent2" />test</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-[2px] bg-accent" />joriy</span>
            <span className="flex items-center gap-1"><span className="size-2 rounded-[2px] bg-line-strong" />qolgan</span>
          </div>
        </Window>
      </div>

      {/* Chapters */}
      <Window index={3} title={`~/${course.id}/mavzular`} icon={<BookOpen />} bodyClassName="min-h-0 overflow-auto p-2" className="min-h-[20rem]">
        <ol className="space-y-1">
          {course.topics.map((t, i) => {
            const st = topicSteps(t), d = st.filter(s => done.has(s.key)).length, active = t.id === topic.id, complete = d === st.length;
            return (
              <li key={t.id}>
                <button onClick={() => setTopic(t.id)} aria-current={active ? 'true' : undefined} className={'relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ' + (active ? 'bg-accent/12' : 'hover:bg-ink/5')}>
                  {active && <motion.span layoutId="chapter" className="absolute top-2 bottom-2 left-0 w-[3px] rounded bg-accent" />}
                  <span aria-hidden="true" className={'kanji w-8 shrink-0 text-center whitespace-nowrap ' + ((NUM[i] ?? '').length > 1 ? 'text-[0.8rem] ' : 'text-[1.05rem] ') + (complete ? 'text-ok' : active ? 'text-accent' : 'text-faint')}>{NUM[i] ?? i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2"><span className={'truncate text-[0.88rem] ' + (active ? 'font-semibold' : '')}>{t.title}</span>{t.isNew && <span className="shrink-0 rounded bg-gold/15 px-1.5 font-mono text-[0.6rem] text-gold">yangi</span>}</span>
                    <Bar value={d / st.length} className="mt-1.5 h-1" color={complete ? 'var(--c-success)' : 'var(--c-accent)'} />
                  </span>
                  <span className={'w-11 shrink-0 text-right font-mono text-[0.7rem] tabular ' + (complete ? 'text-ok' : 'text-muted')}>{complete ? <Check size={14} className="ml-auto" /> : `${d}/${st.length}`}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </Window>

      {/* Topic detail */}
      <Window index={4} key={topic.id} title={`~/${course.id}/${topic.id}`} kanji={course.id === 'css' ? '彩' : '骨'} icon={<BookOpen />} bodyClassName="flex min-h-0 flex-col" className="min-h-[24rem]" active>
        {theme.decor.kanji && <span aria-hidden="true" className="kanji pointer-events-none absolute right-8 bottom-12 text-[13rem] leading-none text-ink/[0.035] select-none">{course.id === 'css' ? '彩' : '骨'}</span>}
        <div className="flex flex-wrap items-end gap-4 border-b hair px-6 py-5">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[0.7rem] tracking-widest text-faint uppercase">{course.title} · {course.topics.indexOf(topic) + 1}-mavzu</p>
            <h1 className="mt-1 text-[1.6rem] leading-tight font-semibold">{topic.title}</h1>
            <p className="mt-1.5 max-w-2xl text-[0.9rem] text-muted">{topic.blurb}</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right"><p className="font-mono text-[1.3rem] font-semibold tabular">{tDone}<span className="text-muted">/{steps.length}</span></p><p className="text-[0.72rem] text-faint">qadam</p></div>
            {firstOpen ? <button className="btn" data-variant="primary" onClick={() => open(firstOpen.key, firstOpen.kind)}><Play size={15} />{tDone ? 'Davom etish' : 'Boshlash'}</button> : <span className="flex items-center gap-1.5 rounded-full bg-ok/15 px-3 py-1.5 text-sm text-ok"><Check size={15} />Mavzu tugagan</span>}
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-5 overflow-auto px-6 py-5">
          {topic.sections.map((sec, si) => (
            <section key={si}>
              <h2 className="mb-2 flex items-center gap-2 text-[0.8rem] font-semibold text-muted"><span className="font-mono text-faint">{String(si + 1).padStart(2, '0')}</span>{sec.title}<span className="h-px flex-1 bg-line" /></h2>
              <ul className="grid gap-1.5 sm:grid-cols-2 2xl:grid-cols-3">
                {sec.steps.map((s, i) => {
                  const isDone = done.has(s.key), cur = s.key === RESUME_KEY, quiz = s.kind === 'quiz';
                  return (
                    <motion.li key={s.key} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + (si * 6 + i) * 0.015 }}>
                      <button onClick={() => open(s.key, s.kind)} className={'group flex w-full items-center gap-2.5 rounded-lg border px-3 py-2 text-left transition-all hover:-translate-y-px hover:border-accent/50 ' + (cur ? 'border-accent/60 bg-accent/10' : quiz ? 'border-accent2/30 bg-accent2/6' : 'hair bg-surface-alt/40')}>
                        {quiz ? <Diamond size={15} className={isDone ? 'fill-accent2 text-accent2' : 'text-accent2'} /> : isDone ? <CircleCheck size={15} className="text-ok" /> : <Circle size={15} className={cur ? 'text-accent' : 'text-faint'} />}
                        <span className="min-w-0 flex-1"><span className={'block truncate text-[0.84rem] ' + (isDone ? 'text-muted' : 'text-ink')}>{s.title}</span>{quiz && <span className="block font-mono text-[0.66rem] text-accent2">{s.questions} savol · mavzu testi</span>}{cur && <span className="block font-mono text-[0.66rem] text-accent">shu yerda to‘xtagansiz</span>}</span>
                        <Play size={13} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                      </button>
                    </motion.li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <div className="border-t hair px-6 py-2 font-mono text-[0.7rem] text-faint">Kurs bo‘yicha: {prog.done}/{prog.total} qadam · {pct(prog.pct)}</div>
      </Window>
    </div>
  );
}
