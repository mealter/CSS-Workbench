// The coursework state (`store` in the classic page) lives here, outside React. Components read it through
// useSyncExternalStore and write only through these functions, which notify account.js exactly like saveStore() does.
// Because the state is not React state, unmounting or remounting any component cannot discard unsaved work;
// account.js persists every change to the same localStorage draft before it is sent.
import { useSyncExternalStore } from 'react';

export interface CourseState { done: Record<string, boolean>; code: Record<string, string>; answers: Record<string, Array<number | null>> }
interface Notify { changed(now?: boolean): void }

let state: CourseState = { done: {}, code: {}, answers: {} };
let version = 0;
let account: Notify | null = null;
const subscribers = new Set<() => void>();
const emit = () => { version++; subscribers.forEach(f => f()); };

export const coursework = {
  /** Passed to createAccount as `read`: it must return the live object (account.js serialises it). */
  read: () => state,
  /** Passed to createAccount as `restore`: the engine replaces the whole state (sign-in, merge, recovery copy). */
  restore(next: CourseState) { state = next; emit(); },
  attach(a: Notify) { account = a; },
  setCode(key: string, code: string) { state.code[key] = code; account?.changed(); emit(); },
  setDone(key: string) { if (state.done[key]) return; state.done[key] = true; account?.changed(true); emit(); },
  setAnswers(key: string, answers: Array<number | null>) { state.answers[key] = answers.slice(); account?.changed(); emit(); },
  subscribe(f: () => void) { subscribers.add(f); return () => { subscribers.delete(f); }; },
};

/** Re-renders when the engine restores state or a component writes coursework. */
export function useCoursework() {
  const v = useSyncExternalStore(coursework.subscribe, () => version);
  return { state, version: v };
}
