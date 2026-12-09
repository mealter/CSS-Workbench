// Course and topic overviews: the classic #course/<c> and #<topic> views, read-only. Done states come from the live
// coursework state with the same rule as the classic page (a step counts when store.done has its key).
import { ArrowLeft, Check, CircleHelp } from 'lucide-react';
import { useCoursework } from '../src/legacy/coursework';
import { courseOf, type Engines, type Topic } from '../src/legacy/engines';
import { Bar, Window } from './kit';
import { stepHash } from './router';

const keyOf = (T: Topic, i: number) => T.id + '/' + T.steps[i].id;
const doneCount = (T: Topic, done: Record<string, boolean>) => T.steps.filter((_, i) => done[keyOf(T, i)]).length;
/** Classic rule: start at the first unfinished step, or at the beginning when everything is done. */
function startOf(T: Topic, done: Record<string, boolean>) {
  const d = doneCount(T, done), next = Math.max(0, T.steps.findIndex((_, i) => !done[keyOf(T, i)]));
  return { start: d === T.steps.length ? 0 : next, label: d === 0 ? 'Boshlash' : d === T.steps.length ? 'Qayta ko‘rish' : 'Davom etish', done: d };
}
export const courseTopics = (e: Engines, course: 'css' | 'html') => e.topics.filter(t => courseOf(t) === course);

/** Classic PLANNED list (public/index.html): announced CSS topics without lessons yet. */
const PLANNED = [{ title: 'Flexbox', blurb: 'Qator, ustun va tekislash.' }];
const NewTag = ({ children = 'Yangi' }: { children?: string }) => <span data-tag className="w-fit rounded-full bg-gold/20 px-2 py-0.5 text-small font-medium text-gold">{children}</span>;

export function Course({ engines, course }: { engines: Engines; course: 'css' | 'html' }) {
  const { state } = useCoursework();
  const list = courseTopics(engines, course);
  const fresh = list.filter(t => t.isNew);
  const done = list.reduce((s, t) => s + doneCount(t, state.done), 0), total = list.reduce((s, t) => s + t.steps.length, 0);
  return (
    <div className="mx-auto max-w-[1320px] px-6 pt-8 pb-12 lg:px-10">
      <a className="btn" data-variant="ghost" href="#home"><ArrowLeft size={16} />Bosh sahifa</a>
      <div className="scrim mt-4 [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
        <h1 className="font-display text-h2 font-semibold">{course.toUpperCase()} kursi</h1>
        <p className="mt-1 text-body text-ink/85" data-course-total>{done} / {total} qadam · {Math.round(done * 1000 / total) / 10}%</p>
        {fresh.length > 0 && <p className="mt-2 text-body text-ink/85"><NewTag /> Kursga {fresh.length} ta yangi mavzu qo‘shildi: {fresh.map(t => t.title).join(', ')}. Avval bajarilgan mashqlaringiz saqlangan; umumiy foiz yangi qadamlar bilan qayta hisoblandi.</p>}
      </div>
      <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {list.map(T => {
          const s = startOf(T, state.done);
          return (
            <Window key={T.id} title={'~/' + T.id} className="" bodyClassName="flex flex-col gap-3 p-5">
              {T.isNew && <NewTag />}
              <h2 className="text-h3 font-semibold">{T.title}</h2>
              <p className="text-body text-muted">{T.blurb}</p>
              <p className="text-small text-muted">{T.lessonCount} dars · {T.quizCount} test · {s.done}/{T.steps.length} bajarildi</p>
              <Bar value={s.done / T.steps.length} label={T.title + ' bajarilishi'} />
              <div className="mt-auto flex flex-wrap gap-2 pt-2">
                <a className="btn" data-variant="primary" data-topic={T.id} data-done={s.done} data-total={T.steps.length} href={'#' + stepHash(T.id, s.start)}>{s.label}</a>
                <a className="btn" href={'#' + T.id}>Bo‘limlar</a>
              </div>
            </Window>
          );
        })}
        {course === 'css' && PLANNED.map(p => (
          <Window key={p.title} title="~/rejada" className="opacity-70" bodyClassName="flex flex-col gap-3 p-5">
            <NewTag>Rejalashtirilgan</NewTag>
            <h2 className="text-h3 font-semibold">{p.title}</h2>
            <p className="text-body text-muted">{p.blurb}</p>
          </Window>
        ))}
      </div>
    </div>
  );
}

export function TopicView({ engines, topicId }: { engines: Engines; topicId: string }) {
  const { state } = useCoursework();
  const T = engines.topics.find(t => t.id === topicId)!;
  const s = startOf(T, state.done);
  const sections = T.sections as Array<{ title: string; blurb?: string }>;
  return (
    <div className="mx-auto max-w-[980px] px-6 pt-8 pb-12">
      <a className="btn" data-variant="ghost" href={'#course/' + courseOf(T)}><ArrowLeft size={16} />Barcha mavzular</a>
      <div className="scrim mt-4 [text-shadow:0_2px_20px_rgb(0_0_0/0.6)]">
        {T.isNew && <NewTag>Yangi mavzu</NewTag>}
        <h1 className="font-display text-h2 font-semibold">{T.title}</h1>
        <p className="mt-1 text-lead text-ink/85">{T.blurb}</p>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <a className="btn" data-variant="primary" data-size="lg" data-start href={'#' + stepHash(T.id, s.start)}>{s.label}</a>
        <span className="text-body text-ink/85">{T.steps.length} qadamdan {s.done} tasi bajarildi · {T.lessonCount} dars, {T.quizCount} test</span>
      </div>
      <div className="mt-6 flex flex-col gap-5">
        {sections.map((S, si) => {
          const items = T.steps.map((st, i) => ({ st, i })).filter(x => x.st.section === si);
          const d = items.filter(x => state.done[keyOf(T, x.i)]).length;
          return (
            <Window key={si} title={(si + 1) + '-bo‘lim · ' + d + ' / ' + items.length} bodyClassName="p-5">
              <h2 className="text-h3 font-semibold">{S.title}</h2>
              {S.blurb && <p className="mt-1 text-body text-muted">{S.blurb}</p>}
              <ul className="mt-3 divide-y divide-line">
                {items.map(({ st, i }) => {
                  const ok = !!state.done[keyOf(T, i)];
                  return (
                    <li key={st.id}>
                      <a href={'#' + stepHash(T.id, i)} data-i={i} data-done={ok || undefined} className="flex items-center gap-3 rounded-md px-2 py-2.5 text-body hover:bg-ink/8">
                        <span className={'grid size-7 shrink-0 place-items-center rounded-full font-mono text-small ' + (ok ? 'bg-ok/20 text-ok' : 'bg-surface-alt text-muted')} aria-hidden="true">
                          {ok ? <Check size={15} /> : st.questions ? <CircleHelp size={15} /> : st.no}
                        </span>
                        <span className="flex-1">{st.title}</span>
                        <span className="text-small text-muted">{st.questions ? 'Test' : 'Dars'}{ok && <span className="sr-only">, bajarilgan</span>}</span>
                      </a>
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
