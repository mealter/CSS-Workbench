// "Statistika": the student's own progress, computed locally with summarizeProgress from the live state.
// It needs no API call; activity minutes are not shown because no student-facing activity endpoint exists.
import { useMemo } from 'react';
import { useCoursework } from '../src/legacy/coursework';
import { awardsOf, type Engines } from '../src/legacy/engines';
import { courseTopics } from './Explorer';
import { Bar, Ring, Window, pct } from './kit';

export function Stats({ engines }: { engines: Engines }) {
  const { state, version } = useCoursework();
  const summary = useMemo(() => summarizeCourses(engines.steps, state, false, awardsOf(engines)), [engines, state, version]);
  return (
    <div className="mx-auto max-w-[1320px] px-6 pt-8 pb-12 lg:px-10">
      <div className="scrim [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
        <h1 className="font-display text-h2 font-semibold">Sizning o‘qishingiz</h1>
        <p className="mt-1 text-body text-ink/85">Natijalar shu qurilmadagi so‘nggi holatdan hisoblanadi.</p>
      </div>
      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {(['html', 'css'] as const).map(c => {
          const s = summary[c];
          return (
            <Window key={c} title={'~/' + c} bodyClassName="p-5">
              <div className="flex items-center gap-5">
                <Ring value={s.percentage} size={96} label={c.toUpperCase() + ' kursi bajarilishi'}><span className="font-mono text-small font-semibold">{pct(s.percentage)}</span></Ring>
                <dl data-course={c} data-percentage={s.percentage} className="grid grid-cols-2 gap-x-6 gap-y-1 text-body">
                  <dt className="text-muted">Mashqlar</dt><dd className="tabular">{s.practice} / {s.lessons}</dd>
                  <dt className="text-muted">Testlar</dt><dd className="tabular">{s.passed} / {s.quizzes}</dd>
                  <dt className="text-muted">To‘g‘ri javoblar</dt><dd className="tabular">{s.marks} / {s.max}</dd>
                </dl>
              </div>
              <ul className="mt-5 flex flex-col gap-3">
                {courseTopics(engines, c).map(T => {
                  const t = s.byTopic[T.id] ?? { done: 0, total: T.steps.length };
                  return (
                    <li key={T.id}>
                      <a href={'#' + T.id} className="flex items-baseline justify-between gap-3 text-body hover:text-accent"><span>{T.title}</span><span className="font-mono text-small text-muted tabular">{t.done}/{t.total}</span></a>
                      <Bar value={t.total ? t.done / t.total : 0} className="mt-1 h-1.5" />
                    </li>
                  );
                })}
              </ul>
            </Window>
          );
        })}
      </div>
    </div>
  );
}
