// The coursework state (`store` in the classic page) lives here, outside React. Components read it through
// useSyncExternalStore and write only through these functions, which notify account.js exactly like saveStore() does.
// Because the state is not React state, unmounting or remounting any component cannot discard unsaved work;
// account.js persists every change to the same localStorage draft before it is sent.
import { useSyncExternalStore } from 'react';

export interface CourseState { done: Record<string, boolean>; code: Record<string, string>; answers: Record<string, Array<number | null>> }
interface Notify { changed(now?: boolean): void }

let state: CourseState = { done: {}, code: {}, answers: {} };
let version = 0;
/** Counts engine restores (sign-in, merge, recovery copy): the classic page re-opens its current view on each. */
let restores = 0;
let account: Notify | null = null;
const subscribers = new Set<() => void>();
const emit = () => { version++; subscribers.forEach(f => f()); };

export const coursework = {
  /** Passed to createAccount as `read`: it must return the live object (account.js serialises it). */
  read: () => state,
  /** Passed to createAccount as `restore`: the engine replaces the whole state (sign-in, merge, recovery copy). */
  restore(next: CourseState) { state = next; restores++; emit(); },
  attach(a: Notify) { account = a; },
  // Typing: saved like classic (account.changed), but React is not woken up: no screen renders saved code, and a
  // re-render per keystroke is what made typing slower than classic on slow PCs. Views read code via read().
  setCode(key: string, code: string) { state.code[key] = code; account?.changed(); },
  /** Classic check()/checkQuiz(): mark done and save at once (saveStore(true)), also when it was already done. */
  setDone(key: string) { state.done[key] = true; account?.changed(true); emit(); },
  /** Classic reset: delete store.code[key]; saveStore(true). */
  removeCode(key: string) { delete state.code[key]; account?.changed(true); emit(); },
  setAnswers(key: string, answers: Array<number | null>) { state.answers[key] = answers.slice(); account?.changed(); emit(); },
  /** Classic quiz change handler: a new choice clears the completion (unless a teacher awarded it) and stores all
   *  answers, in one saveStore(). */
  choose(key: string, answers: Array<number | null>, awarded: boolean) {
    if (!awarded) delete state.done[key];
    state.answers[key] = answers.slice(); account?.changed(); emit();
  },
  subscribe(f: () => void) { subscribers.add(f); return () => { subscribers.delete(f); }; },
};

/** Changes whenever the engine replaced the whole state; screens key on it to re-open like the classic route(). */
export const useRestores = () => useSyncExternalStore(coursework.subscribe, () => restores);

/** Re-renders when the engine restores state or a component writes coursework. */
export function useCoursework() {
  const v = useSyncExternalStore(coursework.subscribe, () => version);
  return { state, version: v };
}
