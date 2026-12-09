// Ordinary topic quiz: the classic renderQuiz/applyQ/updateQBar/checkQuiz and change handler, same rules:
// - opening: answers come from store.answers (integers only); a quiz already done is checked silently;
// - choosing: clears the completion unless a teacher awarded it, stores all answers (one save), resets that result;
// - checking: all correct marks it done and saves at once; otherwise the first wrong/unanswered question scrolls into view;
// - after a pass the button goes to the next step (or the topic overview after the last one).
import { Fragment, useEffect, useRef, useState } from 'react';
import { coursework, useCoursework } from '../src/legacy/coursework';
import type { Engines, Step, Topic } from '../src/legacy/engines';
import { go } from './router';
import { keyOf, nextHash, nextLabel } from './StepNav';

type R = 'ok' | 'bad' | 'none' | null;
/** Classic fmt(): `code` in backticks. */
export const fmt = (s: string) => s.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : <Fragment key={i}>{part}</Fragment>));

export function Quiz({ engines, topic: T, index }: { engines: Engines; topic: Topic; index: number }) {
  const Q = T.steps[index] as Step & { questions: NonNullable<Step['questions']> }, key = keyOf(T, Q), n = Q.questions.length;
  const { state: store } = useCoursework();
  const [answers, setAnswers] = useState<Array<number | null>>(() => {
    const stored = store.answers[key];
    return Q.questions.map((_, i) => (stored && Number.isInteger(stored[i]) ? stored[i] : null));
  });
  const grade = (a: Array<number | null>): R[] => Q.questions.map((q, i) => (a[i] == null ? 'none' : a[i] === q.answer ? 'ok' : 'bad'));
  const [qres, setQres] = useState<R[] | null>(() => (store.done[key] ? grade(answers) : null));   // checkQuiz(true) on open
  const root = useRef<HTMLDivElement>(null);
  const scrollTo = useRef(false);
  useEffect(() => { root.current?.closest('.v2-scroll')?.scrollTo(0, 0); }, []);
  useEffect(() => {
    if (!scrollTo.current) return; scrollTo.current = false;
    root.current?.querySelector('[data-s="bad"], [data-s="none"]')?.scrollIntoView({ block: 'center' });
  }, [qres]);

  const choose = (qi: number, oi: number) => {
    const next = answers.slice(); next[qi] = oi; setAnswers(next);
    coursework.choose(key, next, engines.account.awarded(key));
    if (qres) { const r = qres.slice(); r[qi] = null; setQres(r); }
  };
  const check = () => {
    const r = grade(answers); setQres(r);
    if (r.every(x => x === 'ok')) coursework.setDone(key); else scrollTo.current = true;
  };

  const answered = answers.filter(a => a != null).length;
  let s: 'idle' | 'pass' | 'fail' = 'idle', text: string;
  if (qres && qres.every(r => r === 'ok')) { s = 'pass'; text = 'Barcha javoblar toʻgʻri. Zoʻr!'; }
  else if (qres && qres.some(r => r)) { s = 'fail'; text = n + ' tadan ' + qres.filter(r => r === 'ok').length + ' tasi toʻgʻri.'; }
  else text = answered ? n + ' ta savoldan ' + answered + ' tasiga javob berildi.' : 'Har bir savolga javob bering, keyin tekshiring.';
  if (s !== 'pass' && engines.account.awarded(key)) text = 'O‘qituvchi bu testni bajarilgan deb belgilagan. ' + text;
  const S = T.sections[Q.section!];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="v2-scroll min-h-0 flex-1 overflow-auto">
        <div ref={root} className="mx-auto max-w-[820px] px-6 pt-8 pb-10" id="quiz">
          <p className="font-mono text-small text-muted">{Q.section! + 1}-boʻlim · {S.title}</p>
          <h1 className="mt-1 text-h2 font-semibold">{Q.title}</h1>
          <p className="mt-2 text-body text-muted">Har bir savolda bitta toʻgʻri javob bor. Barcha savollarga toʻgʻri javob bersangiz, test bajarilgan hisoblanadi.</p>
          <div className="mt-6 flex flex-col gap-5">
            {Q.questions.map((q, qi) => {
              const r = qres?.[qi] ?? null;
              return (
                <div key={qi} className="win v2-q p-5" data-q={qi} data-s={r || 'idle'} role="radiogroup" aria-labelledby={'qt' + qi}>
                  <div className="flex items-baseline gap-3">
                    <span className="shrink-0 font-mono text-small text-muted tabular">{qi + 1} / {n}</span>
                    <p className="text-lead" id={'qt' + qi}>{fmt(q.q)}</p>
                  </div>
                  {q.code && <pre className="v2-code mt-3" dangerouslySetInnerHTML={{ __html: window.wbLessonEngine.hlCSS(q.code) }} />}
                  <div className="mt-3 grid gap-2">
                    {q.options.map((o, oi) => (
                      <label key={oi} className="v2-opt" data-sel={answers[qi] === oi || undefined}>
                        <input type="radio" name={'q' + qi} value={oi} data-q={qi} checked={answers[qi] === oi} onChange={() => choose(qi, oi)} />
                        <span>{fmt(o)}</span>
                      </label>
                    ))}
                  </div>
                  {r && <p className="v2-qfb mt-3 text-body">
                    {r === 'ok' ? <><strong>Toʻgʻri.</strong> {fmt(q.why ?? '')}</> : r === 'bad' ? <><strong>Notoʻgʻri.</strong> Boshqa variantni tanlab, qayta tekshiring.</> : <><strong>Javob tanlanmagan.</strong> Variantlardan birini tanlang.</>}
                  </p>}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <footer className="v2-actionbar">
        <button type="button" className="btn" data-variant={s === 'pass' ? 'ok' : 'primary'} id="qBtn" data-mode={s === 'pass' ? 'next' : 'check'}
          onClick={() => (s === 'pass' ? go(nextHash(T, index)) : check())}>{s === 'pass' ? nextLabel(T, index) : 'Javoblarni tekshirish'}</button>
        <p className="v2-status" id="qStatus" data-s={s} aria-live="polite">{text}</p>
      </footer>
    </div>
  );
}
