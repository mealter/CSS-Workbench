// Practice lesson workspace: the classic lesson view (renderLessonPane, renderChecks, updateBar, check, the editor,
// setTab/setFile/setMode, reset) with the same rules, on the shared engines:
// - CSS lessons are checked by wbLessonEngine.runTests, HTML lessons by htmlCheck (public/html-engine.js);
// - a pass marks the step done and saves at once (only when it was not done yet), like the classic check();
// - every edit is stored in the coursework state (one save per input), the preview follows 120 ms later;
// - reset needs a second press within 3 s, restores the starting code and removes the saved copy (saved at once).
// The editor is the classic one (textarea over a highlighted copy): no editor library, and typing does not re-render React.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { WandSparkles } from 'lucide-react';
import { coursework, useCoursework } from '../src/legacy/coursework';
import { relayEditorEvents, type Engines, type Step, type Topic } from '../src/legacy/engines';
import { BoxExplorer } from './BoxExplorer';
import { fmt } from './Quiz';
import { go } from './router';
import { keyOf, nextHash, nextLabel } from './StepNav';

type Lesson = Omit<Step, 'tests'> & { html: string; css: string; learn: string; task: string; hint: string; example?: string; checks: unknown[]; tests: Array<[string, unknown]> };
type Result = Array<{ ok: boolean; msg?: string }>;
declare global {
  function htmlCheck(source: string, checks: unknown[]): Result;
  function htmlSetPreview(frame: HTMLIFrameElement, source: string): void;
  function htmlTokens(source: string): Array<{ type: string; name?: string; start: number; end: number }>;
  function htmlFragment(source: string): DocumentFragment;
}
const LE = () => window.wbLessonEngine;
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

