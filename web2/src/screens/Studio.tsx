import { AnimatePresence, motion } from 'motion/react';
import { Award, Check, Code2, Eye, Frame, Image, Lock, Palette, Sparkles, SlidersHorizontal, Wand2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Scene } from '../components/Scene';
import { AccessibilityControls } from '../components/Shell';
import { Avatar, Bar, Ring, Window } from '../components/ui';
import { ME } from '../data/mock';
import { ACHIEVEMENTS, FRAMES, achievementFor, frameUnlocked, isUnlocked, type Achievement } from '../data/progression';
import { useAppearance, useNav, useToasts } from '../state/stores';
import { themeVars } from '../theme/apply';
import { EDITOR_SCHEMES, THEMES, WALLPAPERS, editorById, themeById, wallpaperById } from '../theme/themes';
import { themeUnlocked } from '../theme/useTheme';

type Tab = 'themes' | 'wallpapers' | 'editor' | 'frames' | 'effects' | 'achievements';
const TABS: Array<{ id: Tab; label: string; Icon: typeof Palette }> = [
  { id: 'themes', label: 'Mavzular', Icon: Palette }, { id: 'wallpapers', label: 'Fon rasmlari', Icon: Image }, { id: 'editor', label: 'Muharrir ranglari', Icon: Code2 },
  { id: 'frames', label: 'Avatar ramkalari', Icon: Frame }, { id: 'effects', label: 'Effektlar va qulaylik', Icon: SlidersHorizontal }, { id: 'achievements', label: 'Yutuqlar', Icon: Award },
];
// Readability-critical schemes (a light paper scheme and the default) are always available.
const ALWAYS_EDITOR = new Set(['kanagawa-wave', 'washi']);
const wallpaperUnlocked = (id: string) => THEMES.some(t => t.wallpaperId === id && themeUnlocked(t.id)) || !!(achievementFor('wallpaper', id) && isUnlocked(achievementFor('wallpaper', id)!));
const editorUnlocked = (id: string) => ALWAYS_EDITOR.has(id) || THEMES.some(t => t.editorSchemeId === id && themeUnlocked(t.id)) || !!(achievementFor('editor', id) && isUnlocked(achievementFor('editor', id)!));
const lockReason = (kind: 'theme' | 'wallpaper' | 'editor' | 'frame', id: string) => {
  const a = kind === 'frame' ? ACHIEVEMENTS.find(x => x.id === FRAMES.find(f => f.id === id)?.unlock) : achievementFor(kind, id) ?? (kind !== 'theme' ? achievementFor('theme', THEMES.find(t => (kind === 'wallpaper' ? t.wallpaperId : t.editorSchemeId) === id)?.id ?? '') : undefined);
  return a;
};

function LockChip({ a }: { a?: Achievement }) {
  if (!a) return null;
  return (
    <div className="mt-2">
      <div className="flex items-center justify-between gap-2 text-[0.7rem]"><span className="flex min-w-0 items-center gap-1 text-muted"><Lock size={11} className="shrink-0" /><span className="truncate">{a.title}</span></span><span className="font-mono text-faint tabular">{a.current}/{a.goal}</span></div>
      <Bar value={a.current / a.goal} className="mt-1 h-1" color="var(--c-highlight)" />
    </div>
  );
}

