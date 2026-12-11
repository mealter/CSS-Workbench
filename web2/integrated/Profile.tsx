// Personal profile (#profil): the signed-in student's own data only, from the existing leaderboard operations
// (leaderboardProfile, leaderboardVisibility; the same requests the leaderboard page's "Mening profilim" makes).
import { useEffect, useMemo, useState } from 'react';
import { Clock, Code2, Flame, KeyRound, ListChecks, Settings as Cog, Target } from 'lucide-react';
import { useAccountView } from '../src/legacy/accountView';
import { Avatar, Bar, Window } from './kit';

interface Day { day: string; active: number; coding: number; exercises?: number }
interface ProfileData {
  name: string; overall: number; html: number; css: number; exercises: number; awarded: number; quizzes: number;
  topicsCompleted: number; topicsTotal: number; streak: { current: number; best: number }; days: Day[]; today: string; started: string | null; hidden: boolean;
}

export async function api<T>(action: string, fields: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch('/api/workbench', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...fields }), signal: AbortSignal.timeout(20000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(data.message || 'Xizmat javob bermadi. Birozdan so‘ng qayta urining.'), { status: r.status });
  return data as T;
}

// Same wording and rounding as public/leaderboard.js.
export function duration(sec: number) {
  if (!sec) return '0 daq';
  if (sec < 60) return '<1 daq';
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? h + ' soat' + (m ? ' ' + m + ' daq' : '') : m + ' daq';
}
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
const MONTHS_SHORT = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek'];
const dayText = (d: string) => { const [y, m, day] = d.split('-').map(Number); return day + '-' + MONTHS[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : ''); };
const num = (v: number) => String(v).replace('.', ',');

let cache: { at: number; user: string; data: ProfileData } | null = null;

export function Profile() {
  const { user, name } = useAccountView();
  const [data, setData] = useState<ProfileData | null>(cache && cache.user === user && Date.now() - cache.at < 60_000 ? cache.data : null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (data) return;
    let live = true;
    setError('');
    api<ProfileData>('leaderboardProfile').then(d => { if (!live) return; cache = { at: Date.now(), user, data: d }; setData(d); })
      .catch(e => live && setError(e.message));
    return () => { live = false; };
  }, [attempt]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="v2-page">
      <header className="v2-page-head">
        <Avatar name={name || user} size={72} />
        <div className="min-w-0">
          <p className="v2-eyebrow">Mening profilim</p>
          <h1 className="v2-page-title">{name || user}</h1>
          <p className="v2-page-sub">O‘quvchi · foydalanuvchi nomi <span className="font-mono">{user}</span></p>
        </div>
      </header>
      {error ? (
        <div className="win v2-panel" role="alert"><p className="text-body">Profilni yuklab bo‘lmadi: {error}</p>
          <button className="btn mt-4" type="button" onClick={() => { cache = null; setAttempt(a => a + 1); }}>Qayta urinish</button></div>
      ) : !data ? (
        <div className="v2-tiles" aria-busy="true">{Array.from({ length: 8 }, (_, i) => <div key={i} className="win v2-tile"><div className="skeleton h-4 w-2/3" /><div className="skeleton mt-3 h-7 w-1/2" /></div>)}</div>
      ) : <ProfileBody p={data} onHidden={h => { setData({ ...data, hidden: h }); if (cache) cache.data = { ...data, hidden: h }; }} />}
    </div>
  );
}

