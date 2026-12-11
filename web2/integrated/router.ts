// Hash routes use exactly the classic page's formats (#home, #course/css, #<topic>, #<topic>-<n>, #weekly/<id>,
// #leaderboard), so every screen maps 1:1 to the classic URL ('/' + hash) and the engines' own links keep working.
import { useSyncExternalStore } from 'react';
import type { Topic } from '../src/legacy/engines';
import { isWeeklyTest } from './Weekly';

export type Route =
  | { view: 'home' }
  | { view: 'stats' }
  | { view: 'profile' }
  | { view: 'settings' }
  | { view: 'course'; course: 'css' | 'html' }
  | { view: 'topic'; topicId: string }
  | { view: 'step'; topicId: string; index: number }
  | { view: 'weekly'; id: string }
  | { view: 'weeklyLeaderboard' };

export function parse(hash: string, topics: Topic[] | null): Route {
  const h = hash.replace(/^#\/?/, '');
  if (h === 'course/css' || h === 'course/html') return { view: 'course', course: h.slice(7) as 'css' | 'html' };
  if (h === 'statistika') return { view: 'stats' };
  if (h === 'profil') return { view: 'profile' };
  if (h === 'sozlamalar') return { view: 'settings' };
  if (h === 'leaderboard') return { view: 'weeklyLeaderboard' };
  // Classic route(): only tests in weeklyCatalog open; anything else shows the home screen.
  if (h.startsWith('weekly/') && isWeeklyTest(h.slice(7))) return { view: 'weekly', id: h.slice(7) };
  if (topics) {
    const m = /^(.+)-(\d+)$/.exec(h);
    if (m) { const T = topics.find(t => t.id === m[1]), i = +m[2] - 1; if (T && T.steps[i]) return { view: 'step', topicId: T.id, index: i }; }
    if (topics.some(t => t.id === h)) return { view: 'topic', topicId: h };
  }
  return { view: 'home' };
}

const subscribe = (f: () => void) => { addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); };
export const useHash = () => useSyncExternalStore(subscribe, () => location.hash);
export const go = (hash: string) => { if (location.hash !== '#' + hash) location.hash = hash; };
export const stepHash = (topicId: string, index: number) => topicId + '-' + (index + 1);