export function Workspace({ engines, topic: T, index }: { engines: Engines; topic: Topic; index: number }) {
  const L = T.steps[index] as unknown as Lesson, key = keyOf(T, L), isHtml = L.editor === 'html';
  const { state: store } = useCoursework();
  const done = !!store.done[key];
  const [result, setResult] = useState<Result | null>(null);
  const [stale, setStale] = useState(false);
  const [tab, setTab] = useState<'lesson' | 'code' | 'preview'>('lesson');
  const [file, setFile] = useState<'css' | 'html'>(isHtml ? 'html' : 'css');
  const [mode, setMode] = useState<'you' | 'goal'>('you');
  const [hint, setHint] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState<{ state: 'busy' | 'ok' | 'error'; text?: string } | null>(null);
  // Another lesson opens in the same DOM, like the classic openStep()/openLesson(): no remount (the costly part on slow
  // PCs), only the per-lesson state is reset: result, stale, file, preview mode, tab, hint, reset confirmation.
  const [openKey, setOpenKey] = useState(key);
  if (openKey !== key) {
    setOpenKey(key); setResult(null); setStale(false); setTab('lesson'); setFile(isHtml ? 'html' : 'css'); setMode('you'); setHint(false); setConfirm(false); setNote(null);
  }
  const ta = useRef<HTMLTextAreaElement>(null), hl = useRef<HTMLElement>(null), gut = useRef<HTMLDivElement>(null);
  const hostYou = useRef<HTMLDivElement>(null), frameYou = useRef<HTMLIFrameElement>(null), titlePreview = useRef<HTMLSpanElement>(null);
  const live = useRef({ result, stale }); live.current = { result, stale };
  const lines = useRef(0), previewTimer = useRef(0), resetTimer = useRef(0), leaveOnTab = useRef(false);

  const syncScroll = () => {
    const t = ta.current!;
    hl.current!.style.transform = 'translate(' + -t.scrollLeft + 'px,' + -t.scrollTop + 'px)';
    gut.current!.style.transform = 'translateY(' + -t.scrollTop + 'px)';
  };
  const syncEditor = () => {
    const v = ta.current!.value;
    hl.current!.innerHTML = (isHtml ? LE().hlHTML(v) : LE().hlCSS(v)) + '\n';
    const n = v.split('\n').length;
    if (n !== lines.current) { gut.current!.textContent = Array.from({ length: n }, (_, i) => i + 1).join('\n'); lines.current = n; }
    syncScroll();
  };
  const updatePreview = () => {
    const v = ta.current!.value;
    if (isHtml) {
      htmlSetPreview(frameYou.current!, v);
      if (titlePreview.current) {
        const m = htmlTokens(v), a = m.findIndex(t => t.type === 'open' && t.name === 'title');
        const b = m.findIndex((t, i) => i > a && t.type === 'close' && t.name === 'title');
        titlePreview.current.textContent = 'Brauzer yorlig‘i: ' + (a >= 0 && b >= 0 ? htmlFragment(v.slice(m[a].end, m[b].start)).textContent : '');
      }
    } else LE().renderInto(hostYou.current!, L.html, v);
  };
  const check = () => {
    if (live.current.result && !live.current.stale) return;
    const r = isHtml ? htmlCheck(ta.current!.value, L.checks) : LE().runTests(L, ta.current!.value);
    setResult(r); setStale(false);
    engines.activity.checked(r.every(x => x.ok));
    if (r.every(x => x.ok) && !coursework.read().done[key]) coursework.setDone(key);
  };
  const edited = () => { if (live.current.result && !live.current.stale) setStale(true); };

  // Open: code from the saved copy, else the lesson's starting code (classic openLesson).
  useLayoutEffect(() => {
    const t = ta.current!, saved = coursework.read().code[key];
    t.value = saved != null ? saved : isHtml ? L.html : L.css;
    lines.current = 0; syncEditor(); t.scrollTop = 0; t.scrollLeft = 0; syncScroll(); updatePreview();
    const scroll = document.getElementById('lessonScroll'); if (scroll) scroll.scrollTop = 0;   // classic renderLessonPane
    const unrelay = relayEditorEvents(t);
    return () => { unrelay(); clearTimeout(previewTimer.current); clearTimeout(resetTimer.current); };
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps

  const onInput = () => {
    coursework.setCode(key, ta.current!.value);
    edited(); syncEditor();
    clearTimeout(previewTimer.current); previewTimer.current = window.setTimeout(updatePreview, 120);
  };
  const insertText = (text: string) => {
    const t = ta.current!; t.focus();
    let ok = false;
    try { ok = document.execCommand && document.execCommand('insertText', false, text); } catch { ok = false; }
    if (!ok) { t.setRangeText(text, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
  };
  const shiftLines = (outdent: boolean) => {
    const t = ta.current!, v = t.value, s = t.selectionStart, e = t.selectionEnd, ls = v.lastIndexOf('\n', s - 1) + 1;
    const out = v.slice(ls, e).split('\n').map(l => (outdent ? l.replace(/^( {1,2}|\t)/, '') : '  ' + l)).join('\n');
    t.setSelectionRange(ls, e); insertText(out); t.setSelectionRange(ls, ls + out.length);
  };
  const onKeyDown = (ev: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const t = ta.current!;
    if (ev.key === 'Escape') { leaveOnTab.current = true; return; }
    if (ev.key === 'Tab' && !leaveOnTab.current) {
      ev.preventDefault();
      const multi = t.value.slice(t.selectionStart, t.selectionEnd).includes('\n');
      if (ev.shiftKey || multi) shiftLines(ev.shiftKey); else insertText('  ');
      return;
    }
    leaveOnTab.current = false;
    if (ev.shiftKey && ev.altKey && !ev.ctrlKey && !ev.metaKey && ev.code === 'KeyF') { ev.preventDefault(); void formatCodeNow(); return; }
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); check(); return; }
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.altKey) {
      const v = t.value, s = t.selectionStart, e = t.selectionEnd;
      const indent = /^[ \t]*/.exec(v.slice(v.lastIndexOf('\n', s - 1) + 1, s))![0];
      const before = v[s - 1], after = v[e];
      ev.preventDefault();
      if (isHtml) {
        const line = v.slice(v.lastIndexOf('\n', s - 1) + 1, s);
        const name = /<([a-z][\w-]*)(?:\s[^<>]*)?>\s*$/i.exec(line)?.[1].toLowerCase();
        if (name && !VOID.has(name) && new RegExp('^\\s*</' + name + '\\s*>', 'i').test(v.slice(e))) {
          insertText('\n' + indent + '  \n' + indent); const pos = s + 1 + indent.length + 2; t.setSelectionRange(pos, pos);
        } else if (name && !VOID.has(name)) insertText('\n' + indent + '  ');
        else insertText('\n' + indent);
        return;
      }
      if (before === '{' && after === '}') { insertText('\n' + indent + '  \n' + indent); const pos = s + 1 + indent.length + 2; t.setSelectionRange(pos, pos); }
      else if (before === '{') insertText('\n' + indent + '  ');
      else insertText('\n' + indent);
    }
  };
  // "Formatlash" (Shift+Alt+F): Prettier, loaded on first use from the bundle (no network service). Only on request,
  // never while typing, opening or syncing. The change goes through insertText (native undo) as one ordinary input, so
  // onInput stores it like any edit. Code that cannot be parsed is left exactly as it is.
  const formatting = useRef(false);
  const formatCodeNow = async () => {
    const t = ta.current!;
    if (formatting.current || file !== editable) return;
    formatting.current = true; setNote({ state: 'busy' });
    try {
      const before = t.value, { formatCode } = await import('./format/format-core.mjs');
      const r = await formatCode(before, isHtml ? 'html' : 'css');
      if (t.value !== before) { setNote(null); return; }   // typed meanwhile: the student's newer code wins
      if (!r.ok) { setNote({ state: 'error', text: 'Formatlab bo‘lmadi: kodda sintaksis xatosi bor. Kod o‘zgartirilmadi.' }); return; }
      if (r.code === before) { setNote({ state: 'ok', text: 'Kod allaqachon tartibli.' }); return; }
      replaceKeepingCaret(before, r.code);
      setNote({ state: 'ok', text: 'Formatlandi. Bekor qilish: Ctrl+Z' });
    } catch { setNote({ state: 'error', text: 'Formatlagich yuklanmadi. Kod o‘zgartirilmadi.' }); }
    finally { formatting.current = false; }
  };
  // Replaces only the part that differs (one undo step, no jump to the top) and keeps the caret beside the same code
  // character: the n-th non-space character before the caret stays the n-th one after.
  const replaceKeepingCaret = (before: string, after: string) => {
    const t = ta.current!, caret = t.selectionStart, top = t.scrollTop, left = t.scrollLeft;
    const solid = before.slice(0, caret).replace(/\s/g, '').length;
    let p = 0; while (p < before.length && p < after.length && before[p] === after[p]) p++;
    let s = 0; while (s < before.length - p && s < after.length - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++;
    t.focus(); t.setSelectionRange(p, before.length - s); insertText(after.slice(p, after.length - s));
    let pos = 0, n = 0; while (pos < after.length && n < solid) { if (!/\s/.test(after[pos])) n++; pos++; }
    // The caret stood directly before a code character: stay directly before it (past any inserted line break).
    if (caret < before.length && !/\s/.test(before[caret])) while (pos < after.length && /\s/.test(after[pos])) pos++;
    t.setSelectionRange(pos, pos); t.scrollTop = top; t.scrollLeft = left; syncScroll();
  };
  const reset = () => {
    if (confirm) {
      clearTimeout(resetTimer.current); setConfirm(false);
      const start = isHtml ? L.html : L.css;
      ta.current!.value = start; coursework.setCode(key, start);   // classic setCode(): one save, then preview and checks go stale
      edited(); syncEditor(); updatePreview();
      coursework.removeCode(key);                                  // classic: delete store.code[key]; saveStore(true)
    } else { setConfirm(true); resetTimer.current = window.setTimeout(() => setConfirm(false), 3000); }
  };

  // Status bar (classic updateBar).
  let s: 'idle' | 'pass' | 'fail' = 'idle', text = done ? 'Bu darsni tugatdingiz. Yana tekshirishingiz yoki keyingisiga oʻtishingiz mumkin.' : 'CSS yozing, keyin tekshiring.';
  if (result) {
    const p = result.filter(x => x.ok).length;
    if (stale) text = 'Kod oʻzgardi. Tekshiruvni qayta ishga tushiring.';
    else if (p === result.length) { s = 'pass'; text = 'Barcha ' + result.length + ' ta tekshiruv oʻtdi. Zoʻr!'; }
    else { s = 'fail'; text = result.length + ' tadan ' + p + ' tasi oʻtdi.'; }
  }
  const last = index === T.steps.length - 1, firstFail = result ? result.findIndex(r => !r.ok) : -1;
  const editable = isHtml ? 'html' : 'css', editing = file === editable;
  const S = T.sections[L.section!];
  // Highlighted once per lesson, not on every status change.
  const exampleHtml = useMemo(() => (L.example ? (isHtml ? LE().hlHTML(L.example) : LE().hlCSS(L.example, true)) : ''), [L, isHtml]);
  const otherFileHtml = useMemo(() => (isHtml ? LE().hlCSS(L.css || '/* Qo‘shimcha CSS berilmagan. */') : LE().hlHTML(L.html)), [L, isHtml]);
  useEffect(() => {   // the formatting note fades after a few seconds
    if (!note || note.state === 'busy') return;
    const id = window.setTimeout(() => setNote(null), note.state === 'error' ? 6000 : 3500);
    return () => clearTimeout(id);
  }, [note]);
  useEffect(() => { if (hint) document.getElementById('hintBox')?.scrollIntoView({ block: 'nearest' }); }, [hint]);

  return (
    <div className="v2-lesson flex min-h-0 flex-1 flex-col" id="lesson" data-tab={tab}>
      <div className="v2-tabs" role="tablist" aria-label="Panellar">
        {(['lesson', 'code', 'preview'] as const).map(t => (
          <button key={t} type="button" role="tab" data-tab={t} aria-selected={tab === t} onClick={() => setTab(t)}>{{ lesson: 'Dars', code: 'Kod', preview: 'Natija' }[t]}</button>
        ))}
      </div>
      <div className="v2-panes min-h-0 flex-1">
        <section className="v2-pane v2-pane-lesson" aria-label="Dars">
          <div className="v2-scroll h-full overflow-auto px-6 py-6" id="lessonScroll">
            <p className="font-mono text-small text-muted">{L.section! + 1}-boʻlim · {S.title}</p>
            <h1 className="mt-1 text-h3 font-semibold">{L.title}</h1>
            <div className="v2-prose mt-3" dangerouslySetInnerHTML={{ __html: L.learn }} />
            {L.example && <pre className="v2-code my-3" dangerouslySetInnerHTML={{ __html: exampleHtml }} />}
            <div className="v2-task"><p className="v2-task-label">Topshiriq</p><div dangerouslySetInnerHTML={{ __html: L.task }} /></div>
            {T.id === 'box-model' && <BoxExplorer key={key} />}
            {T.id === 'html-document' && <div className="v2-tab-demo"><span id="htmlTitlePreview" ref={titlePreview} /></div>}
            <div id="doneBox">{s === 'pass' && <p className="v2-done">{last ? ((T as Topic & { finish?: string }).finish || 'Mavzu tugadi. Tabriklaymiz!') : 'Dars bajarildi.'}</p>}</div>
            <h2 className="mt-5 font-mono text-small text-muted uppercase">Tekshiruvlar</h2>
            <ul className="v2-checks mt-2" id="checks" data-stale={stale || undefined}>
              {L.tests.map((t, i) => {
                const r = result?.[i], cs = !r ? 'idle' : r.ok ? 'pass' : 'fail';
                return (
                  <li key={i} className="v2-check" data-s={cs}><span className="v2-ico" aria-hidden="true" />
                    <span>{fmt(t[0])}<span className="sr-only"> {cs === 'pass' ? 'oʻtdi' : cs === 'fail' ? 'oʻtmadi' : 'hali tekshirilmagan'}</span>
                      {i === firstFail && <span className="v2-why">{fmt(r!.msg ?? '')}</span>}</span>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3"><button type="button" className="btn" data-variant="ghost" id="hintBtn" aria-controls="hintBox" aria-expanded={hint} onClick={() => setHint(h => !h)}>{hint ? 'Maslahatni yashirish' : 'Maslahatni koʻrsatish'}</button></div>
            <div className="v2-hint mt-2" id="hintBox" hidden={!hint}><p className="font-mono text-small text-muted uppercase">Maslahat</p><p dangerouslySetInnerHTML={{ __html: L.hint }} /></div>
          </div>
        </section>
        <section className="v2-pane v2-pane-code" aria-label="Kod">
          <div className="v2-panehead">
            <button type="button" className="v2-ftab" id="tabCss" role="tab" aria-selected={file === 'css'} onClick={() => setFile('css')}>styles.css</button>
            <button type="button" className="v2-ftab" id="tabHtml" role="tab" aria-selected={file === 'html'} onClick={() => setFile('html')}>index.html</button>
            <span className="flex-1" />
            <button type="button" className="btn" data-variant="primary" data-size="sm" id="toolbarCheck" aria-keyshortcuts="Control+Enter Meta+Enter" hidden={!editing} onClick={check}>Kodni tekshirish</button>
            <span className="text-small text-muted" id="roLabel" hidden={editing}>faqat oʻqish uchun</span>
            <span className="v2-fmt-note" id="formatNote" role="status" data-state={note?.state}>{note?.text ?? ''}</span>
            <button type="button" className="btn" data-size="sm" id="formatBtn" hidden={!editing} aria-keyshortcuts="Shift+Alt+F" title="Kodni formatlash (Shift+Alt+F)"
              aria-label="Formatlash" aria-busy={note?.state === 'busy' || undefined} onClick={() => void formatCodeNow()}><WandSparkles size={15} aria-hidden="true" /><span className="v2-fmt-label">Formatlash</span></button>
            <button type="button" className="btn" data-size="sm" id="resetBtn" data-confirm={confirm || undefined} hidden={!editing} onClick={reset}>{confirm ? 'Tasdiqlash uchun yana bosing' : 'Tiklash'}</button>
          </div>
          <div className="v2-editor" id="editor" hidden={!editing}>
            <div className="v2-gutter" aria-hidden="true"><div ref={gut} id="gutIn">1</div></div>
            <div className="v2-codewrap">
              <pre className="v2-hl" aria-hidden="true"><code ref={hl} id="hl" /></pre>
              <textarea ref={ta} className="v2-ta" id="ta" spellCheck={false} autoCapitalize="off" autoComplete="off" autoCorrect="off" wrap="off"
                aria-label={isHtml ? 'HTML kod muharriri' : 'CSS kod muharriri'} onInput={onInput} onScroll={syncScroll} onKeyDown={onKeyDown} onBlur={() => { leaveOnTab.current = false; }} />
            </div>
          </div>
          <pre className="v2-code v2-htmlview" id="htmlView" tabIndex={0} aria-label="Bu darsning HTML kodi (faqat oʻqish uchun)" hidden={editing}
            dangerouslySetInnerHTML={{ __html: otherFileHtml }} />
          <p className="v2-kbd">Tab — chekinish. Muharrirdan chiqish uchun Esc, keyin Tab bosing. Ctrl+Enter — tekshirish.</p>
        </section>
        <section className="v2-pane v2-pane-preview" aria-label="Natija">
          <div className="v2-panehead">
            <div role="tablist" aria-label="Natija rejimi" className="flex gap-1">
              <button type="button" className="v2-ftab" id="tabYou" role="tab" aria-selected={mode === 'you'} onClick={() => setMode('you')}>Sizning natijangiz</button>
              <button type="button" className="v2-ftab" id="tabGoal" role="tab" aria-selected={mode === 'goal'} onClick={() => setMode('goal')}>Maqsad</button>
            </div>
          </div>
          <div className="v2-viewport">
            <div className="v2-host" id="hostYou" ref={hostYou} role="img" aria-label="Sizning natijangiz koʻrinishi" hidden={mode !== 'you' || isHtml} />
            <iframe className="v2-host v2-htmlframe" id="htmlYou" ref={frameYou} title="HTML natijasi" hidden={mode !== 'you' || !isHtml} />
            <div className="v2-host" id="hostGoal" role="img" aria-label="Maqsad koʻrinishi" hidden={mode !== 'goal'}>
              {/* Loaded only when first shown, like the classic setMode('goal'). */}
              <GoalImage key={key} show={mode === 'goal'} src={'/goals/' + T.id + '-' + L.id + '.png'} />
            </div>
          </div>
        </section>
      </div>
      <footer className="v2-actionbar">
        <button type="button" className="btn" data-variant={s === 'pass' ? 'ok' : 'primary'} id="checkBtn" data-mode={s === 'pass' ? 'next' : 'check'}
          onClick={() => (s === 'pass' ? go(nextHash(T, index)) : check())}>{s === 'pass' ? nextLabel(T, index) : 'Kodni tekshirish'}</button>
        <button type="button" className="v2-status" id="status" data-s={s} aria-live="polite"
          onClick={() => { setTab('lesson'); document.getElementById('checks')?.scrollIntoView({ block: 'nearest' }); }}>{text}</button>
      </footer>
    </div>
  );
}

function GoalImage({ show, src }: { show: boolean; src: string }) {
  const [seen, setSeen] = useState(false);
  useEffect(() => { if (show) setSeen(true); }, [show]);
  return <img alt="Mashq bajarilgandagi ko‘rinish" src={seen ? src : undefined} />;
}