export default function Studio() {
  const { arg } = useNav();
  const ap = useAppearance(), push = useToasts(s => s.push);
  const [tab, setTab] = useState<Tab>(arg === 'achievements' ? 'achievements' : 'themes');
  const [dTheme, setDTheme] = useState(ap.themeId);
  const [dWall, setDWall] = useState<string | null>(ap.wallpaperId);
  const [dEditor, setDEditor] = useState<string | null>(ap.editorId);
  const [dFrame, setDFrame] = useState(ap.frameId);
  const theme = themeById(dTheme), wall = wallpaperById(dWall ?? theme.wallpaperId), editor = editorById(dEditor ?? theme.editorSchemeId);
  const scoped = useMemo(() => themeVars(theme, editor, { ...ap.effects, wallpaperDim: 0 }) as React.CSSProperties, [theme, editor, ap.effects]);
  const locked = [!themeUnlocked(dTheme) && 'theme', dWall && !wallpaperUnlocked(dWall) && 'wallpaper', dEditor && !editorUnlocked(dEditor) && 'editor', !frameUnlocked(dFrame) && 'frame'].filter(Boolean);
  const changed = dTheme !== ap.themeId || dWall !== ap.wallpaperId || dEditor !== ap.editorId || dFrame !== ap.frameId;
  const apply = () => { ap.set({ themeId: dTheme, wallpaperId: dWall, editorId: dEditor, frameId: dFrame, preview: null }); push({ kind: 'success', title: 'Ko‘rinish saqlandi', body: `${theme.name} · ${wall.name}` }); };
  const unlockedCount = ACHIEVEMENTS.filter(isUnlocked).length;

  return (
    <div className="grid min-h-0 flex-1 gap-[var(--win-gap)] overflow-auto p-[var(--win-gap)] lg:grid-cols-[14.5rem_1fr] xl:grid-cols-[14.5rem_1fr_27rem] xl:overflow-hidden">
      <Window title="~/rice-studio" kanji="彩" icon={<Wand2 />} bodyClassName="flex flex-col p-2" className="lg:row-span-2 xl:row-span-1">
        <nav className="space-y-0.5" aria-label="Rice Studio bo‘limlari">
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined} className={'relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[0.86rem] transition-colors ' + (tab === t.id ? 'text-ink' : 'text-muted hover:bg-ink/5 hover:text-ink')}>
              {tab === t.id && <motion.span layoutId="studio-tab" className="absolute inset-0 rounded-lg bg-accent/14 ring-1 ring-accent/35" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <t.Icon size={15} className="relative" /><span className="relative">{t.label}</span>
              {t.id === 'achievements' && <span className="relative ml-auto font-mono text-[0.7rem] text-faint">{unlockedCount}/{ACHIEVEMENTS.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto rounded-lg border border-dashed border-line-strong p-3 text-[0.74rem] text-muted">
          <p className="font-medium text-ink">Kolleksiya</p>
          <p className="mt-1">{THEMES.filter(t => themeUnlocked(t.id)).length}/{THEMES.length} mavzu · {WALLPAPERS.filter(w => wallpaperUnlocked(w.id)).length}/{WALLPAPERS.length} fon · {FRAMES.filter(f => frameUnlocked(f.id)).length}/{FRAMES.length} ramka</p>
          <p className="mt-2 text-faint">Yangi bezaklar o‘qish yutuqlari orqali ochiladi.</p>
        </div>
      </Window>

      <Window title={'~/rice-studio/' + tab} icon={<Sparkles />} bodyClassName="min-h-0 overflow-auto p-4" className="min-h-[30rem]">
        <AnimatePresence mode="wait">
          <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.18 }}>
            {tab === 'themes' && (
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                {THEMES.map(t => {
                  const open = themeUnlocked(t.id), sel = dTheme === t.id, worn = ap.themeId === t.id;
                  return (
                    <button key={t.id} onClick={() => { setDTheme(t.id); setDWall(null); setDEditor(null); }} aria-pressed={sel} className={'group overflow-hidden rounded-xl border text-left transition-all hover:-translate-y-0.5 ' + (sel ? 'border-accent ring-2 ring-accent/40' : 'hair hover:border-line-strong')}>
                      <div className="relative aspect-[16/9] overflow-hidden">
                        <Scene spec={wallpaperById(t.wallpaperId)} mini className={'h-full w-full transition-transform duration-700 group-hover:scale-105 ' + (open ? '' : 'saturate-[0.35]')} />
                        <div className="absolute inset-x-0 bottom-0 flex gap-1 p-2">{[t.colors.accent, t.colors.accent2, t.colors.highlight, t.colors.success, t.colors.danger].map((c, n) => <span key={n} className="h-1.5 flex-1 rounded-full" style={{ background: c }} />)}</div>
                        <span className="kanji absolute top-2 right-3 text-[1.6rem] text-white/85 [text-shadow:0_2px_10px_rgb(0_0_0/0.6)]">{t.kanji}</span>
                        {!open && <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full bg-black/55 text-white"><Lock size={13} /></span>}
                        {worn && <span className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[0.68rem] font-semibold text-accent-ink"><Check size={11} />Kiyilgan</span>}
                      </div>
                      <div className="p-3">
                        <p className="font-semibold">{t.name}</p>
                        <p className="mt-0.5 line-clamp-2 text-[0.76rem] text-muted">{t.tagline}</p>
                        {open ? <p className="mt-2 text-[0.7rem] text-ok">{t.unlock.kind === 'default' ? 'Hammaga ochiq' : 'Ochilgan'}</p> : <LockChip a={lockReason('theme', t.id)} />}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            {tab === 'wallpapers' && (
              <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                <button onClick={() => setDWall(null)} aria-pressed={dWall === null} className={'grid aspect-[16/9] place-items-center rounded-xl border border-dashed text-center text-[0.82rem] text-muted ' + (dWall === null ? 'border-accent text-ink' : 'border-line-strong')}><span><Palette className="mx-auto mb-1" size={18} />Mavzuga mos fon<br /><span className="text-faint">{wallpaperById(theme.wallpaperId).name}</span></span></button>
                {WALLPAPERS.map(w => {
                  const open = wallpaperUnlocked(w.id), sel = dWall === w.id;
                  return (
                    <button key={w.id} onClick={() => setDWall(w.id)} aria-pressed={sel} className={'group overflow-hidden rounded-xl border text-left ' + (sel ? 'border-accent ring-2 ring-accent/40' : 'hair hover:border-line-strong')}>
                      <div className="relative aspect-[16/9] overflow-hidden"><Scene spec={w} mini className={'h-full w-full transition-transform duration-700 group-hover:scale-105 ' + (open ? '' : 'saturate-[0.35] brightness-75')} />{!open && <span className="absolute top-2 left-2 grid size-7 place-items-center rounded-full bg-black/55 text-white"><Lock size={13} /></span>}<span className="kanji absolute top-2 right-3 text-xl text-white/85">{w.kanji}</span></div>
                      <div className="px-3 py-2"><p className="text-[0.86rem] font-medium">{w.name}</p>{!open && <LockChip a={lockReason('wallpaper', w.id)} />}</div>
                    </button>
                  );
                })}
              </div>
            )}
            {tab === 'editor' && (
              <div className="grid gap-3 md:grid-cols-2">
                <button onClick={() => setDEditor(null)} aria-pressed={dEditor === null} className={'rounded-xl border border-dashed p-4 text-left text-[0.84rem] ' + (dEditor === null ? 'border-accent' : 'border-line-strong text-muted')}>Mavzuga mos ranglar<br /><span className="text-faint">{editorById(theme.editorSchemeId).name}</span></button>
                {EDITOR_SCHEMES.map(e => {
                  const open = editorUnlocked(e.id), sel = dEditor === e.id;
                  return (
                    <button key={e.id} onClick={() => setDEditor(e.id)} aria-pressed={sel} className={'overflow-hidden rounded-xl border text-left ' + (sel ? 'border-accent ring-2 ring-accent/40' : 'hair hover:border-line-strong')}>
                      <pre className={'p-3 font-mono text-[0.78rem] leading-relaxed ' + (open ? '' : 'opacity-60')} style={{ background: e.bg, color: e.fg }}>
                        <span style={{ color: e.comment }}>/* {e.name} */</span>{'\n'}<span style={{ color: e.tag }}>.neon</span> <span style={{ color: e.punct }}>{'{'}</span>{'\n'}{'  '}<span style={{ color: e.property }}>text-shadow</span><span style={{ color: e.punct }}>:</span> <span style={{ color: e.number }}>0 0 8px</span> <span style={{ color: e.string }}>#facc15</span><span style={{ color: e.punct }}>;</span>{'\n'}<span style={{ color: e.punct }}>{'}'}</span>
                      </pre>
                      <div className="flex items-center justify-between px-3 py-2 text-[0.8rem]"><span className="font-medium">{e.name}</span>{ALWAYS_EDITOR.has(e.id) ? <span className="text-[0.7rem] text-ok">Har doim ochiq</span> : !open && <Lock size={13} className="text-faint" />}</div>
                      {!open && <div className="px-3 pb-3"><LockChip a={lockReason('editor', e.id)} /></div>}
                    </button>
                  );
                })}
              </div>
            )}
            {tab === 'frames' && (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                {FRAMES.map(f => {
                  const open = frameUnlocked(f.id), sel = dFrame === f.id;
                  return (
                    <button key={f.id} onClick={() => setDFrame(f.id)} aria-pressed={sel} className={'flex flex-col items-center rounded-xl border p-5 ' + (sel ? 'border-accent ring-2 ring-accent/40' : 'hair hover:border-line-strong')}>
                      <span className={open ? '' : 'opacity-50 grayscale'}><Avatar name={ME.name} size={64} frame={f.id} /></span>
                      <p className="mt-3 text-[0.86rem] font-medium">{f.name}</p>
                      {open ? <p className="text-[0.7rem] text-ok">Ochilgan</p> : <div className="w-full"><LockChip a={ACHIEVEMENTS.find(a => a.id === f.unlock)} /></div>}
                    </button>
                  );
                })}
              </div>
            )}
            {tab === 'effects' && (
              <div className="max-w-xl">
                <p className="mb-2 rounded-lg bg-ok/10 px-3 py-2 text-[0.8rem] text-ok">Qulaylik sozlamalari hech qachon qulflanmaydi va har qanday mavzu bilan ishlaydi.</p>
                <AccessibilityControls />
              </div>
            )}
            {tab === 'achievements' && <AchievementGrid />}
          </motion.div>
        </AnimatePresence>
      </Window>

      {/* Live preview: the draft theme is applied only inside this frame through scoped CSS variables. */}
      <Window title="~/oldindan-ko‘rish" icon={<Eye />} bodyClassName="flex flex-col gap-3 p-3" className="lg:col-start-2 xl:col-start-3">
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl border hair" style={scoped}>
          <Scene spec={wall} mini className="absolute inset-0 h-full w-full" />
          <div className="absolute inset-x-2 top-2 flex h-6 items-center gap-1.5 rounded-md px-2 font-mono text-[0.6rem]" style={{ background: 'color-mix(in oklab, var(--c-surface) 80%, transparent)', color: 'var(--c-ink)', boxShadow: 'inset 0 0 0 1px var(--c-line)' }}>
            <span className="kanji" style={{ color: 'var(--c-highlight)' }}>学</span>{['一', '二', '三'].map((n, k) => <span key={n} className="kanji rounded px-1" style={k === 0 ? { background: 'var(--c-accent)', color: 'var(--c-accent-ink)' } : { color: 'var(--c-ink-muted)' }}>{n}</span>)}<span className="ml-auto">15:11</span>
          </div>
          <div className="win absolute top-10 left-3 w-[58%] p-2" data-active="true">
            <p className="font-mono text-[0.55rem]" style={{ color: 'var(--c-ink-muted)' }}>~/style.css</p>
            <pre className="mt-1 rounded p-1.5 font-mono text-[0.58rem] leading-snug" style={{ background: 'var(--ed-bg)', color: 'var(--ed-fg)' }}><span style={{ color: 'var(--ed-tag)' }}>.neon</span> {'{'}{'\n'} <span style={{ color: 'var(--ed-property)' }}>color</span>: <span style={{ color: 'var(--ed-number)' }}>#fde68a</span>;{'\n'}{'}'}</pre>
            <div className="mt-1.5 flex gap-1"><span className="rounded px-1.5 py-0.5 text-[0.55rem] font-semibold" style={{ background: 'var(--c-accent)', color: 'var(--c-accent-ink)' }}>Davom etish</span><span className="rounded px-1.5 py-0.5 text-[0.55rem]" style={{ color: 'var(--c-ink)', boxShadow: 'inset 0 0 0 1px var(--c-line-strong)' }}>Kurslar</span></div>
          </div>
          <div className="win absolute right-3 bottom-3 flex items-center gap-2 p-2">
            <Ring value={0.36} size={34} stroke={4} label="CSS 36%"><span className="font-mono text-[0.5rem]" style={{ color: 'var(--c-ink)' }}>36%</span></Ring>
            <Avatar name={ME.name} size={26} frame={dFrame} />
          </div>
        </div>
        <div>
          <p className="flex items-baseline gap-2 text-[1.05rem] font-semibold">{theme.name} <span className="kanji text-gold">{theme.kanji}</span></p>
          <p className="text-[0.78rem] text-muted">{wall.name} · {editor.name} · {FRAMES.find(f => f.id === dFrame)?.name} ramka</p>
        </div>
        <ul className="divide-y divide-line rounded-lg border hair text-[0.8rem]">
          {([['Mavzu', theme.name, themeUnlocked(dTheme)], ['Fon rasmi', wall.name + (dWall ? '' : ' (mavzuga mos)'), !dWall || wallpaperUnlocked(dWall)], ['Muharrir', editor.name + (dEditor ? '' : ' (mavzuga mos)'), !dEditor || editorUnlocked(dEditor)], ['Avatar ramkasi', FRAMES.find(f => f.id === dFrame)?.name ?? '', frameUnlocked(dFrame)]] as const).map(([k, v, ok]) => (
            <li key={k} className="flex items-center gap-3 px-3 py-2"><span className="w-28 shrink-0 text-muted">{k}</span><span className="min-w-0 flex-1 truncate">{v}</span>{ok ? <Check size={14} className="text-ok" /> : <Lock size={13} className="text-warn" />}</li>
          ))}
        </ul>
        <p className="text-[0.74rem] text-faint">Qismlar bir-biriga mos: istalgan mavzuga istalgan ochilgan fon, muharrir ranglari va ramkani qo‘shish mumkin.</p>
        {locked.length > 0 && <p className="flex items-start gap-2 rounded-lg bg-warn/10 px-3 py-2 text-[0.78rem] text-warn"><Lock size={14} className="mt-0.5 shrink-0" />Tanlovda qulflangan qism bor. Uni ko‘rib chiqishingiz mumkin, lekin kiyish uchun avval yutuqni oching.</p>}
        <div className="mt-auto flex flex-wrap gap-2">
          <button className="btn flex-1" onClick={() => ap.set({ preview: ap.preview === dTheme ? null : dTheme })}><Eye size={15} />{ap.preview === dTheme ? 'Sinovni tugatish' : 'Butun ekranda sinash'}</button>
          <button className="btn flex-1" data-variant="primary" disabled={!changed || locked.length > 0} onClick={apply}><Check size={15} />Kiyish</button>
        </div>
      </Window>
    </div>
  );
}

const TIER: Record<Achievement['tier'], string> = { ink: 'var(--c-ink-muted)', bronze: '#d19a66', silver: '#c0c6d6', gold: 'var(--c-highlight)' };
function AchievementGrid() {
  const push = useToasts(s => s.push);
  const next = ACHIEVEMENTS.find(a => !isUnlocked(a))!;
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border hair bg-surface-alt/40 p-4">
        <Ring value={ACHIEVEMENTS.filter(isUnlocked).length / ACHIEVEMENTS.length} size={56} stroke={5} color="var(--c-highlight)" label="Ochilgan yutuqlar"><span className="font-mono text-[0.72rem] tabular">{ACHIEVEMENTS.filter(isUnlocked).length}/{ACHIEVEMENTS.length}</span></Ring>
        <div className="min-w-0 flex-1"><p className="font-semibold">Yutuqlar</p><p className="text-[0.78rem] text-muted">Har bir yutuq ko‘rinish kolleksiyangizga yangi bezak qo‘shadi. Yutuqlar faqat haqiqiy o‘qish natijalaridan hisoblanadi.</p></div>
        <button className="btn" data-size="sm" onClick={() => push({ kind: 'achievement', title: next.title, body: 'Mukofot: ' + next.reward.label, kanji: next.kanji })}><Sparkles size={14} />Prototip: bildirishnoma</button>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-2 2xl:grid-cols-3">
        {ACHIEVEMENTS.map((a, k) => {
          const open = isUnlocked(a);
          return (
            <motion.div key={a.id} className={'relative overflow-hidden rounded-xl border p-3.5 ' + (open ? '' : 'border-dashed')} style={{ borderColor: open ? `color-mix(in oklab, ${TIER[a.tier]} 45%, transparent)` : undefined }} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.025 }}>
              {open && <span aria-hidden="true" className="absolute -top-8 -right-8 size-24 rounded-full blur-2xl" style={{ background: `color-mix(in oklab, ${TIER[a.tier]} 30%, transparent)` }} />}
              <div className="relative flex items-start gap-3">
                <span aria-hidden="true" className={'kanji grid size-11 shrink-0 place-items-center rounded-lg text-[1.35rem] ' + (open ? '' : 'opacity-40 grayscale')} style={{ background: `color-mix(in oklab, ${TIER[a.tier]} 16%, transparent)`, color: TIER[a.tier] }}>{a.kanji}</span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-semibold">{a.title}{open ? <Check size={14} className="text-ok" /> : <Lock size={12} className="text-faint" />}</p>
                  <p className="text-[0.76rem] text-muted">{a.detail}</p>
                </div>
              </div>
              <div className="relative mt-3">
                <div className="mb-1 flex justify-between font-mono text-[0.68rem] text-faint"><span>{a.reward.label}</span><span className="tabular">{a.current}/{a.goal}</span></div>
                <Bar value={a.current / a.goal} className="h-1" color={open ? 'var(--c-success)' : TIER[a.tier]} />
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
