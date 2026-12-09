import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, CircleAlert, Clock, Flag, ListChecks, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Dialog, Kbd, Ring, Window } from '../components/ui';
import { QUIZZES, findStep, type Question } from '../data/curriculum';
import { WEEKLY_TESTS } from '../data/mock';
import { useNav, useToasts } from '../state/stores';

const md = (s: string) => s.replace(/`([^`]+)`/g, '<code>$1</code>');
const code = '[&_code]:rounded [&_code]:bg-surface-alt [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.88em] [&_code]:text-gold';
const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export default function Quiz() {
  const arg = useNav(s => s.arg);
  const weekly = arg === 'weekly';
  const key = !weekly && QUIZZES[arg] ? arg : 'borders/quiz-basics';
  return <Runner key={weekly ? 'weekly' : key} weekly={weekly} quizKey={key} />;
}

function Runner({ weekly, quizKey }: { weekly: boolean; quizKey: string }) {
  const go = useNav(s => s.go), push = useToasts(s => s.push);
  const meta = WEEKLY_TESTS[0];
  const questions: Question[] = useMemo(() => weekly ? [...QUIZZES['borders/quiz-basics'], ...QUIZZES['html-formatting/quiz-formatting-first']].slice(0, meta.questions) : QUIZZES[quizKey], [weekly, quizKey, meta.questions]);
  const at = findStep(quizKey);
  const title = weekly ? meta.title : at?.step.title ?? 'Mavzu testi';
  // Weekly tests resume where the student stopped (the first answers are already saved).
  const [answers, setAnswers] = useState<(number | null)[]>(() => questions.map((_, i) => weekly && i < meta.answered ? (i % 3 === 0 ? questions[i].answer : (questions[i].answer + 1) % questions[i].options.length) : null));
  const [revealed, setRevealed] = useState<boolean[]>(() => questions.map(() => false));
  const [i, setI] = useState(weekly ? meta.answered : 0);
  const [finished, setFinished] = useState(false), [confirm, setConfirm] = useState(false);
  const q = questions[i], picked = answers[i], shown = revealed[i];
  const unanswered = answers.filter(a => a === null).length;
  const correct = answers.filter((a, k) => a === questions[k].answer).length;

  const pick = useCallback((n: number) => { if (finished || (!weekly && revealed[i])) return; setAnswers(a => a.map((x, k) => k === i ? n : x)); }, [finished, weekly, revealed, i]);
  const reveal = () => { if (picked === null) return; setRevealed(r => r.map((x, k) => k === i ? true : x)); };
  const nextQ = () => setI(n => Math.min(questions.length - 1, n + 1));
  const prevQ = () => setI(n => Math.max(0, n - 1));
  const finish = () => { setConfirm(false); setFinished(true); push({ kind: 'success', title: weekly ? 'Test topshirildi' : 'Test yakunlandi', body: `${correct}/${questions.length} to‘g‘ri javob.` }); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input,textarea,[role=dialog]') || finished) return;
      const n = '12345'.indexOf(e.key) >= 0 ? '12345'.indexOf(e.key) : 'abcde'.indexOf(e.key.toLowerCase());
      if (n >= 0 && n < q.options.length && !e.ctrlKey && !e.metaKey) { e.preventDefault(); pick(n); }
      else if (e.key === 'ArrowRight') nextQ(); else if (e.key === 'ArrowLeft') prevQ();
      else if (e.key === 'Enter') { e.preventDefault(); if (!weekly && picked !== null && !shown) reveal(); else if (i < questions.length - 1) nextQ(); else if (weekly) setConfirm(true); else finish(); }
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  });

  const state = (k: number) => {
    if (finished || (!weekly && revealed[k])) return answers[k] === questions[k].answer ? 'ok' : answers[k] === null ? 'skip' : 'bad';
    return answers[k] === null ? 'empty' : 'done';
  };

  return (
    <div className="flex min-h-0 flex-1 justify-center overflow-auto p-[var(--win-gap)]">
      <div className="grid w-full max-w-6xl gap-[var(--win-gap)] lg:grid-cols-[17rem_1fr]">
        <Window title={weekly ? '~/haftalik-test' : '~/mavzu-testi'} kanji={weekly ? '試' : '問'} icon={<ListChecks />} bodyClassName="flex flex-col gap-4 p-4" className="lg:self-start">
          <div>
            <span className={'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[0.68rem] ' + (weekly ? 'bg-warn/15 text-warn' : 'bg-accent2/15 text-accent2')}>{weekly ? <><Clock size={11} />HAFTALIK TEST</> : <><ListChecks size={11} />MAVZU TESTI</>}</span>
            <h1 className="mt-2 text-[1.05rem] leading-snug font-semibold">{title}</h1>
            <p className="mt-1 text-[0.78rem] text-muted">{weekly ? 'Natija test topshirilgandan keyin ko‘rsatiladi. Bir necha marta topshirish mumkin.' : 'Barcha javoblar to‘g‘ri bo‘lsa, mavzu testi o‘tilgan hisoblanadi.'}</p>
          </div>
          {weekly && <div className="flex items-center justify-between rounded-lg border hair px-3 py-2 text-[0.78rem]"><span className="text-muted">Muddat</span><span className="font-mono">{meta.due}</span></div>}
          <div>
            <div className="mb-1.5 flex justify-between font-mono text-[0.7rem] text-muted"><span>Javob berilgan</span><span className="tabular">{questions.length - unanswered}/{questions.length}</span></div>
            <div className="grid grid-cols-5 gap-1.5" role="list" aria-label="Savollar">
              {questions.map((_, k) => {
                const s = state(k);
                return (
                  <button key={k} role="listitem" onClick={() => setI(k)} aria-current={k === i ? 'true' : undefined} aria-label={`${k + 1}-savol${s === 'empty' ? ', javobsiz' : ''}`}
                    className={'relative grid h-9 place-items-center rounded-md border font-mono text-[0.8rem] transition-all ' + (k === i ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface ' : '') +
                      (s === 'ok' ? 'border-ok/50 bg-ok/15 text-ok' : s === 'bad' ? 'border-bad/50 bg-bad/15 text-bad' : s === 'done' ? 'border-accent/45 bg-accent/15 text-ink' : s === 'skip' ? 'border-bad/40 border-dashed text-bad' : 'hair text-muted hover:border-line-strong')}>
                    {k + 1}
                    {s === 'empty' && weekly && <span className="absolute -top-1 -right-1 size-2 rounded-full bg-warn" />}
                  </button>
                );
              })}
            </div>
          </div>
          {weekly && unanswered > 0 && !finished && <p className="flex items-start gap-2 rounded-lg bg-warn/10 px-3 py-2 text-[0.78rem] text-warn"><Flag size={14} className="mt-0.5 shrink-0" />{unanswered} ta savol javobsiz. Test hali topshirilmagan.</p>}
          <div className="hidden flex-wrap gap-x-3 gap-y-1 border-t hair pt-3 text-[0.7rem] text-faint lg:flex"><span><Kbd>1</Kbd>–<Kbd>4</Kbd> tanlash</span><span><Kbd>←</Kbd><Kbd>→</Kbd> savollar</span><span><Kbd>Enter</Kbd> {weekly ? 'keyingi' : 'tekshirish'}</span></div>
        </Window>

        {finished ? <Results weekly={weekly} questions={questions} answers={answers} correct={correct} onRetry={() => { setAnswers(questions.map(() => null)); setRevealed(questions.map(() => false)); setFinished(false); setI(0); }} onBack={() => go('explorer', 'css')} />
          : (
            <Window title={`${i + 1}/${questions.length}-savol`} icon={<CircleAlert />} bodyClassName="flex flex-col" className="min-h-[32rem] lg:self-start" active>
              <div className="h-1 bg-line"><motion.div className="h-full bg-accent" animate={{ width: `${((questions.length - unanswered) / questions.length) * 100}%` }} transition={{ duration: 0.4 }} /></div>
              <AnimatePresence mode="wait">
                <motion.div key={i} className="flex min-h-[30rem] flex-1 flex-col px-[clamp(1.25rem,4vw,3.5rem)] py-8" initial={{ opacity: 0, x: 18 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -18 }} transition={{ duration: 0.22 }}>
                  <p className="font-mono text-[0.72rem] tracking-widest text-faint uppercase">Savol {i + 1}</p>
                  <h2 className={'mt-2 text-[clamp(1.2rem,2vw,1.55rem)] leading-snug font-semibold ' + code} dangerouslySetInnerHTML={{ __html: md(q.q) }} />
                  {q.code && <pre className="mt-4 overflow-auto rounded-lg border hair p-4 font-mono text-[0.88rem] leading-relaxed" style={{ background: 'var(--ed-bg)', color: 'var(--ed-fg)' }}>{q.code}</pre>}
                  <div className="mt-6 grid gap-2.5" role="radiogroup" aria-label="Javob variantlari">
                    {q.options.map((o, n) => {
                      const sel = picked === n, isAns = q.answer === n;
                      const tone = shown ? (isAns ? 'border-ok bg-ok/12' : sel ? 'border-bad bg-bad/12' : 'hair opacity-60') : sel ? 'border-accent bg-accent/12 shadow-[0_0_0_3px_color-mix(in_oklab,var(--c-accent)_20%,transparent)]' : 'hair hover:border-line-strong hover:bg-ink/4';
                      return (
                        <motion.button key={n} role="radio" aria-checked={sel} onClick={() => pick(n)} whileTap={{ scale: 0.99 }}
                          className={'group flex items-center gap-4 rounded-xl border px-4 py-3.5 text-left transition-colors ' + tone}>
                          <span className={'grid size-8 shrink-0 place-items-center rounded-lg border font-mono text-[0.85rem] font-semibold transition-colors ' + (shown && isAns ? 'border-ok bg-ok text-surface' : shown && sel ? 'border-bad bg-bad text-surface' : sel ? 'border-accent bg-accent text-accent-ink' : 'hair text-muted group-hover:text-ink')}>
                            {shown && isAns ? <Check size={16} strokeWidth={3} /> : shown && sel ? <X size={16} strokeWidth={3} /> : LETTERS[n]}
                          </span>
                          <span className={'text-[0.98rem] ' + code} dangerouslySetInnerHTML={{ __html: md(o) }} />
                        </motion.button>
                      );
                    })}
                  </div>
                  <AnimatePresence>
                    {shown && (
                      <motion.div className={'mt-5 rounded-xl border p-4 ' + (picked === q.answer ? 'border-ok/40 bg-ok/8' : 'border-bad/40 bg-bad/8')} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                        <p className={'font-semibold ' + (picked === q.answer ? 'text-ok' : 'text-bad')}>{picked === q.answer ? 'To‘g‘ri!' : 'Noto‘g‘ri'}</p>
                        <p className={'mt-1 text-[0.9rem] text-muted ' + code} dangerouslySetInnerHTML={{ __html: md(q.why) }} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                  <div className="mt-auto flex items-center gap-2 pt-8">
                    <button className="btn" onClick={prevQ} disabled={i === 0}><ArrowLeft size={15} />Oldingi</button>
                    <span className="flex-1" />
                    {weekly ? <>
                      {i < questions.length - 1 && <button className="btn" onClick={nextQ}>Keyingi<ArrowRight size={15} /></button>}
                      <button className="btn" data-variant={i === questions.length - 1 ? 'primary' : undefined} onClick={() => setConfirm(true)}><Flag size={15} />Yakunlash</button>
                    </> : !shown ? <button className="btn" data-variant="primary" onClick={reveal} disabled={picked === null}>Tekshirish</button>
                      : i < questions.length - 1 ? <button className="btn" data-variant="primary" onClick={nextQ}>Keyingi savol<ArrowRight size={15} /></button>
                        : <button className="btn" data-variant="primary" onClick={finish}>Natijani ko‘rish</button>}
                  </div>
                </motion.div>
              </AnimatePresence>
            </Window>
          )}
      </div>
      <Dialog open={confirm} onClose={() => setConfirm(false)} title="Testni topshirasizmi?" kanji="終"
        footer={<><button className="btn" onClick={() => setConfirm(false)}>Davom etish</button><button className="btn" data-variant="primary" onClick={finish}>Topshirish</button></>}>
        {unanswered > 0
          ? <p className="flex gap-2 text-sm text-warn"><Flag size={16} className="mt-0.5 shrink-0" /><span><b>{unanswered} ta savol javobsiz qoldi.</b> Topshirilgandan keyin javoblarni o‘zgartirib bo‘lmaydi.</span></p>
          : <p className="text-sm text-muted">Barcha savollarga javob berdingiz. Topshirilgandan keyin javoblarni o‘zgartirib bo‘lmaydi.</p>}
      </Dialog>
    </div>
  );
}

function Results({ weekly, questions, answers, correct, onRetry, onBack }: { weekly: boolean; questions: Question[]; answers: (number | null)[]; correct: number; onRetry: () => void; onBack: () => void }) {
  const ratio = correct / questions.length, passed = correct === questions.length;
  return (
    <Window title="~/natija" kanji={passed ? '合' : '果'} icon={<Check />} bodyClassName="p-6 overflow-auto" active>
      <div className="flex flex-wrap items-center gap-6">
        <Ring value={ratio} size={120} stroke={9} color={ratio >= 0.8 ? 'var(--c-success)' : ratio >= 0.5 ? 'var(--c-warning)' : 'var(--c-danger)'} label={`${correct} ta to‘g‘ri, jami ${questions.length}`}>
          <span><span className="block font-display text-[2rem] leading-none font-semibold tabular">{correct}</span><span className="font-mono text-[0.72rem] text-muted">/{questions.length}</span></span>
        </Ring>
        <div className="min-w-0 flex-1">
          <h2 className="text-[1.4rem] font-semibold">{weekly ? 'Natija muvaffaqiyatli saqlandi' : passed ? 'Mavzu testi o‘tildi!' : 'Yana bir urinib ko‘ring'}</h2>
          <p className="mt-1 text-muted">{weekly ? `Natija foizda: ${Math.round(ratio * 100)}%. Haftalik reytingda tanlangan urinish (birinchi, eng yaxshi yoki oxirgi) hisobga olinadi.` : passed ? 'Barcha javoblar to‘g‘ri — mavzu testi bajarilgan deb belgilandi.' : 'Mavzu testi barcha javoblar to‘g‘ri bo‘lganda o‘tilgan hisoblanadi.'}</p>
          {weekly && <div className="mt-3 flex flex-wrap gap-2 text-[0.78rem]">{[['Chegaralar', questions.slice(0, 5)], ['HTML formatlash', questions.slice(5)]].map(([name, qs]) => { const list = qs as Question[]; const off = name === 'Chegaralar' ? 0 : 5; const c = list.filter((q, k) => answers[k + off] === q.answer).length; return <span key={name as string} className="rounded-md border hair px-2.5 py-1">{name as string}: <b className="font-mono tabular">{c}/{list.length}</b></span>; })}</div>}
          <div className="mt-4 flex gap-2">{weekly && <button className="btn" data-variant="primary" onClick={onRetry}><RotateCcw size={15} />Qayta topshirish</button>}{!weekly && !passed && <button className="btn" data-variant="primary" onClick={onRetry}><RotateCcw size={15} />Qayta topshirish</button>}<button className="btn" onClick={onBack}>Kurslarga qaytish</button></div>
        </div>
      </div>
      <ol className="mt-6 space-y-2">
        {questions.map((q, k) => {
          const ok = answers[k] === q.answer;
          return (
            <motion.li key={k} className={'rounded-lg border p-3 ' + (ok ? 'border-ok/30' : 'border-bad/30')} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + k * 0.04 }}>
              <div className="flex items-start gap-3">
                <span className={'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ' + (ok ? 'bg-ok text-surface' : 'bg-bad text-surface')}>{ok ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>
                <div className="min-w-0 text-[0.88rem]">
                  <p className={code} dangerouslySetInnerHTML={{ __html: md(`${k + 1}. ${q.q}`) }} />
                  <p className="mt-1 text-[0.8rem] text-muted">Sizning javobingiz: <span className={ok ? 'text-ok' : 'text-bad'} dangerouslySetInnerHTML={{ __html: answers[k] === null ? 'javob berilmagan' : md(q.options[answers[k]!]) }} />{!ok && <> · To‘g‘ri: <span className="text-ok" dangerouslySetInnerHTML={{ __html: md(q.options[q.answer]) }} /></>}</p>
                </div>
              </div>
            </motion.li>
          );
        })}
      </ol>
    </Window>
  );
}
