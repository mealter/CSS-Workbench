// Step navigation for lessons and quizzes: the classic renderNav() (crumbs, step counter, segment bar grouped by
// section, step menu, previous/next), as links to the same hash routes.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, List } from 'lucide-react';
import { useCoursework } from '../src/legacy/coursework';
import type { Step, Topic } from '../src/legacy/engines';
import { stepHash } from './router';

export const keyOf = (T: Topic, st: Step) => T.id + '/' + st.id;
export const stepName = (st: Step) => (st.questions ? st.title : st.no + '. ' + st.title);
/** Classic nextLabel(). */
export function nextLabel(T: Topic, index: number) {
  const nx = T.steps[index + 1];
  return !nx ? 'Mavzuni yakunlash' : nx.questions ? 'Testga oʻtish' : 'Keyingi dars';
}
/** Classic nextStep(): the next step, or the topic overview after the last one. */
export const nextHash = (T: Topic, index: number) => (index < T.steps.length - 1 ? stepHash(T.id, index + 1) : T.id);

export function StepNav({ topic: T, index, children }: { topic: Topic; index: number; children?: ReactNode }) {
  const { state } = useCoursework();
  const [menu, setMenu] = useState(false);
  const [at, setAt] = useState(T.id + '-' + index);
  if (at !== T.id + '-' + index) { setAt(T.id + '-' + index); setMenu(false); }   // a new step closes the menu
  const menuRef = useRef<HTMLDivElement>(null);
  const isDone = (st: Step) => !!state.done[keyOf(T, st)];
  const st = T.steps[index];
  useEffect(() => {
    if (!menu) return;
    menuRef.current?.querySelector<HTMLElement>('[aria-current]')?.scrollIntoView({ block: 'nearest' });
    const close = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.parentElement?.contains(e.target as Node)) setMenu(false); };
    addEventListener('pointerdown', close); addEventListener('keydown', close);
    return () => { removeEventListener('pointerdown', close); removeEventListener('keydown', close); };
  }, [menu]);
  const groups: Array<{ section: number; items: Array<{ s: Step; i: number }> }> = [];
  T.steps.forEach((s, i) => { if (groups.at(-1)?.section !== s.section) groups.push({ section: s.section!, items: [] }); groups.at(-1)!.items.push({ s, i }); });
  return (
    <nav className="v2-stepnav" aria-label="Qadamlar">
      <div className="flex min-w-0 items-center gap-2 text-small">
        <a href={'#' + T.id} className="truncate text-muted hover:text-ink" id="crumbTopic">{T.title}</a>
        <span className="text-faint" aria-hidden="true">/</span>
        <span className="truncate font-medium" id="crumbLesson">{stepName(st)}</span>
        <span className="ml-1 shrink-0 font-mono text-faint tabular" id="stepCount">{index + 1} / {T.steps.length}</span>
      </div>
      <div className="flex min-w-0 flex-1 items-center gap-1.5">
        {groups.map(g => (
          <span key={g.section} className="v2-seggrp">
            {g.items.map(({ s, i }) => {
              const lbl = (s.questions ? 'Test: ' + s.title : 'Dars ' + s.no + ': ' + s.title) + (isDone(s) ? ', bajarilgan' : '');
              return <a key={s.id} href={'#' + stepHash(T.id, i)} className="v2-seg" data-quiz={s.questions ? '' : undefined} data-done={isDone(s) || undefined}
                aria-current={i === index ? 'step' : undefined} title={stepName(s)} aria-label={lbl} />;
            })}
          </span>
        ))}
      </div>
      <div className="relative flex shrink-0 items-center gap-1.5">
        <button type="button" className="btn" data-variant="ghost" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(m => !m)}><List size={16} /><span className="sr-only">Barcha qadamlar</span></button>
        {menu && (
          <div ref={menuRef} role="menu" className="v2-menu">
            {groups.map(g => (
              <div key={g.section}>
                <div className="v2-menu-sec">{g.section + 1}-boʻlim · {T.sections[g.section].title}</div>
                {g.items.map(({ s, i }) => (
                  <a key={s.id} role="menuitem" href={'#' + stepHash(T.id, i)} onClick={() => setMenu(false)} className="v2-menu-item" data-done={isDone(s) || undefined} aria-current={i === index ? 'true' : undefined}>
                    <span className="v2-menu-num" data-quiz={s.questions ? '' : undefined}>{s.questions ? '?' : s.no}</span><span>{s.title}</span>
                  </a>
                ))}
              </div>
            ))}
          </div>
        )}
        {index > 0 ? <a className="btn" href={'#' + stepHash(T.id, index - 1)} aria-label="Oldingi qadam"><ChevronLeft size={16} /></a> : <button className="btn" disabled aria-label="Oldingi qadam"><ChevronLeft size={16} /></button>}
        {index < T.steps.length - 1 ? <a className="btn" href={'#' + stepHash(T.id, index + 1)} aria-label="Keyingi qadam"><ChevronRight size={16} /></a> : <button className="btn" disabled aria-label="Keyingi qadam"><ChevronRight size={16} /></button>}
        {children}
      </div>
    </nav>
  );
}
