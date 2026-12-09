// Weekly tests: filled in phase 4. Until then the classic page opens them.
export function WeeklyHome(_: { className?: string }) { return null; }
export function WeeklyTest({ id }: { id: string }) { return <p className="p-10"><a className="btn" href={'/#weekly/' + id}>Klassik interfeysda ochish</a></p>; }
export function WeeklyLeaderboard() { return <p className="p-10"><a className="btn" href="/#leaderboard">Klassik interfeysda ochish</a></p>; }
