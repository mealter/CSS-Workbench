import { memo, useState } from 'react';
import type { WallpaperSpec } from '../theme/types';
import { Scene } from './Scene';

/*
  Painted wallpapers. Drop optimised files into src/assets/art/ named
      <wallpaper-id>-<width>.avif   and/or   <wallpaper-id>-<width>.webp   (widths e.g. 1280, 1920, 2560)
      <wallpaper-id>-lqip.webp      a ~32 px wide preview, inlined, shown blurred while the real file loads
  and that wallpaper switches from the procedural placeholder to the painting automatically.
  docs/frontend-2/ARTWORK-BRIEF.md lists the scenes, composition rules and size budget.
*/
const FILES = import.meta.glob('../assets/art/*.{avif,webp,jpg}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const LQIP = import.meta.glob('../assets/art/*-lqip.webp', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;

interface Art { avif: string; webp: string; fallback: string; lqip?: string; focus: string }
const cache = new Map<string, Art | null>();
function artFor(spec: WallpaperSpec): Art | null {
  if (cache.has(spec.id)) return cache.get(spec.id)!;
  const pick = (ext: string) => Object.entries(FILES)
    .map(([p, url]) => { const m = p.match(new RegExp(`/${spec.id}-(\\d+)\\.${ext}$`)); return m ? { w: +m[1], url } : null; })
    .filter((x): x is { w: number; url: string } => !!x).sort((a, b) => a.w - b.w);
  const avif = pick('avif'), webp = pick('webp'), jpg = pick('jpg');
  const set = (l: Array<{ w: number; url: string }>) => l.map(x => `${x.url} ${x.w}w`).join(', ');
  const any = avif.length || webp.length || jpg.length;
  const fallbackList = webp.length ? webp : jpg.length ? jpg : avif;
  const art = any ? { avif: set(avif), webp: set(webp.length ? webp : jpg), fallback: fallbackList[Math.min(1, fallbackList.length - 1)].url, lqip: LQIP[`../assets/art/${spec.id}-lqip.webp`], focus: spec.focus ?? '60% 50%' } : null;
  cache.set(spec.id, art);
  return art;
}
export const hasArt = (spec: WallpaperSpec) => !!artFor(spec);

/** Painting if one is bundled for this wallpaper, otherwise the procedural placeholder. */
export const Artwork = memo(function Artwork({ spec, mini = false, grain = false, className = '' }: { spec: WallpaperSpec; mini?: boolean; grain?: boolean; className?: string }) {
  const art = artFor(spec);
  const [loaded, setLoaded] = useState(false);
  if (!art) return <Scene spec={spec} mini={mini} grain={grain} className={className} />;
  const sizes = mini ? '320px' : '100vw';
  return (
    <div className={'relative overflow-hidden ' + className} style={art.lqip ? { backgroundImage: `url(${art.lqip})`, backgroundSize: 'cover', backgroundPosition: art.focus } : { background: spec.sky[spec.sky.length - 1] }}>
      {art.lqip && !loaded && <div className="absolute inset-0 backdrop-blur-2xl" />}
      <picture>
        {art.avif && <source type="image/avif" srcSet={art.avif} sizes={sizes} />}
        {art.webp && <source type="image/webp" srcSet={art.webp} sizes={sizes} />}
        <img src={art.fallback} alt="" decoding="async" loading={mini ? 'lazy' : 'eager'} fetchPriority={mini ? 'low' : 'high'} onLoad={() => setLoaded(true)}
          className="absolute inset-0 h-full w-full object-cover transition-opacity duration-700" style={{ objectPosition: art.focus, opacity: loaded ? 1 : 0 }} />
      </picture>
    </div>
  );
});
