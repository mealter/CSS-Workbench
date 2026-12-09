import { motion } from 'motion/react';
import { Eye, EyeOff, KeyRound, LoaderCircle, LogIn, UserRound, Wifi } from 'lucide-react';
import { useState } from 'react';
import { useClock } from '../components/Shell';
import { useNav } from '../state/stores';
import { useResolvedTheme } from '../theme/useTheme';

// Hyprlock-inspired sign-in. The prototype accepts any credentials and never sends them anywhere.
export default function Login() {
  const { time, date } = useClock();
  const { theme, wallpaper } = useResolvedTheme();
  const go = useNav(s => s.go);
  const [login, setLogin] = useState(''), [password, setPassword] = useState(''), [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!login.trim() || !password) { setError('Login va parolni kiriting.'); return; }
    setError(''); setBusy(true);
    setTimeout(() => go(login.trim().toLowerCase() === 'ustoz' ? 'teacher' : 'desktop'), 650);
  };
  return (
    <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto p-6 [text-shadow:0_2px_24px_rgb(0_0_0/0.5)]">
      <motion.p className="font-display text-[clamp(4.5rem,11vw,9rem)] leading-none font-semibold tabular text-ink" initial={{ opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}>{time}</motion.p>
      <motion.p className="mt-2 font-mono text-[0.95rem] tracking-[0.25em] text-ink/80 uppercase" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }}>{date}</motion.p>
      <motion.form onSubmit={submit} className="win mt-10 w-full max-w-sm p-6 [text-shadow:none]" style={{ boxShadow: 'var(--shadow-pop)' }} data-active="true" noValidate
        initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ delay: 0.25, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="kanji grid size-11 place-items-center rounded-xl bg-gold/15 text-2xl text-gold">学</span>
          <div><h1 className="text-[1.1rem] font-semibold">Web Workbench</h1><p className="text-[0.8rem] text-muted">HTML va CSS amaliy mashg‘ulotlari</p></div>
        </div>
        <label className="mt-6 block text-[0.8rem] font-medium text-muted" htmlFor="login">Login</label>
        <div className="relative mt-1.5"><UserRound size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" /><input id="login" className="field pl-9" autoComplete="username" value={login} onChange={e => setLogin(e.target.value)} placeholder="masalan, madina.y" autoFocus /></div>
        <label className="mt-4 block text-[0.8rem] font-medium text-muted" htmlFor="password">Parol</label>
        <div className="relative mt-1.5">
          <KeyRound size={15} className="absolute top-1/2 left-3 -translate-y-1/2 text-faint" />
          <input id="password" type={show ? 'text' : 'password'} className="field pr-10 pl-9" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
          <button type="button" className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-faint hover:text-ink" onClick={() => setShow(s => !s)} aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}>{show ? <EyeOff size={15} /> : <Eye size={15} />}</button>
        </div>
        <p className="mt-2 min-h-5 text-[0.8rem] text-bad" role="alert">{error}</p>
        <button className="btn mt-1 w-full !h-10" data-variant="primary" aria-busy={busy}>{busy ? <><LoaderCircle size={16} className="spin" />Kirilmoqda…</> : <><LogIn size={16} />Kirish</>}</button>
        <p className="mt-4 text-center text-[0.78rem] text-muted">Parolni unutdingizmi? O‘qituvchingiz uni tiklab beradi.</p>
      </motion.form>
      <p className="mt-5 rounded-md bg-black/30 px-3 py-1.5 font-mono text-[0.7rem] text-ink/75 [text-shadow:none]">Prototip: istalgan login → o‘quvchi · “ustoz” → o‘qituvchi paneli</p>
      <div className="absolute right-5 bottom-4 left-5 flex items-center justify-between font-mono text-[0.72rem] text-ink/70">
        <span>web-workbench 2.0 · prototip</span>
        <span className="flex items-center gap-3"><span className="flex items-center gap-1.5"><Wifi size={13} />ulangan</span><span>{wallpaper.name} {theme.decor.kanji && <span className="kanji">{wallpaper.kanji}</span>}</span></span>
      </div>
    </div>
  );
}
