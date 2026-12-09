import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Code2 } from 'lucide-react';
import { useClock } from '../src/components/Shell';
import { Ring, Window, pct } from '../src/components/ui';
import { useAccountView } from '../src/legacy/accountView';
import { useCoursework, type CourseState } from '../src/legacy/coursework';
import { bootEngines, type Engines, type Step, type Topic } from '../src/legacy/engines';

const greeting = (h: number) => (h < 5 ? 'Xayrli tun' : h < 11 ? 'Xayrli tong' : h < 17 ? 'Xayrli kun' : h < 22 ? 'Xayrli kech' : 'Xayrli tun');
type Course = 'css' | 'html';
const COURSE_NAME: Record<Course, string> = { css: 'CSS', html: 'HTML' };
const courseOf = (t: Topic): Course => (t.id.startsWith('html-') ? 'html' : 'css');

interface Next { topic: Topic; step: Step; index: number }
/** First unfinished step of a course, in curriculum order (the classic page's lesson order). */
function nextStep(topics: Topic[], course: Course, state: CourseState): Next | null {
  for (const topic of topics) if (courseOf(topic) === course)
    for (const [index, step] of topic.steps.entries()) if (!state.done[topic.id + '/' + step.id]) return { topic, step, index };
  return null;
}
/** The classic page's lesson URL: #<topic id>-<1-based step>. */
const classicUrl = (n: Next) => '/#' + n.topic.id + '-' + (n.index + 1);

function useEngines() {
  const [e, setE] = useState<Engines | null>(null);
  useEffect(() => { let live = true; void bootEngines().then(x => live && setE(x)); return () => { live = false; }; }, []);
  return e;
}

export function Home() {
  const engines = useEngines();
  const { state, version } = useCoursework();
  const { name } = useAccountView();
  const { now, date } = useClock();
  useEffect(() => engines?.setView({ view: 'home', course: null, lesson: null }), [engines]);
  // clean=false: summarizeProgress(clean=true) deletes entries from the state it is given (the live state here).
  const summary = useMemo(() => {
    if (!engines) return null;
    const awards = Object.fromEntries([...engines.steps.keys()].filter(k => engines.account.awarded(k)).map(k => [k, true]));
    return summarizeCourses(engines.steps, state, false, awards);
  }, [engines, state, version]);
  if (!engines || !summary) return <div className="mx-auto max-w-[1320px] px-10 pt-[16vh]" aria-busy="true"><div className="skeleton h-12 w-1/2" /></div>;
  const resumeCourse: Course = summary.html.percentage > summary.css.percentage ? 'html' : 'css';
  const resume = nextStep(engines.topics, resumeCourse, state) ?? nextStep(engines.topics, resumeCourse === 'css' ? 'html' : 'css', state);
  return (
    <div className="mx-auto flex min-h-full max-w-[1320px] flex-col justify-end gap-6 px-6 pt-[clamp(48px,14vh,220px)] pb-10 lg:px-10">
      <div className="scrim [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
        <p className="font-mono text-small tracking-[0.22em] text-gold uppercase">{date}</p>
        <h1 className="font-display mt-2 text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.08] font-semibold text-ink">{greeting(now.getHours())}, {name}.</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Window title="~/davom-etish" kanji="続" active className="lg:col-span-7" bodyClassName="p-6">
          {resume ? <>
            <p className="font-mono text-small text-muted">{COURSE_NAME[courseOf(resume.topic)]} · {resume.topic.title}</p>
            <h2 className="mt-1 text-[1.75rem] leading-tight font-semibold">{resume.step.title ?? resume.step.id}</h2>
            <p className="mt-2 text-body text-muted">{resume.step.type === 'quiz' ? 'Mavzu testi' : resume.step.no + '-mashq'} · mashq hozircha klassik muharrirda ochiladi.</p>
            <a className="btn mt-6" data-variant="primary" data-size="lg" href={classicUrl(resume)}><Code2 size={18} />Davom etish<ArrowRight size={18} /></a>
          </> : <p className="text-lead">Barcha mashqlar bajarilgan. Ajoyib!</p>}
        </Window>
        <Window title="~/kurslar" kanji="道" className="lg:col-span-5" bodyClassName="grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {(['html', 'css'] as const).map(c => {
            const s = summary[c];
            return (
              <div key={c} className="flex items-center gap-4" data-course={c}>
                <Ring value={s.percentage} size={88} label={COURSE_NAME[c] + ' kursi bajarilishi'}><span className="font-mono text-small font-semibold">{pct(s.percentage)}</span></Ring>
                <div className="min-w-0">
                  <p className="text-h3 font-semibold">{COURSE_NAME[c]}</p>
                  <p className="text-small text-muted">{s.practice}/{s.lessons} mashq · {s.passed}/{s.quizzes} test</p>
                </div>
              </div>
            );
          })}
        </Window>
      </div>
    </div>
  );
}
