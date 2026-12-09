import { House, MonitorUp } from 'lucide-react';
import { useClock } from '../src/components/Shell';
import { SYNC } from '../src/components/SyncBadge';
import { useAccountView } from '../src/legacy/accountView';

/** Large clock above the sign-in form (the form itself is engine-owned markup). */
export function AuthClock() {
  const { time, date } = useClock();
  return (
    <div className="text-center [text-shadow:0_2px_24px_rgb(0_0_0/0.5)]">
      <p className="font-display text-[clamp(4rem,10vw,8rem)] leading-none font-semibold tabular text-ink">{time}</p>
      <p className="mt-2 font-mono text-body tracking-[0.25em] text-ink/80 uppercase">{date}</p>
    </div>
  );
}

/** Phase 0 has one React screen; the classic interface stays one click away for everything else. */
export function Nav() {
  return (
    <>
      <span className="kanji px-1.5 text-lead leading-none text-gold" aria-hidden="true">学</span>
      <a className="v2-nav-item" aria-current="page" href="#"><House size={16} />Ish stoli</a>
      <a className="v2-nav-item" href="/"><MonitorUp size={16} />Klassik interfeys</a>
    </>
  );
}

/** Icon beside the engine's own #sync text; derived from it, never written into it. */
export function SyncIcon() {
  const { status } = useAccountView();
  const s = SYNC[status];
  return <s.Icon size={16} className={s.tone + (status === 'saving' ? ' spin' : '')} aria-hidden="true" />;
}
