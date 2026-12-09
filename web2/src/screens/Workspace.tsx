import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Circle, CircleCheck, Diamond, Eye, Focus, Lightbulb, Maximize2, Minimize2, Monitor, PanelLeftClose, PanelLeftOpen, Play, RefreshCw, RotateCcw, Smartphone, Tablet, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CodeEditor, type EditorApi } from '../components/CodeEditor';
import { SYNC } from '../components/SyncBadge';
import { Dialog, Ring, Window } from '../components/ui';
import { COURSES, SAMPLES, findStep, topicSteps, type Sample } from '../data/curriculum';
import { RESUME_KEY, done as initialDone } from '../data/mock';
import { useNav, useSync, useToasts, useUi } from '../state/stores';

// ---------------------------------------------------------------- helpers
const md = (s: string) => s.replace(/`([^`]+)`/g, '<code>$1</code>');
const prose = '[&_code]:rounded [&_code]:bg-surface-alt [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.84em] [&_code]:text-gold [&_p]:my-2 [&_strong]:text-ink [&_strong]:font-semibold';
const PREVIEW_BASE = 'html{background:#f7f5ee;color:#1f2430;font:16px/1.5 system-ui,sans-serif}body{margin:0;padding:24px}';
const solutionOf = (s: Sample) => {
  const by = new Map<string, string[]>();
  for (const c of s.checks) { const [sel, a, b, d] = c; const [prop, val] = a === 'same' ? [b, d] : [a, b]; by.set(sel, [...(by.get(sel) ?? []), `  ${prop}: ${val};`]); }
  return [...by].map(([sel, l]) => `${sel} {\n${l.join('\n')}\n}`).join('\n\n');
};

/** Compares the student's computed style with a probe element given the expected declaration. */
function runChecks(doc: Document, s: Sample) {
  return s.checks.map(c => {
    const [sel, a, b, d] = c; const [prop, val] = a === 'same' ? [b, d] : [a, b];
    const el = doc.querySelector(sel) as HTMLElement | null;
    if (!el || !el.parentElement) return false;
    const probe = doc.createElement(el.tagName); probe.className = el.className; probe.style.setProperty(prop, val);
    el.parentElement.appendChild(probe);
    const view = doc.defaultView!;
    const ok = view.getComputedStyle(el).getPropertyValue(prop) === view.getComputedStyle(probe).getPropertyValue(prop);
    probe.remove();
    return ok;
  });
}

function useNarrow() {
  const q = '(max-width: 899px)';
  const [n, setN] = useState(() => matchMedia(q).matches);
  useEffect(() => { const m = matchMedia(q), f = () => setN(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return n;
}

// ---------------------------------------------------------------- resizable splitter
function Splitter({ axis, onMove, label, value }: { axis: 'x' | 'y'; onMove: (clientPos: number | null, delta?: number) => void; label: string; value: number }) {
  const [drag, setDrag] = useState(false);
  return (
    <div role="separator" aria-orientation={axis === 'x' ? 'vertical' : 'horizontal'} aria-label={label} aria-valuenow={Math.round(value)} tabIndex={0}
      className={'group relative z-10 flex shrink-0 items-center justify-center outline-none ' + (axis === 'x' ? 'w-[var(--ws-gap)] cursor-col-resize' : 'h-[var(--ws-gap)] cursor-row-resize')}
      onPointerDown={e => { (e.target as HTMLElement).setPointerCapture(e.pointerId); setDrag(true); document.body.style.userSelect = 'none'; }}
      onPointerMove={e => drag && onMove(axis === 'x' ? e.clientX : e.clientY)}
      onPointerUp={() => { setDrag(false); document.body.style.userSelect = ''; }}
      onKeyDown={e => { const k = axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']; const i = k.indexOf(e.key); if (i >= 0) { e.preventDefault(); onMove(null, i ? 2 : -2); } }}>
      <span className={'rounded-full bg-line-strong transition-all group-hover:bg-accent group-focus-visible:bg-accent ' + (drag ? '!bg-accent ' : '') + (axis === 'x' ? 'h-10 w-[3px]' : 'h-[3px] w-10')} />
    </div>
  );
}

// ---------------------------------------------------------------- course navigation
function CourseNav({ current, open, setOpen }: { current: string; open: boolean; setOpen: (v: boolean) => void }) {
  const go = useNav(s => s.go);
  const at = findStep(current)!;
  const [courseId, setCourse] = useState(at.course.id);
  const [expanded, setExpanded] = useState(at.topic.id);
  const c = COURSES.find(x => x.id === courseId)!;
  if (!open) return (
    <Window calm title="" bodyClassName="flex flex-col items-center gap-2 py-2" className="w-12 shrink-0 [&>header]:hidden">
      <button className="btn" data-variant="ghost" data-size="icon" onClick={() => setOpen(true)} aria-label="Kurs menyusini ochish"><PanelLeftOpen size={16} /></button>
      <div className="mt-1 flex min-h-0 flex-col items-center gap-1.5 overflow-auto">
        {at.course.topics.map(t => { const s = topicSteps(t); const d = s.filter(x => initialDone.has(x.key)).length; return (
          <button key={t.id} title={t.title} onClick={() => { setOpen(true); setExpanded(t.id); }} className={'rounded-full ' + (t.id === at.topic.id ? 'ring-2 ring-accent ring-offset-2 ring-offset-surface' : '')}>
            <Ring value={d / s.length} size={22} stroke={3} label={t.title} color={d === s.length ? 'var(--c-success)' : 'var(--c-accent)'} />
          </button>); })}
      </div>
    </Window>
  );
  return (
    <Window calm title={'~/' + c.id + '-kursi'} icon={<Eye />} className="w-[17rem] shrink-0" bodyClassName="flex flex-col min-h-0"
      actions={<button className="btn" data-variant="ghost" data-size="sm" onClick={() => setOpen(false)} aria-label="Kurs menyusini yig‘ish"><PanelLeftClose size={15} /></button>}>
      <div className="p-2.5"><div className="seg w-full">{COURSES.map(x => <button key={x.id} className="flex-1" aria-pressed={x.id === courseId} onClick={() => setCourse(x.id)}>{x.title}</button>)}</div></div>
      <nav className="min-h-0 flex-1 overflow-auto px-1.5 pb-2" aria-label="Mavzular va mashqlar">
        {c.topics.map(t => {
          const steps = topicSteps(t); const d = steps.filter(x => initialDone.has(x.key)).length; const isOpen = expanded === t.id;
          return (
            <div key={t.id}>
              <button onClick={() => setExpanded(isOpen ? '' : t.id)} aria-expanded={isOpen} className={'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[0.82rem] hover:bg-ink/6 ' + (t.id === at.topic.id ? 'text-ink' : 'text-muted')}>
                <ChevronDown size={13} className={'shrink-0 transition-transform ' + (isOpen ? '' : '-rotate-90')} />
                <span className="min-w-0 flex-1 truncate">{t.title}</span>
                {t.isNew && <span className="rounded bg-gold/15 px-1 font-mono text-[0.6rem] text-gold">yangi</span>}
                <span className={'font-mono text-[0.68rem] tabular ' + (d === steps.length ? 'text-ok' : 'text-faint')}>{d}/{steps.length}</span>
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.ul className="overflow-hidden" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.22 }}>
                    {steps.map(s => {
                      const isCur = s.key === current, isDone = initialDone.has(s.key);
                      return (
                        <li key={s.key}>
                          <button onClick={() => go(s.kind === 'quiz' ? 'quiz' : 'workspace', s.key)} aria-current={isCur ? 'step' : undefined}
                            className={'relative flex w-full items-center gap-2 rounded-md py-1 pr-2 pl-7 text-left text-[0.78rem] ' + (isCur ? 'bg-accent/14 text-ink' : 'text-muted hover:bg-ink/5 hover:text-ink')}>
                            {isCur && <span className="absolute top-1 bottom-1 left-[13px] w-[2px] rounded bg-accent" />}
                            {s.kind === 'quiz' ? <Diamond size={11} className={isDone ? 'fill-ok text-ok' : 'text-accent2'} /> : isDone ? <CircleCheck size={12} className="text-ok" /> : <Circle size={12} className={isCur ? 'text-accent' : 'text-faint'} />}
                            <span className="truncate">{s.title}</span>
                          </button>
                        </li>
                      );
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>
    </Window>
  );
}

// ---------------------------------------------------------------- screen
export default function Workspace() {
  const arg = useNav(s => s.arg), go = useNav(s => s.go);
  const key = arg && findStep(arg) ? arg : RESUME_KEY;
  const at = findStep(key)!;
  useEffect(() => { if (at.step.kind === 'quiz') go('quiz', key); }, [at, go, key]);
  return <Bench key={key} stepKey={key} />;
}

function Bench({ stepKey }: { stepKey: string }) {
  const go = useNav(s => s.go);
  const at = findStep(stepKey)!;
  const sample: Sample | undefined = SAMPLES[stepKey];
  const lang = (sample?.editor === 'html' ? 'html' : 'css') as 'css' | 'html';
  const starter = sample ? (lang === 'html' ? sample.html : sample.css) : lang === 'css' ? '/* CSS kodingizni shu yerga yozing. */\n' : '';
  const [code, setCode] = useState(starter);
  const [navOpen, setNavOpen] = useState(() => innerWidth >= 1600);
  const { focus, setFocus } = useUi();
  const [max, setMax] = useState<null | 'editor' | 'preview'>(null);
  const [instrW, setInstrW] = useState(27), [editorW, setEditorW] = useState(38), [previewH, setPreviewH] = useState(64);
  const [results, setResults] = useState<boolean[]>([]);
  const [checked, setChecked] = useState(false);
  const [solved, setSolved] = useState(initialDone.has(stepKey));
  const [cursor, setCursor] = useState([1, 1]);
  const [viewport, setViewport] = useState<'full' | 'tablet' | 'phone'>('full');
  const [dialog, setDialog] = useState<null | 'reset' | 'solution'>(null);
  const [hint, setHint] = useState(false);
  const [loads, setLoads] = useState(0);
  const narrow = useNarrow();
  const [mtab, setMtab] = useState<'task' | 'code' | 'preview' | 'checks'>('task');
  const sync = useSync(), push = useToasts(s => s.push);
  const frame = useRef<HTMLIFrameElement>(null), panes = useRef<HTMLDivElement>(null), right = useRef<HTMLDivElement>(null), editor = useRef<EditorApi | null>(null);
  const steps = at.steps, idx = at.index;
  const prev = steps[idx - 1], next = steps[idx + 1];
  const srcdoc = useMemo(() => `<!doctype html><html><head><style>${PREVIEW_BASE}</style><style id="student"></style></head><body>${sample?.html ?? ''}</body></html>`, [sample]);

  const check = useCallback((announce: boolean) => {
    const doc = frame.current?.contentDocument; if (!doc || !sample || !sample.checks.length) return;
    const r = runChecks(doc, sample); setResults(r); setChecked(true);
    if (r.length && r.every(Boolean) && !solved) {
      setSolved(true); sync.edit();
      push({ kind: 'success', title: 'Mashq bajarildi', body: `“${at.step.title}” — barcha tekshiruvlar o‘tdi.` });
    } else if (announce && !r.every(Boolean)) push({ kind: 'info', title: `${r.filter(Boolean).length}/${r.length} tekshiruv o‘tdi`, body: 'Qizil belgili talablarni ko‘rib chiqing.' });
  }, [sample, solved, sync, push, at.step.title]);

  // Live preview: CSS edits patch the style element in place (no reload, no flicker).
  useEffect(() => {
    const t = setTimeout(() => {
      const doc = frame.current?.contentDocument; if (!doc?.body) return;
      if (lang === 'css') { const s = doc.getElementById('student'); if (s) s.textContent = code; } else doc.body.innerHTML = code;
      check(false);
    }, 180);
    return () => clearTimeout(t);
  }, [code, lang, check, loads]);

  const onChange = (v: string) => { setCode(v); sync.edit(); };
  const drag = (setter: (n: number) => void, ref: React.RefObject<HTMLDivElement | null>, axis: 'x' | 'y', offset: () => number, min: number, maxv: number, cur: number) => (pos: number | null, delta?: number) => {
    const box = ref.current?.getBoundingClientRect(); if (!box) return;
    const v = pos === null ? cur + (delta ?? 0) : ((axis === 'x' ? pos - box.left : pos - box.top) / (axis === 'x' ? box.width : box.height)) * 100 - offset();
    setter(Math.max(min, Math.min(maxv, v)));
  };
  const s = SYNC[sync.status];
  const passed = results.filter(Boolean).length;
  const showInstr = narrow || (!focus && !max), showEditor = narrow || max !== 'preview', showRight = narrow || max !== 'editor';
  const paneCls = (id: typeof mtab) => 'absolute inset-0 ' + (mtab === id ? '' : 'invisible pointer-events-none');

  const pane = (id: 'editor' | 'preview') => (
    <button className="btn" data-variant="ghost" data-size="sm" onClick={() => setMax(max === id ? null : id)} aria-label={max === id ? 'Oynani kichraytirish' : 'Oynani to‘liq ekranga yoyish'}>{max === id ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</button>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-[var(--ws-gap)] p-[var(--ws-gap)] [--ws-gap:8px]">
      {narrow && (
        <div className="seg w-full" role="tablist" aria-label="Ish maydoni bo‘limlari">
          {([['task', 'Vazifa'], ['code', 'Kod'], ['preview', 'Natija'], ['checks', 'Tekshiruv']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={mtab === k} aria-pressed={mtab === k} className="flex-1" onClick={() => setMtab(k)}>{l}{k === 'checks' && sample?.checks.length ? <span className={'ml-1 font-mono ' + (checked && passed === results.length ? 'text-ok' : 'text-faint')}>{checked ? passed : 0}/{sample.checks.length}</span> : null}</button>)}
        </div>
      )}
      <div className="flex min-h-0 flex-1 gap-[var(--ws-gap)]">
        {!focus && !max && !narrow && <CourseNav current={stepKey} open={navOpen} setOpen={setNavOpen} />}
        <div ref={panes} className={narrow ? "relative min-w-0 flex-1" : "flex min-w-0 flex-1"}>
          {showInstr && <>
            <Window calm title={`${at.topic.title} · ${idx + 1}/${steps.length}`} kanji="課" icon={<Lightbulb />} style={narrow ? undefined : { width: instrW + '%' }} className={narrow ? paneCls('task') : 'min-w-[15rem] shrink-0'} bodyClassName="flex min-h-0 flex-col">
              <div className="min-h-0 flex-1 overflow-auto px-5 py-4">
                <div className="flex items-start gap-3">
                  <h1 className="flex-1 text-[1.3rem] leading-tight font-semibold">{at.step.title}</h1>
                  {solved && <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex shrink-0 items-center gap-1 rounded-full bg-ok/15 px-2 py-0.5 text-[0.72rem] font-medium text-ok"><Check size={12} />Bajarildi</motion.span>}
                </div>
                {sample ? <>
                  <div className={'mt-2 text-[0.92rem] leading-relaxed text-muted ' + prose} dangerouslySetInnerHTML={{ __html: md(sample.learn) }} />
                  {sample.example && <pre className="mt-3 overflow-auto rounded-lg border hair p-3 font-mono text-[0.8rem]" style={{ background: 'var(--ed-bg)', color: 'var(--ed-fg)' }}>{sample.example}</pre>}
                  <div className="mt-4 rounded-lg border border-accent/35 bg-accent/8 p-3.5">
                    <p className="font-mono text-[0.68rem] tracking-widest text-accent uppercase">Vazifa</p>
                    <div className={'mt-1 text-[0.92rem] leading-relaxed ' + prose} dangerouslySetInnerHTML={{ __html: md(sample.task) }} />
                  </div>
                  <button className="mt-3 flex items-center gap-1.5 text-[0.82rem] text-muted hover:text-ink" onClick={() => setHint(h => !h)} aria-expanded={hint}><ChevronRight size={14} className={'transition-transform ' + (hint ? 'rotate-90' : '')} />Maslahat</button>
                  <AnimatePresence>{hint && <motion.p className="mt-1.5 overflow-hidden pl-5 text-[0.85rem] text-muted italic" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>{sample.hint}</motion.p>}</AnimatePresence>
                </> : (
                  <div className="mt-3 rounded-lg border border-dashed border-line-strong p-4 text-[0.88rem] text-muted">
                    Prototipda faqat namunaviy mashqlar matni bilan ochiladi. Integratsiyadan keyin bu yerda haqiqiy mashq matni va tekshiruvlari bo‘ladi.
                    <button className="btn mt-3" data-size="sm" onClick={() => go('workspace', RESUME_KEY)}>Namunaviy mashqni ochish</button>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2 border-t hair p-2.5">
                <button className="btn" data-size="sm" disabled={!prev} onClick={() => prev && go(prev.kind === 'quiz' ? 'quiz' : 'workspace', prev.key)} aria-label="Oldingi mashq"><ChevronLeft size={15} /></button>
                <div className="flex min-w-0 flex-1 justify-center gap-[3px]" aria-hidden="true">{steps.map((x, i) => <span key={x.key} className={'h-1.5 min-w-0 flex-1 rounded-full ' + (i === idx ? 'bg-accent' : initialDone.has(x.key) || (i === idx && solved) ? 'bg-ok/70' : 'bg-line')} />)}</div>
                <button className="btn" data-size="sm" data-variant={solved ? 'primary' : undefined} disabled={!next} onClick={() => next && go(next.kind === 'quiz' ? 'quiz' : 'workspace', next.key)}>Keyingi<ChevronRight size={15} /></button>
              </div>
            </Window>
            {!narrow && <Splitter axis="x" label="Ko‘rsatma kengligi" value={instrW} onMove={drag(setInstrW, panes, 'x', () => 0, 18, 45, instrW)} />}
          </>}
          {showEditor && (
            <Window calm title={lang === 'css' ? 'style.css' : 'index.html'} icon={<Play />} className={narrow ? paneCls('code') : max === 'editor' ? 'min-w-0 flex-1' : 'min-w-[16rem] shrink-0'} style={narrow || max || !showRight ? undefined : { width: (showInstr ? editorW : editorW + instrW / 2) + '%' }} bodyClassName="flex min-h-0 flex-col"
              actions={<>
                <button className="btn" data-variant="ghost" data-size="sm" onClick={() => setDialog('reset')} title="Boshlang‘ich kodga qaytarish"><RotateCcw size={14} /><span className="hidden 2xl:inline">Qaytarish</span></button>
                {sample?.checks.length ? <button className="btn" data-variant="ghost" data-size="sm" onClick={() => setDialog('solution')} title="Namuna yechim"><Lightbulb size={14} /><span className="hidden 2xl:inline">Yechim</span></button> : null}
                {pane('editor')}
              </>}>
              <div className="min-h-0 flex-1"><CodeEditor value={starter} lang={lang} onChange={onChange} onCursor={(l, c) => setCursor([l, c])} onRun={() => check(true)} apiRef={editor} label={`${at.step.title} — kod muharriri`} /></div>
            </Window>
          )}
          {showEditor && showRight && !narrow && <Splitter axis="x" label="Muharrir kengligi" value={editorW} onMove={drag(setEditorW, panes, 'x', () => (showInstr ? instrW : 0), 22, 70, editorW)} />}
          {showRight && (
            <div ref={right} className={narrow ? "contents" : "flex min-w-[14rem] flex-1 flex-col"}>
              <Window calm title="ko‘rinish — jonli" icon={<Eye />} style={narrow ? undefined : { height: max === 'preview' ? '100%' : previewH + '%' }} className={narrow ? paneCls('preview') : 'shrink-0'} bodyClassName="flex min-h-0 flex-col"
                actions={<>
                  <div className="seg hidden lg:inline-flex">{([['full', Monitor, 'To‘liq kenglik'], ['tablet', Tablet, 'Planshet, 768px'], ['phone', Smartphone, 'Telefon, 375px']] as const).map(([k, I, l]) => <button key={k} aria-pressed={viewport === k} onClick={() => setViewport(k)} aria-label={l} title={l} className="!px-1.5"><I size={13} /></button>)}</div>
                  <button className="btn" data-variant="ghost" data-size="sm" onClick={() => { frame.current?.contentWindow?.location.reload(); }} aria-label="Ko‘rinishni yangilash"><RefreshCw size={14} /></button>
                  {pane('preview')}
                </>}>
                <div className="flex min-h-0 flex-1 justify-center overflow-auto rounded-b-[var(--win-radius)] bg-[#e9e6dc]">
                  <iframe ref={frame} title="Natija ko‘rinishi" sandbox="allow-same-origin" srcDoc={srcdoc} onLoad={() => setLoads(n => n + 1)}
                    className="h-full shrink-0 border-0 bg-[#f7f5ee] transition-[width] duration-300" style={{ width: viewport === 'full' ? '100%' : viewport === 'tablet' ? 768 : 375 }} />
                </div>
              </Window>
              {max !== 'preview' && <>
                {!narrow && <Splitter axis="y" label="Ko‘rinish balandligi" value={previewH} onMove={drag(setPreviewH, right, 'y', () => 0, 25, 85, previewH)} />}
                <Window calm title="tekshiruv" icon={<Check />} className={narrow ? paneCls('checks') : "min-h-0 flex-1"} bodyClassName="flex min-h-0 flex-col"
                  actions={<button className="btn" data-size="sm" data-variant="primary" onClick={() => check(true)}><Play size={13} />Tekshirish <span className="hidden font-mono text-[0.68rem] opacity-70 xl:inline">Ctrl+↵</span></button>}>
                  <ul className="min-h-0 flex-1 space-y-1 overflow-auto p-2.5" aria-live="polite">
                    {(sample?.checks.length ? sample.tests : sample?.tests ?? []).map((label, i) => {
                      const state = !sample?.checks.length ? 'na' : !checked ? 'wait' : results[i] ? 'ok' : 'bad';
                      return (
                        <motion.li key={i} layout className={'flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[0.82rem] ' + (state === 'ok' ? 'bg-ok/10' : state === 'bad' ? 'bg-bad/10' : 'bg-ink/4')}>
                          <span className={'grid size-5 shrink-0 place-items-center rounded-full ' + (state === 'ok' ? 'bg-ok text-surface' : state === 'bad' ? 'bg-bad/20 text-bad' : 'bg-line text-faint')}>{state === 'ok' ? <Check size={12} strokeWidth={3} /> : state === 'bad' ? <X size={12} strokeWidth={3} /> : <Circle size={8} />}</span>
                          <span className={'min-w-0 flex-1 font-mono ' + (state === 'ok' ? 'text-ink' : 'text-muted')}>{label}</span>
                          {state === 'na' && <span className="text-[0.7rem] text-faint">integratsiyada</span>}
                        </motion.li>
                      );
                    })}
                    {!sample && <li className="px-2 text-[0.82rem] text-faint">Tekshiruvlar integratsiyadan keyin ulanadi.</li>}
                  </ul>
                </Window>
              </>}
            </div>
          )}
        </div>
      </div>
      {/* tmux/vim-style status line: always visible, including in focus mode */}
      <footer className="flex h-7 shrink-0 items-center overflow-hidden rounded-md font-mono text-[0.72rem]" style={{ background: 'color-mix(in oklab, var(--c-surface) 96%, transparent)', boxShadow: 'inset 0 0 0 1px var(--c-line)' }}>
        <span className="flex h-full items-center bg-accent px-3 font-semibold text-accent-ink">{focus ? 'DIQQAT' : 'KOD'}</span>
        <span className="truncate px-3 text-muted">{at.course.title} › {at.topic.title} › <span className="text-ink">{at.step.title}</span></span>
        <span className="ml-auto hidden px-3 text-faint md:inline">Ln {cursor[0]}, Col {cursor[1]}</span>
        <span className="hidden px-3 text-faint sm:inline">{lang.toUpperCase()} · UTF-8</span>
        {sample?.checks.length ? <span className={'hidden px-3 sm:inline ' + (checked && passed === results.length ? 'text-ok' : 'text-muted')}>✓ {checked ? passed : 0}/{sample.checks.length}</span> : null}
        <span className={'flex h-full items-center gap-1.5 border-l hair px-3 ' + s.tone} title={s.detail} aria-live="polite"><s.Icon size={13} className={sync.status === 'saving' ? 'spin' : ''} /><span className="hidden sm:inline">{s.label}</span><span className="sm:hidden">{s.short}</span></span>
        <button className={'flex h-full items-center gap-1.5 border-l hair px-3 hover:bg-ink/8 ' + (focus ? 'text-accent' : 'text-muted')} onClick={() => { setFocus(!focus); setMax(null); }} aria-pressed={focus}><Focus size={13} /><span className="hidden sm:inline">Diqqat rejimi</span></button>
      </footer>

      <Dialog open={dialog === 'reset'} onClose={() => setDialog(null)} title="Boshlang‘ich kodga qaytarilsinmi?" kanji="戻"
        footer={<><button className="btn" onClick={() => setDialog(null)}>Bekor qilish</button><button className="btn" data-variant="primary" onClick={() => { editor.current?.setValue(starter); setDialog(null); push({ kind: 'info', title: 'Kod qaytarildi', body: 'Oldingi kod nusxasi qurilmadagi tiklash ro‘yxatida saqlandi.' }); }}>Qaytarish</button></>}>
        <p className="text-sm text-muted">Muharrirdagi kod mashqning boshlang‘ich holatiga qaytadi. Hozirgi kodingiz o‘chib ketmaydi: u shu mashqning tiklash ro‘yxatida saqlanadi va uni istalgan payt qaytarish mumkin.</p>
      </Dialog>
      <Dialog open={dialog === 'solution'} onClose={() => setDialog(null)} title="Namuna yechim" kanji="解"
        footer={<><button className="btn" onClick={() => setDialog(null)}>Yopish</button><button className="btn" data-variant="primary" onClick={() => { editor.current?.setValue((lang === 'css' ? sample!.css + '\n' : '') + solutionOf(sample!) + '\n'); setDialog(null); }}>Muharrirga qo‘shish</button></>}>
        <p className="mb-3 text-sm text-muted">Avval o‘zingiz urinib ko‘ring: o‘zingiz yozgan kod yaxshiroq eslab qolinadi.</p>
        <pre className="overflow-auto rounded-lg border hair p-3 font-mono text-[0.82rem]" style={{ background: 'var(--ed-bg)', color: 'var(--ed-fg)' }}>{sample ? solutionOf(sample) : ''}</pre>
      </Dialog>
    </div>
  );
}

