// Typed facade over the unchanged, tested engines in public/*.js (loaded as classic `defer` scripts by integrated/index.html).
// Nothing here re-implements sign-in, synchronisation, conflict recovery, drafts or activity tracking: it calls the same
// factories with the same arguments as the classic page (public/index.html), so storage keys and server calls are identical.
import { useEffect, useState } from 'react';
import { coursework, type CourseState } from './coursework';

export interface Question { q: string; options: string[]; answer: number; code?: string; why?: string }
export interface Step { id: string; title?: string; editor?: string; questions?: Question[]; type?: 'lesson' | 'quiz'; no?: number; section?: number; checks?: unknown[]; tests?: unknown[] }
export interface Topic { id: string; title: string; course?: string; blurb?: string; isNew?: boolean; sections: Array<{ title?: string; steps: Step[] }>; steps: Step[]; lessonCount: number; quizCount: number }
interface Summary { practice: number; lessons: number; passed: number; quizzes: number; marks: number; max: number; percentage: number; byTopic: Record<string, { done: number; total: number }> }
interface Account { changed(now?: boolean): void; unsaved(): boolean; flush(): Promise<boolean>; awarded(key: string): boolean; start(): Promise<void> }
interface ActivityContext { view: string; course: 'html' | 'css' | null; lesson: string | null }
interface Activity { start(user: string): void; stop(): void; visited(step: string): void; checked(ok: boolean): void; debug(): unknown }

declare global {
  // Function declarations and global lexical bindings created by the classic scripts.
  function createAccount(o: { legacyKey: string; topics: Topic[]; read: () => CourseState; restore: (s: CourseState) => void; activity: Activity }): Account;
  function createActivityTracker(o: { prefix: string; editor: EventTarget | null; context: () => ActivityContext; request: (body: string, keepalive: boolean) => Promise<Response>; notice: () => void }): Activity;
  function summarizeCourses(steps: Map<string, Step>, state: CourseState, clean?: boolean, awards?: Record<string, boolean>): { css: Summary; html: Summary };
  const htmlTopics: Topic[];
  interface Window {
    TOPICS: Topic[];
    workbenchActivityDebug?: () => unknown;
    wbUpdateGuard?: { weeklyOpen(): boolean; unsaved(): boolean; flush(): Promise<boolean>; blockedText(): string };
    wbLessonEngine: {
      hlCSS(src: string, declsOnly?: boolean): string; hlHTML(src: string): string;
      renderInto(host: HTMLElement, html: string, css: string): void;
      runTests(lesson: Step, css: string): Array<{ ok: boolean; msg?: string }>;
    };
    wbV2Debug?: { boots: number; accounts: number; trackers: number; restores: number; renders?: number; edit?: (key: string, code: string) => void; remount?: () => void; context?: () => ActivityContext };
  }
}

/** Same key as the classic page: drafts, device copies, activity queues and sessions are shared between both interfaces. */
export const STORE_KEY = 'cssworkbench.v1';

export interface Engines { topics: Topic[]; steps: Map<string, Step>; account: Account; activity: Activity; setView(v: ActivityContext): void }
let engines: Engines | null = null;
let starting: Promise<Engines> | null = null;
const debug = (window.wbV2Debug ??= { boots: 0, accounts: 0, trackers: 0, restores: 0 });

/** Deferred classic scripts run before DOMContentLoaded; a module script may run earlier, so wait for them. */
function scriptsReady(): Promise<void> {
  if (typeof createAccount === 'function' && window.TOPICS) return Promise.resolve();
  return new Promise((resolve, reject) => addEventListener('DOMContentLoaded', () => {
    if (typeof createAccount === 'function' && window.TOPICS) resolve(); else reject(new Error('Workbench engines did not load'));
  }, { once: true }));
}

/** Flattens sections into steps exactly as public/index.html does; createAccount derives its curriculum keys from it. */
function flatten(all: Topic[]) {
  all.forEach(T => {
    T.steps = []; T.lessonCount = 0; T.quizCount = 0;
    T.sections.forEach((S, si) => S.steps.forEach(st => {
      st.section = si;
      st.type = st.questions ? 'quiz' : 'lesson';
      if (st.editor === 'html') st.tests = (st.checks as Array<{ label: string }>).map(check => [check.label, null]);
      if (st.type === 'lesson') st.no = ++T.lessonCount; else T.quizCount++;
      T.steps.push(st);
    }));
  });
  return all;
}

const el = (id: string) => document.getElementById(id)!;

