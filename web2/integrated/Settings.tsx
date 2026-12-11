// Settings (#sozlamalar): interface preferences stored on this device, plus shortcuts to the account actions that
// the engine owns (password change, activity disclosure). Nothing here changes the account or the server.
import { useEffect, useState } from 'react';
import { Info, KeyRound, MonitorUp, UserRound } from 'lucide-react';
import { readPrefs, savePrefs, type Prefs } from './ui/theme';
import { Window } from './kit';

export function usePrefs(): [Prefs, (p: Prefs) => void] {
  const [prefs, setPrefs] = useState(readPrefs);
  useEffect(() => { const f = () => setPrefs(readPrefs()); window.addEventListener('wb-prefs', f); return () => window.removeEventListener('wb-prefs', f); }, []);
  return [prefs, p => { savePrefs(p); setPrefs(p); }];
}

export function PrefSwitches() {
  const [prefs, set] = usePrefs();
  return (
    <div className="grid gap-4">
      <label className="v2-switch">
        <input type="checkbox" checked={prefs.solid} onChange={e => set({ ...prefs, solid: e.target.checked })} />
        <span className="v2-switch-knob" aria-hidden="true" />
        <span><strong>To‘liq rangli panellar</strong><small>Shaffoflik va xiralashtirish o‘chadi: matn yanada aniq, sekin kompyuterlarda tezroq.</small></span>
      </label>
      <label className="v2-switch">
        <input type="checkbox" checked={prefs.motion === 'reduced'} onChange={e => set({ ...prefs, motion: e.target.checked ? 'reduced' : 'system' })} />
        <span className="v2-switch-knob" aria-hidden="true" />
        <span><strong>Harakatni kamaytirish</strong><small>Animatsiya va o‘tishlar o‘chadi. O‘chiq bo‘lsa, tizim sozlamasi qo‘llanadi.</small></span>
      </label>
    </div>
  );
}

export function Settings() {
  return (
    <div className="v2-page">
      <header className="v2-page-head"><div><p className="v2-eyebrow">Hisob</p><h1 className="v2-page-title">Sozlamalar</h1>
        <p className="v2-page-sub">Interfeys sozlamalari shu qurilmada saqlanadi.</p></div></header>
      <div className="v2-grid-2">
        <Window title="Ko‘rinish" bodyClassName="v2-panel-body"><PrefSwitches /></Window>
        <Window title="Hisob va maxfiylik" bodyClassName="v2-panel-body grid gap-3 content-start">
          <button className="btn justify-start" type="button" onClick={() => document.getElementById('openChange')?.click()}><KeyRound size={18} aria-hidden="true" />Parolni o‘zgartirish</button>
          <a className="btn justify-start" href="#profil"><UserRound size={18} aria-hidden="true" />Reyting maxfiyligi (profilda)</a>
          <button className="btn justify-start" type="button" onClick={() => document.getElementById('activityInfo')?.click()}><Info size={18} aria-hidden="true" />Faollik qaydi haqida</button>
          <a className="btn justify-start" href="/"><MonitorUp size={18} aria-hidden="true" />Klassik interfeysni ochish</a>
        </Window>
      </div>
    </div>
  );
}
