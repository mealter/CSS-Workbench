// The only React on the teacher page: the wallpaper behind the shell (Japanese Serenity unless the teacher chose
// another in Sozlamalar › Ko‘rinish), that gallery, and the icons in the static markup (portals into empty
// [data-icon] spans). Shares its chunks with the student interface.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal } from 'react-dom';
import {
  Activity, ArrowLeft, ArrowRight, CalendarCheck, Check, ChevronDown, Eye, EyeOff, FileBarChart, GraduationCap, Info, KeyRound, LayoutDashboard,
  LockKeyhole, LogOut, MonitorUp, RotateCcw, Search, Settings, Trophy, User, Users, type LucideIcon,
} from 'lucide-react';
import { Artwork } from '../../src/components/Artwork';
import { wallpaperById } from '../../src/theme/themes';
import { wallpaperEntry, wallpapersFor, type CatalogWallpaper } from '../../src/theme/wallpaperCatalog';
import { THEME } from '../ui/theme';
import { MAX_DIM, effectiveDim, getAppearance, getPreview, resetAppearance, saveAppearance, setPreview, subscribeAppearance } from '../ui/appearance';

const WALLPAPER = wallpaperById(THEME.wallpaperId);

const ICONS: Record<string, LucideIcon> = {
  teacher: GraduationCap, user: User, lock: LockKeyhole, overview: LayoutDashboard, students: Users, activity: Activity, weekly: CalendarCheck,
  reports: FileBarChart, trophy: Trophy, settings: Settings, classic: MonitorUp, chevron: ChevronDown, key: KeyRound, logout: LogOut,
  arrow: ArrowRight, search: Search, info: Info, back: ArrowLeft,
};

function Icons() {
  const [spans] = useState(() => [...document.querySelectorAll<HTMLElement>('[data-icon]')]);
  return <>{spans.map((el, i) => {
    const key = el.dataset.icon!;
    if (key === 'eye') return createPortal(<><Eye className="i-off" size={20} /><EyeOff className="i-on" size={20} /></>, el, 'i' + i);
    const I = ICONS[key];
    return I ? createPortal(<I size={key === 'teacher' ? 28 : 18} aria-hidden="true" />, el, 'i' + i) : null;
  })}</>;
}

const dashboard = () => document.getElementById('dashboard')!;
function useSignedIn() {
  const [signedIn, setSignedIn] = useState(() => !dashboard().hidden);
  useEffect(() => {
    const o = new MutationObserver(() => setSignedIn(!dashboard().hidden));
    o.observe(dashboard(), { attributes: true, attributeFilter: ['hidden'] });
    setSignedIn(!dashboard().hidden);
    return () => o.disconnect();
  }, []);
  return signedIn;
}

// ── Wallpaper ─────────────────────────────────────────────────────────────────────────────────────────────────────
// The teacher's own choice (ui/appearance.ts, this browser only). Only the wallpaper on screen is downloaded: the
// saved one, or the one being previewed.
function useTeacherAppearance() {
  const saved = useSyncExternalStore(subscribeAppearance, () => getAppearance('teacher'));
  const preview = useSyncExternalStore(subscribeAppearance, getPreview);
  return { saved, preview };
}

function Painting({ wp }: { wp: CatalogWallpaper }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="t-wall" style={{ background: wp.color }}>
      <img className="t-wall-img" src={wp.full} alt="" decoding="async" fetchPriority="high" data-loaded={loaded || undefined} onLoad={() => setLoaded(true)}
        style={{ objectPosition: wp.focus, imageRendering: wp.pixelated ? 'pixelated' : undefined }} />
    </div>
  );
}

function Backdrop({ signedIn }: { signedIn: boolean }) {
  const { saved, preview } = useTeacherAppearance();
  const wp = wallpaperEntry(preview ?? saved.wallpaper), dim = effectiveDim(wp, saved.dim);
  // Sign-in: the wallpaper softly dimmed (a third of the dashboard's dimming, never below what keeps the card
  // readable); dashboard: the chosen dimming. The defaults (Serenity, 90 %) give the approved 0.3 and 0.9.
  const overlay = signedIn ? dim : Math.max(wp.signInDim, dim / 3);
  return <>
    {wp.kind === 'scene' ? <Artwork spec={WALLPAPER} className="h-full w-full" /> : <Painting key={wp.id} wp={wp} />}
    <div className="t-calm" style={{ opacity: overlay }} data-wallpaper={wp.id} />
  </>;
}