/**
 * The activity tracker listens for `input` and `keydown` on one editor target, bound once at sign-in. Editors mount and
 * unmount with the workspace, so the tracker gets this permanent relay instead; the workspace forwards its editor's
 * events here (see relayEditorEvents). The classic page passes its permanent <textarea> the same way.
 */
export const editorEvents = new EventTarget();
export function relayEditorEvents(node: HTMLElement) {
  const forward = (e: Event) => editorEvents.dispatchEvent(new Event(e.type));
  node.addEventListener('input', forward, { passive: true }); node.addEventListener('keydown', forward, { passive: true });
  return () => { node.removeEventListener('input', forward); node.removeEventListener('keydown', forward); };
}

/**
 * Starts the engines once per page. React may mount, unmount and remount (StrictMode, navigation, error boundaries):
 * every call returns the same instance, so listeners, timers, Web Locks and the activity tracker exist exactly once.
 */
export function bootEngines(): Promise<Engines> {
  if (starting) return starting;
  debug.boots++;
  starting = scriptsReady().then(() => {
    const topics = flatten([...window.TOPICS, ...htmlTopics]);
    const steps = new Map(topics.flatMap(t => t.steps.map(s => [t.id + '/' + s.id, s] as const)));
    let context: ActivityContext = { view: 'home', course: null, lesson: null };

    // Activity notice: the same element ids, storage key and wording as the classic page.
    const noticeKey = () => STORE_KEY + '.' + el('who').dataset.studentId + '.activity-notice';
    const toggleNotice = (open: boolean) => { el('activityNotice').hidden = !open; el('activityInfo').setAttribute('aria-expanded', String(open)); };
    el('activityInfo').addEventListener('click', () => toggleNotice(el('activityNotice').hidden));
    el('activityOk').addEventListener('click', () => { toggleNotice(false); try { localStorage.setItem(noticeKey(), '1'); } catch { /* ignore */ } });

    debug.trackers++;
    const activity = createActivityTracker({
      prefix: STORE_KEY + '.', editor: editorEvents, context: () => context,
      request: (body, keepalive) => fetch('/api/workbench', { method: 'POST', credentials: 'same-origin', keepalive, priority: 'low',
        headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(30000) } as RequestInit),
      notice() { let seen = false; try { seen = localStorage.getItem(noticeKey()) === '1'; } catch { /* ignore */ } if (!seen) toggleNotice(true); },
    });
    window.workbenchActivityDebug = activity.debug;

    debug.accounts++;
    const account = createAccount({
      legacyKey: STORE_KEY, topics, activity, read: coursework.read,
      restore(value) { debug.restores++; coursework.restore(value); },
    });
    coursework.attach(account);
    // Test hook: the same write path an editor uses (coursework.setCode → account.changed). Counters are read-only.
    debug.edit = (key, code) => coursework.setCode(key, code);
    // The update notice (public/app-update.js) reloads only after this guard confirms the server has every change;
    // an unfinished weekly test (open, with its local draft) blocks the reload. Same rules as the classic page.
    const guard = {
      weeklyOpen: () => context.view === 'weekly' && Object.keys(localStorage).some(k => k.startsWith('cssworkbench.weekly.')),
      unsaved: () => account.unsaved() || guard.weeklyOpen(),
      async flush() { if (guard.weeklyOpen()) return false; return account.flush(); },
      blockedText: () => (guard.weeklyOpen() ? 'Avval haftalik testni yakunlang, keyin yangilang. Javoblaringiz qurilmada saqlanib turibdi.' : ''),
    };
    window.wbUpdateGuard = guard;
    engines = { topics, steps, account, activity, setView(v) { context = v; } };
    debug.context = () => context;
    void account.start();
    return engines;
  });
  return starting;
}

export const getEngines = () => engines;
/** Classic rule (activityContext, renderTopic): a topic is HTML only when it says so. */
export const courseOf = (t: Topic): 'html' | 'css' => (t.course === 'html' ? 'html' : 'css');

/** The engines once booted (null for the first render only). */
export function useEngines() {
  const [e, setE] = useState<Engines | null>(engines);
  useEffect(() => { if (e) return; let live = true; void bootEngines().then(x => live && setE(x)); return () => { live = false; }; }, [e]);
  return e;
}

/** Teacher completion overlay as summarizeCourses expects it. */
export const awardsOf = (e: Engines) => Object.fromEntries([...e.steps.keys()].filter(k => e.account.awarded(k)).map(k => [k, true]));
