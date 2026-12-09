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

/** Home: the weekly test cards and the leaderboard links (classic renderHome's #weeklyHome and .leader-home). */
export function WeeklyHome({ className = '' }: { className?: string }) {
  return (
    <div className={'v2-weekly-home ' + className}>
      <Island run={el => weeklyHome(el, id => go('weekly/' + id))} />
      <section className="v2-weekly leader-home">
        <h2 className="label">Reyting</h2>
        <p>Sinfdoshlaringiz bilan kurs natijasi, faollik va izchillik bo‘yicha bellashing.</p>
        <p className="mt-3 flex flex-wrap gap-2"><a className="btn primary" href="/v2/leaderboard.html">Sinf reytingi</a> <a className="btn" href="#leaderboard">Haftalik test reytingi</a></p>
      </section>
    </div>
  );
}

export function WeeklyTest({ id }: { id: string }) {
  return <Island key={id} run={el => void openWeekly(el, id)} className="v2-weekly-page" />;
}

export function WeeklyLeaderboard() {
  return <Island run={el => openLeaderboard(el)} className="v2-weekly-page" />;
}