// ── Sozlamalar › Ko‘rinish ───────────────────────────────────────────────────────────────────────────────────────
const pct = (d: number) => Math.round(d * 100) + '%';
function Thumb({ wp }: { wp: CatalogWallpaper }) {
  if (wp.kind === 'scene') return <Artwork spec={WALLPAPER} mini className="h-full w-full" />;
  return <img src={wp.thumb} alt="" loading="lazy" decoding="async" width={480} height={Math.round(480 * (wp.height! / wp.width!))}
    style={{ background: wp.color, objectPosition: wp.focus, imageRendering: wp.pixelated ? 'pixelated' : undefined }} />;
}

function AppearancePanel() {
  const { saved, preview } = useTeacherAppearance();
  const list = wallpapersFor('teacher');
  const shown = wallpaperEntry(preview ?? saved.wallpaper), current = wallpaperEntry(saved.wallpaper);
  const dim = effectiveDim(shown, saved.dim);
  const apply = () => { if (preview) saveAppearance('teacher', { wallpaper: preview, dim: saved.dim }); setPreview(null); };
  return (
    <div className="t-look">
      <div className="t-look-bar" role="status" data-preview={preview ? '' : undefined}>
        {preview
          ? <><span><span className="t-muted">Ko‘rib chiqilmoqda:</span> <strong>{shown.name}</strong></span>
              <span className="t-row"><button type="button" className="primary" id="tLookApply" onClick={apply}><Check size={16} aria-hidden="true" />Qo‘llash</button>
                <button type="button" className="t-btn" id="tLookCancel" onClick={() => setPreview(null)}>Bekor qilish</button></span></>
          : <span><span className="t-muted">Joriy fon:</span> <strong>{current.name}</strong></span>}
      </div>
      <div className="t-look-foot">
        <label className="t-dim">
          <span className="t-dim-head">Fonni xiralashtirish <output>{pct(dim)}</output></span>
          <input type="range" id="tLookDim" min={Math.round(shown.minDim * 100)} max={MAX_DIM * 100} step={5} value={Math.round(dim * 100)} aria-valuetext={pct(dim)}
            onChange={e => saveAppearance('teacher', { wallpaper: saved.wallpaper, dim: Number(e.currentTarget.value) / 100 })} />
          <small className="t-muted">Matn yaxshi o‘qilishi uchun bu fon kamida {pct(shown.minDim)} xiralashtiriladi.</small>
        </label>
        <button type="button" className="t-btn" id="tLookReset" onClick={() => resetAppearance('teacher')}><RotateCcw size={16} aria-hidden="true" />Standart ko‘rinishga qaytarish</button>
      </div>
      <div className="t-wall-grid" role="radiogroup" aria-label="Fon rasmlari">
        {list.map(w => (
          <label key={w.id} className="t-wall-item" data-current={w.id === saved.wallpaper || undefined} data-wallpaper={w.id}>
            <input type="radio" name="t-wallpaper" value={w.id} checked={w.id === shown.id}
              onChange={() => setPreview(w.id === saved.wallpaper ? null : w.id)} />
            <span className="t-wall-thumb"><Thumb wp={w} />{w.id === saved.wallpaper && <span className="t-wall-badge"><Check size={14} aria-hidden="true" />Tanlangan</span>}</span>
            <span className="t-wall-name">{w.name}</span>
          </label>
        ))}
      </div>
      <p className="t-muted t-small">Fon faqat shu brauzerda saqlanadi va o‘qituvchi kabinetida, kirish sahifasi bilan birga, ko‘rinadi. O‘quvchilar sahifasi o‘zgarmaydi.</p>
    </div>
  );
}

/** The gallery exists only while the settings section is open: no thumbnail is requested before, and leaving the
 *  section cancels an unapplied preview. */
function AppearanceSlot() {
  const [slot] = useState(() => document.querySelector<HTMLElement>('[data-react-slot="appearance"]'));
  const section = slot?.closest<HTMLElement>('.t-sec') ?? null;
  const [open, setOpen] = useState(() => !!section && !section.hidden);
  useEffect(() => {
    if (!section) return;
    const o = new MutationObserver(() => { setOpen(!section.hidden); if (section.hidden) setPreview(null); });
    o.observe(section, { attributes: true, attributeFilter: ['hidden'] });
    return () => o.disconnect();
  }, [section]);
  return slot && open ? createPortal(<AppearancePanel />, slot) : null;
}

function Root() {
  const signedIn = useSignedIn();
  useEffect(() => { if (!signedIn) setPreview(null); }, [signedIn]);
  return <><Backdrop signedIn={signedIn} /><Icons /><AppearanceSlot /></>;
}

export function mountReact(slot: HTMLElement) {
  createRoot(slot).render(<Root />);
}