function ProfileBody({ p, onHidden }: { p: ProfileData; onHidden: (h: boolean) => void }) {
  const total = p.days.reduce((s, d) => s + d.active, 0), coding = p.days.reduce((s, d) => s + d.coding, 0);
  const tiles: Array<[string, string, string, typeof Target]> = [
    ['Umumiy natija', num(p.overall) + '%', 'HTML ' + num(p.html) + '% · CSS ' + num(p.css) + '%', Target],
    ['O‘zim bajargan mashqlar', String(p.exercises), p.awarded ? '+' + p.awarded + ' ta o‘qituvchi belgilagan' : 'Hammasi o‘zingizniki', ListChecks],
    ['Yechilgan testlar', String(p.quizzes), 'Tugallangan mavzular: ' + p.topicsCompleted + ' / ' + p.topicsTotal, ListChecks],
    ['Faol vaqt (1 yil)', duration(total), 'Sayt ochiq va siz faol bo‘lgan vaqt', Clock],
    ['Kod yozish (1 yil)', duration(coding), 'Muharrirda ishlagan vaqt', Code2],
    ['Joriy izchillik', p.streak.current + ' kun', 'Eng uzuni: ' + p.streak.best + ' kun', Flame],
  ];
  return (
    <>
      <div className="v2-tiles">
        {tiles.map(([k, v, s, I]) => (
          <div key={k} className="win v2-tile"><p className="v2-tile-k"><I size={16} aria-hidden="true" />{k}</p><p className="v2-tile-v">{v}</p><p className="v2-tile-s">{s}</p></div>
        ))}
      </div>
      <div className="v2-grid-2">
        <Window title="Kurslar bo‘yicha" bodyClassName="v2-panel-body grid gap-4">
          {([['HTML', p.html], ['CSS', p.css]] as const).map(([c, v]) => (
            <div key={c}><div className="flex justify-between text-ui"><span className="font-semibold">{c}</span><span className="font-mono">{num(v)}%</span></div>
              <Bar value={v / 100} label={c + ' kursi bajarilishi'} className="mt-2 h-2" /></div>
          ))}
        </Window>
        <Window title="So‘nggi 14 kun" bodyClassName="v2-panel-body"><Bars p={p} /></Window>
      </div>
      <Window title="Yillik faollik" bodyClassName="v2-panel-body"><Heatmap p={p} /></Window>
      <div className="v2-grid-2">
        <Window title="Reyting maxfiyligi" bodyClassName="v2-panel-body"><Privacy hidden={p.hidden} onChange={onHidden} /></Window>
        <Window title="Hisob" bodyClassName="v2-panel-body flex flex-wrap gap-3">
          <button className="btn" type="button" onClick={() => document.getElementById('openChange')?.click()}><KeyRound size={18} aria-hidden="true" />Parolni o‘zgartirish</button>
          <a className="btn" href="#sozlamalar"><Cog size={18} aria-hidden="true" />Sozlamalar</a>
        </Window>
      </div>
    </>
  );
}

