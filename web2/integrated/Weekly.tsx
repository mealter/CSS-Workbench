// Weekly tests: public/weekly.js runs unchanged and owns everything inside these containers (questions, drafts in
// localStorage, submission, results, the weekly leaderboard). React renders each container once, empty, and never
// touches its children; the classic page hands weekly.js its containers the same way (weeklyHome, openWeekly, openLeaderboard).
import { useEffect, useRef } from 'react';
import { go } from './router';

declare global {
  function weeklyHome(container: HTMLElement, open: (id: string) => void): void;
  function openWeekly(container: HTMLElement, testId?: string): Promise<void>;
  function openLeaderboard(container: HTMLElement): void;
  const weeklyCatalog: Array<{ id: string; title: string; count: number }>;
}
export const isWeeklyTest = (id: string) => typeof weeklyCatalog !== 'undefined' && weeklyCatalog.some(t => t.id === id);

function Island({ run, className = '' }: { run: (el: HTMLElement) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  useEffect(() => { if (!started.current) { started.current = true; run(ref.current!); } }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={ref} className={'v2-weekly ' + className} />;
}

/** Home: one compact weekly-test reminder. weekly.js fills the island exactly as on the classic home (#weeklyHome),
 *  including its "Haftalik reyting" link; the class leaderboard is in the navigation bar. */
export function WeeklyHome({ className = '' }: { className?: string }) {
  return (
    <section className={'win v2-weekly-home ' + className} aria-label="Haftalik testlar">
      <Island run={el => weeklyHome(el, id => go('weekly/' + id))} />
    </section>
  );
}

export function WeeklyTest({ id }: { id: string }) {
  return <Island key={id} run={el => void openWeekly(el, id)} className="v2-weekly-page" />;
}

export function WeeklyLeaderboard() {
  return <Island run={el => openLeaderboard(el)} className="v2-weekly-page" />;
}
