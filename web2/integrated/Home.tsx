import { useMemo } from 'react';
import { ArrowRight, Code2 } from 'lucide-react';
import { useAccountView } from '../src/legacy/accountView';
import { useCoursework, type CourseState } from '../src/legacy/coursework';
import { awardsOf, courseOf, type Engines, type Step, type Topic } from '../src/legacy/engines';
import { Ring, Window, pct, useClock } from './kit';
import { stepHash } from './router';
import { WeeklyHome } from './Weekly';

const greeting = (h: number) => (h < 5 ? 'Xayrli tun' : h < 11 ? 'Xayrli tong' : h < 17 ? 'Xayrli kun' : h < 22 ? 'Xayrli kech' : 'Xayrli tun');
type Course = 'css' | 'html';
const COURSE_NAME: Record<Course, string> = { css: 'CSS', html: 'HTML' };

interface Next { topic: Topic; step: Step; index: number }
/** First unfinished step of a course, in curriculum order. */
function nextStep(topics: Topic[], course: Course, state: CourseState): Next | null {
  for (const topic of topics) if (courseOf(topic) === course)
    for (const [index, step] of topic.steps.entries()) if (!state.done[topic.id + '/' + step.id]) return { topic, step, index };
  return null;
}

export function Home({ engines }: { engines: Engines }) {
  const { state, version } = useCoursework();
  const { name } = useAccountView();
  const { now, date } = useClock();
  // clean=false: summarizeProgress(clean=true) deletes entries from the state it is given (the live state here).
  const summary = useMemo(() => summarizeCourses(engines.steps, state, false, awardsOf(engines)), [engines, state, version]);
  const resumeCourse: Course = summary.html.percentage > summary.css.percentage ? 'html' : 'css';
  const resume = nextStep(engines.topics, resumeCourse, state) ?? nextStep(engines.topics, resumeCourse === 'css' ? 'html' : 'css', state);
  return (
    <div className="mx-auto flex min-h-full max-w-[1320px] flex-col justify-end gap-6 px-6 pt-[clamp(48px,12vh,200px)] pb-10 lg:px-10">
      <div className="scrim [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
        <p className="font-mono text-small tracking-[0.22em] text-gold uppercase">{date}</p>
        <h1 className="font-display mt-2 text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.08] font-semibold text-ink">{greeting(now.getHours())}, {name}.</h1>
      </div>
      <div className="grid gap-6 lg:grid-cols-12">
        <Window title="~/davom-etish" kanji="続" active className="lg:col-span-7" bodyClassName="p-6">
          {resume ? <>
            <p className="font-mono text-small text-muted">{COURSE_NAME[courseOf(resume.topic)]} · {resume.topic.title}</p>
            <h2 className="mt-1 text-[1.75rem] leading-tight font-semibold">{resume.step.title ?? resume.step.id}</h2>
            <p className="mt-2 text-body text-muted">{resume.step.questions ? 'Mavzu testi' : resume.step.no + '-mashq'}</p>
            <a className="btn mt-6" data-variant="primary" data-size="lg" href={'#' + stepHash(resume.topic.id, resume.index)}><Code2 size={18} />Davom etish<ArrowRight size={18} /></a>
          </> : <p className="text-lead">Barcha mashqlar bajarilgan. Ajoyib!</p>}
        </Window>
        <Window title="~/kurslar" kanji="道" className="lg:col-span-5" bodyClassName="grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          {(['html', 'css'] as const).map(c => {
            const s = summary[c];
            return (
              <a key={c} href={'#course/' + c} className="flex items-center gap-4 rounded-lg hover:bg-ink/5" data-course={c}>
                <Ring value={s.percentage} size={88} label={COURSE_NAME[c] + ' kursi bajarilishi'}><span className="font-mono text-small font-semibold">{pct(s.percentage)}</span></Ring>
                <div className="min-w-0">
                  <p className="text-h3 font-semibold">{COURSE_NAME[c]}</p>
                  <p className="text-small text-muted">{s.practice}/{s.lessons} mashq · {s.passed}/{s.quizzes} test</p>
                </div>
              </a>
            );
          })}
        </Window>
        <WeeklyHome className="lg:col-span-12" />
      </div>
    </div>
  );
}