function Privacy({ hidden, onChange }: { hidden: boolean; onChange: (h: boolean) => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState('');
  const toggle = async (want: boolean) => {
    setBusy(true); setMsg('Saqlanmoqda…');
    try { await api('leaderboardVisibility', { hidden: want }); onChange(want); setMsg(want ? 'Endi umumiy reytingda ko‘rinmaysiz.' : 'Endi umumiy reytingda ko‘rinasiz.'); }
    catch (e) { setMsg('Saqlab bo‘lmadi: ' + (e as Error).message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <label className="v2-switch">
        <input type="checkbox" checked={hidden} disabled={busy} onChange={e => void toggle(e.target.checked)} />
        <span className="v2-switch-knob" aria-hidden="true" />
        <span><strong>Umumiy reytingda ko‘rinmaslik</strong><small>Sinfdoshlar sizni reytingda ko‘rmaydi. Profilingiz va o‘qituvchi ko‘radigan statistika o‘zgarmaydi.</small></span>
      </label>
      <p className="v2-help mt-2" role="status">{msg}</p>
    </>
  );
}

function Bars({ p }: { p: ProfileData }) {
  const cols = useMemo(() => {
    const byDay = new Map(p.days.map(d => [d.day, d])), end = new Date(p.today + 'T00:00:00Z'), out: Array<[string, Day | undefined]> = [];
    for (let i = 13; i >= 0; i--) { const d = new Date(end); d.setUTCDate(d.getUTCDate() - i); const k = d.toISOString().slice(0, 10); out.push([k, byDay.get(k)]); }
    return out;
  }, [p]);
  const max = Math.max(60, ...cols.map(([, x]) => x?.active || 0));
  return (
    <>
      <div className="v2-legend"><span><i className="v2-key" data-k="coding" />Kod yozish</span><span><i className="v2-key" data-k="other" />Boshqa faollik</span></div>
      <div className="v2-bars" role="img" aria-label="So‘nggi 14 kundagi faol vaqt">
        {cols.map(([k, x]) => {
          const a = x?.active || 0, c = x?.coding || 0;
          return (
            <div key={k} className="v2-bar-col" title={dayText(k) + ': ' + duration(a) + ', kod ' + duration(c)}>
              <div className="v2-bar-stack" style={{ height: (a / max) * 100 + '%' }}>
                <span data-k="other" style={{ height: a ? ((a - c) / a) * 100 + '%' : 0 }} /><span data-k="coding" style={{ height: a ? (c / a) * 100 + '%' : 0 }} />
              </div>
              <span className="v2-bar-day">{Number(k.slice(8))}</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Heatmap({ p }: { p: ProfileData }) {
  const since = p.started ? new Date(p.started).toLocaleDateString('en-CA', { timeZone: 'Asia/Tashkent' }) : null;
  const { cells, months, cols } = useMemo(() => {
    const byDay = new Map(p.days.map(d => [d.day, d])), end = new Date(p.today + 'T00:00:00Z');
    const start = new Date(end); start.setUTCDate(start.getUTCDate() - 364 - ((end.getUTCDay() + 6) % 7));
    const cells: Array<{ key: string; x: number; y: number; level: number; none: boolean; label: string }> = [], months: Array<{ x: number; m: string }> = [];
    let col = 0, last = -1;
    for (const d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const key = d.toISOString().slice(0, 10), row = (d.getUTCDay() + 6) % 7;
      if (row === 0 && d.getUTCMonth() !== last && d.getUTCDate() <= 7) { months.push({ x: col, m: MONTHS_SHORT[d.getUTCMonth()] }); last = d.getUTCMonth(); }
      const x = byDay.get(key), min = x ? x.active / 60 : 0, level = !x || min < 1 ? 0 : min < 15 ? 1 : min < 45 ? 2 : min < 90 ? 3 : 4;
      const none = !since || key < since;
      cells.push({ key, x: col, y: row, level, none, label: dayText(key) + ': ' + (none ? 'ma’lumot yo‘q' : duration(x?.active || 0) + (x?.exercises ? ', ' + x.exercises + ' ta mashq' : '')) });
      if (row === 6) col++;
    }
    return { cells, months, cols: col + 1 };
  }, [p, since]);
  const activeDays = p.days.filter(d => d.active >= 60).length;
  return (
    <>
      <div className="v2-legend justify-end"><span>Kam</span>{[0, 1, 2, 3, 4].map(l => <i key={l} className="v2-hm" data-l={l} />)}<span>Ko‘p</span></div>
      <div className="v2-heat-wrap">
        <div className="v2-heat" style={{ ['--cols' as string]: cols }} role="img" aria-label={'Yillik faollik xaritasi: ' + activeDays + ' ta faol kun'}>
          {months.map(m => <span key={m.x} className="v2-heat-mon" style={{ gridColumn: m.x + 1 }}>{m.m}</span>)}
          {cells.map(c => <i key={c.key} className="v2-hm" data-l={c.level} data-none={c.none || undefined} data-today={c.key === p.today || undefined} title={c.label} style={{ gridColumn: c.x + 1, gridRow: c.y + 2 }} />)}
        </div>
      </div>
      <p className="v2-help mt-3">{since ? 'Faollik ' + dayText(since) + ' dan beri yoziladi. Chiziqli kataklar: o‘sha kunlar uchun ma’lumot yo‘q.' : 'Faollik hali yozilmagan.'}</p>
    </>
  );
}
