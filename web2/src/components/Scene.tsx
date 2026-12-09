import { memo, useId, useMemo } from 'react';
import type { WallpaperSpec } from '../theme/types';

// Procedural landscape artwork. Everything is generated from a seed and the wallpaper spec, so
// the bundle ships no images and every theme gets its own scene from the same drawing code.
const W = 1920, H = 1080;

function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Midpoint-displacement ridgeline, closed to the bottom of the frame. */
function ridge(seed: number, base: number, amp: number, rough: number, bottom = H) {
  const r = rng(seed); const n = 128; const ys = new Array(n + 1).fill(0);
  ys[0] = base + (r() - 0.5) * amp; ys[n] = base + (r() - 0.5) * amp;
  for (let step = n; step > 1; step /= 2) {
    const scale = amp * Math.pow(rough, Math.log2(n / step));
    for (let i = step / 2; i < n; i += step) ys[i] = (ys[i - step / 2] + ys[i + step / 2]) / 2 + (r() - 0.5) * scale;
  }
  let d = `M0 ${bottom} L0 ${ys[0].toFixed(1)}`;
  for (let i = 1; i <= n; i++) d += ` L${((i / n) * W).toFixed(1)} ${ys[i].toFixed(1)}`;
  return d + ` L${W} ${bottom} Z`;
}

function pine(x: number, y: number, h: number, r: () => number) {
  // Layered jagged cone with a thin trunk.
  let d = `M${x - 2} ${y} L${x - 2} ${y - h * 0.15} L${x + 2} ${y - h * 0.15} L${x + 2} ${y} Z`;
  const tiers = 5 + Math.floor(r() * 3);
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, w = h * (0.34 - t * 0.27) * (0.9 + r() * 0.2), top = y - h * (0.12 + t * 0.85), bot = top + h * 0.28;
    d += ` M${x} ${top - h * 0.1} L${x + w} ${bot} L${x + w * 0.35} ${bot - h * 0.03} L${x + w * 0.6} ${bot + h * 0.02} L${x} ${bot - h * 0.04} L${x - w * 0.6} ${bot + h * 0.02} L${x - w * 0.35} ${bot - h * 0.03} L${x - w} ${bot} Z`;
  }
  return d;
}

function pagoda(x: number, y: number, s: number) {
  let d = '';
  const tiers = 5;
  for (let i = 0; i < tiers; i++) {
    const w = s * (1 - i * 0.13), by = y - i * s * 0.42, bh = s * 0.22;
    d += `M${x - w * 0.36} ${by} L${x - w * 0.36} ${by - bh} L${x + w * 0.36} ${by - bh} L${x + w * 0.36} ${by} Z`;
    // curved roof with upturned eaves
    d += ` M${x - w * 0.72} ${by - bh + s * 0.02} Q${x - w * 0.4} ${by - bh - s * 0.02} ${x - w * 0.3} ${by - bh - s * 0.16} L${x + w * 0.3} ${by - bh - s * 0.16} Q${x + w * 0.4} ${by - bh - s * 0.02} ${x + w * 0.72} ${by - bh + s * 0.02} Q${x} ${by - bh - s * 0.05} ${x - w * 0.72} ${by - bh + s * 0.02} Z`;
  }
  const top = y - tiers * s * 0.42 - s * 0.1;
  d += ` M${x - 2} ${top + s * 0.2} L${x - 1} ${top - s * 0.55} L${x + 1} ${top - s * 0.55} L${x + 2} ${top + s * 0.2} Z`;
  return d;
}

function torii(x: number, y: number, s: number) {
  const pw = s * 0.07;
  return [
    `M${x - s * 0.42} ${y} L${x - s * 0.38} ${y - s * 0.95} L${x - s * 0.38 + pw} ${y - s * 0.95} L${x - s * 0.42 + pw} ${y} Z`,
    `M${x + s * 0.42} ${y} L${x + s * 0.38} ${y - s * 0.95} L${x + s * 0.38 - pw} ${y - s * 0.95} L${x + s * 0.42 - pw} ${y} Z`,
    `M${x - s * 0.62} ${y - s * 1.02} Q${x} ${y - s * 0.95} ${x + s * 0.62} ${y - s * 1.02} L${x + s * 0.66} ${y - s * 1.12} Q${x} ${y - s * 1.04} ${x - s * 0.66} ${y - s * 1.12} Z`,
    `M${x - s * 0.5} ${y - s * 0.8} L${x + s * 0.5} ${y - s * 0.8} L${x + s * 0.5} ${y - s * 0.86} L${x - s * 0.5} ${y - s * 0.86} Z`,
    `M${x - s * 0.03} ${y - s * 0.86} L${x + s * 0.03} ${y - s * 0.86} L${x + s * 0.03} ${y - s * 1.0} L${x - s * 0.03} ${y - s * 1.0} Z`,
  ].join(' ');
}

function bamboo(x0: number, r: () => number) {
  let d = '';
  for (let i = 0; i < 7; i++) {
    const x = x0 + i * 34 + r() * 18, w = 7 + r() * 5, lean = (r() - 0.3) * 40;
    for (let y = H; y > -40; y -= 90 + r() * 40) {
      const y2 = Math.max(-60, y - 86), lx = lean * (1 - y / H), lx2 = lean * (1 - y2 / H);
      d += `M${x + lx} ${y} L${x + lx2} ${y2 + 4} L${x + lx2 + w} ${y2 + 4} L${x + lx + w} ${y} Z `;
      if (r() > 0.55) { const s = r() > 0.5 ? 1 : -1; d += `M${x + lx2 + w / 2} ${y2 + 6} q${s * 40} ${-6} ${s * 78} ${18} q${-s * 40} ${-2} ${-s * 78} ${-18} Z `; }
    }
  }
  return d;
}

function city(r: () => number, base: number) {
  const blocks: Array<{ x: number; w: number; h: number }> = [];
  for (let x = -20; x < W; ) { const w = 40 + r() * 90; blocks.push({ x, w, h: 90 + Math.pow(r(), 1.6) * 330 }); x += w + r() * 8; }
  const windows: Array<[number, number, number]> = [];
  for (const b of blocks) for (let y = base - b.h + 14; y < base - 12; y += 13) for (let x = b.x + 6; x < b.x + b.w - 8; x += 11) if (r() > 0.72) windows.push([x, y, 0.25 + r() * 0.75]);
  return { blocks, windows };
}

export const Scene = memo(function Scene({ spec, mini = false, grain = false, className = '' }: { spec: WallpaperSpec; mini?: boolean; grain?: boolean; className?: string }) {
  const uid = useId().replace(/:/g, '');
  const id = (k: string) => `${uid}-${k}`;
  const art = useMemo(() => {
    const r = rng(spec.id.length * 7919 + spec.id.charCodeAt(0));
    const stars = Array.from({ length: Math.round(spec.stars * (mini ? 90 : 260)) }, () => [r() * W, Math.pow(r(), 1.5) * H * 0.55, 0.4 + r() * 1.3, 0.25 + r() * 0.75]);
    const horizon = spec.water ? H * 0.7 : H * 0.84;
    const ridges = spec.ridges.map((_, i) => ridge(17 + i * 31 + spec.id.length, H * (0.42 + i * 0.062), 200 - i * 28, 0.56 + i * 0.03, spec.water && i === spec.ridges.length - 1 ? horizon + 4 : H));
    const pines: string[] = [];
    if (spec.scene !== 'tokyo' && spec.scene !== 'overclock') {
      for (let i = 0; i < 11; i++) pines.push(pine(20 + i * 34 + r() * 20, horizon + 30 + r() * 40, 140 + r() * 140, r));
      for (let i = 0; i < 6; i++) pines.push(pine(W - 30 - i * 40 - r() * 30, horizon + 40 + r() * 30, 120 + r() * 120, r));
    }
    const shimmer = Array.from({ length: mini ? 20 : 70 }, () => [r() * W, horizon + 10 + Math.pow(r(), 0.7) * (H - horizon), 20 + r() * 120]);
    const lanterns = Array.from({ length: 9 }, () => [300 + r() * 1300, horizon - 6 - r() * 30]);
    const petals = Array.from({ length: mini ? 18 : 70 }, () => [r() * W, r() * H, 3 + r() * 5, r() * 180]);
    const town = spec.structures.includes('city') ? city(r, horizon) : null;
    const bam = spec.structures.includes('bamboo') ? bamboo(W - 300, r) : '';
    return { stars, horizon, ridges, pines, shimmer, lanterns, petals, town, bam };
  }, [spec, mini]);
  const { horizon } = art;
  const sun = spec.sun;
  const fujiX = W * (sun && sun.x > 0.5 ? 0.38 : 0.62);
  const has = (s: WallpaperSpec['structures'][number]) => spec.structures.includes(s);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id('sky')} x1="0" y1="0" x2="0" y2="1">
          {spec.sky.map((c, i) => <stop key={i} offset={i / (spec.sky.length - 1) * 0.6} stopColor={c} />)}
        </linearGradient>
        {sun && <radialGradient id={id('glow')}><stop offset="0" stopColor={sun.glow} stopOpacity="0.55" /><stop offset="0.35" stopColor={sun.glow} stopOpacity="0.16" /><stop offset="1" stopColor={sun.glow} stopOpacity="0" /></radialGradient>}
        <linearGradient id={id('cloud')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={spec.mist} stopOpacity="0" /><stop offset="0.3" stopColor={spec.mist} stopOpacity="0.9" /><stop offset="0.75" stopColor={spec.mist} stopOpacity="0.7" /><stop offset="1" stopColor={spec.mist} stopOpacity="0" /></linearGradient>
        <radialGradient id={id('hz')}><stop offset="0" stopColor={spec.sky[spec.sky.length - 1]} stopOpacity="0.55" /><stop offset="1" stopColor={spec.sky[spec.sky.length - 1]} stopOpacity="0" /></radialGradient>
        <linearGradient id={id('fs')} x1="0" y1="0" x2="1" y2="0"><stop offset="0.3" stopColor="#fff" stopOpacity="0.06" /><stop offset="0.52" stopColor="#000" stopOpacity="0.08" /><stop offset="0.62" stopColor="#000" stopOpacity="0.2" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></linearGradient>
        <linearGradient id={id('snow')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="1" stopColor={spec.mist} stopOpacity="0.55" /></linearGradient>
        <linearGradient id={id('mist')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={spec.mist} stopOpacity="0" /><stop offset="0.55" stopColor={spec.mist} stopOpacity="0.26" /><stop offset="1" stopColor={spec.mist} stopOpacity="0" /></linearGradient>
        <linearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={spec.sky[3]} stopOpacity="0.55" /><stop offset="0.25" stopColor={spec.water ?? '#000'} /><stop offset="1" stopColor={spec.silhouette} /></linearGradient>
        <radialGradient id={id('vig')} cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.55" /></radialGradient>
        <linearGradient id={id('aur')} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={spec.accent} stopOpacity="0" /><stop offset="0.3" stopColor={spec.accent} stopOpacity="0.5" /><stop offset="0.7" stopColor={spec.mist} stopOpacity="0.45" /><stop offset="1" stopColor={spec.mist} stopOpacity="0" /></linearGradient>
        <filter id={id('soft')} x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation={mini ? 10 : 28} /></filter>
        {grain && !mini && <filter id={id('grain')}><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.09 0" /></filter>}
        {has('grid') && sun && <mask id={id('stripes')}><rect width={W} height={H} fill="#fff" />{[0, 1, 2, 3, 4, 5].map(i => <rect key={i} x="0" y={sun.y * H + 10 + i * i * 7 + i * 6} width={W} height={3 + i * 2} fill="#000" />)}</mask>}
      </defs>
      <rect width={W} height={H} fill={`url(#${id('sky')})`} />
      {art.stars.map(([x, y, s, o], i) => <circle key={i} cx={x} cy={y} r={s} fill="#fff" opacity={o * 0.8} />)}
      {has('aurora') && <g filter={`url(#${id('soft')})`} opacity="0.75">
        <path d={`M-100 ${H * 0.3} C ${W * 0.25} ${H * 0.12}, ${W * 0.45} ${H * 0.38}, ${W * 0.7} ${H * 0.18} S ${W * 1.05} ${H * 0.2}, ${W + 100} ${H * 0.1} L ${W + 100} ${H * 0.2} C ${W * 0.8} ${H * 0.32}, ${W * 0.5} ${H * 0.44}, ${W * 0.25} ${H * 0.3} S -100 ${H * 0.4}, -100 ${H * 0.4} Z`} fill={`url(#${id('aur')})`} />
      </g>}
      {has('planet') && <g>
        <circle cx={W * 0.7} cy={H * 0.3} r="150" fill={spec.ridges[0]} opacity="0.9" />
        <circle cx={W * 0.7 - 40} cy={H * 0.3 - 40} r="150" fill={spec.mist} opacity="0.18" />
        <ellipse cx={W * 0.7} cy={H * 0.3} rx="260" ry="46" fill="none" stroke={spec.accent} strokeOpacity="0.55" strokeWidth="5" transform={`rotate(-14 ${W * 0.7} ${H * 0.3})`} />
      </g>}
      <ellipse cx={W * 0.5} cy={H * 0.5} rx={W * 0.7} ry={H * 0.2} fill={`url(#${id('hz')})`} />
      {sun && <g>
        <circle cx={sun.x * W} cy={sun.y * H} r={sun.r * 1.18} fill="none" stroke={sun.color} strokeOpacity="0.18" strokeWidth="2" />
        <circle cx={sun.x * W} cy={sun.y * H} r={sun.r * 5} fill={`url(#${id('glow')})`} />
        <circle cx={sun.x * W} cy={sun.y * H} r={sun.r} fill={sun.color} opacity="0.95" mask={has('grid') ? `url(#${id('stripes')})` : undefined} />
        {!has('grid') && [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.15], [-0.05, 0.42, 0.1], [0.4, -0.35, 0.09]].map(([dx, dy, rr], i) => <circle key={i} cx={sun.x * W + dx * sun.r} cy={sun.y * H + dy * sun.r} r={rr * sun.r} fill={spec.sky[1]} opacity="0.035" />)}
      </g>}
      {!mini && !has('grid') && !has('city') && <g>{[[0.2, 0.05, 0.3, 0.16], [0.3, 0.6, 0.26, 0.12], [0.12, 0.56, 0.18, 0.1]].map(([y, x, w, o], i) => <g key={i} opacity={o * 1.6}><path d={`M${W * x} ${H * y + 6} C ${W * (x + w * 0.2)} ${H * y - 4}, ${W * (x + w * 0.8)} ${H * y - 4}, ${W * (x + w)} ${H * y + 6} C ${W * (x + w * 0.8)} ${H * y + 9}, ${W * (x + w * 0.2)} ${H * y + 9}, ${W * x} ${H * y + 6} Z`} fill={`url(#${id('cloud')})`} /><path d={`M${W * x + 90} ${H * y + 22} C ${W * (x + w * 0.3)} ${H * y + 16}, ${W * (x + w * 0.6)} ${H * y + 16}, ${W * (x + w * 0.72)} ${H * y + 22} C ${W * (x + w * 0.6)} ${H * y + 25}, ${W * (x + w * 0.3)} ${H * y + 25}, ${W * x + 90} ${H * y + 22} Z`} fill={`url(#${id('cloud')})`} /></g>)}</g>}
      {spec.fuji && <g>
        <path d={`M${fujiX - 760} ${H * 0.66} Q${fujiX - 300} ${H * 0.5} ${fujiX - 62} ${H * 0.245} L${fujiX + 62} ${H * 0.245} Q${fujiX + 300} ${H * 0.5} ${fujiX + 760} ${H * 0.66} Z`} fill={spec.ridges[0]} />
        <path d={`M${fujiX - 760} ${H * 0.66} Q${fujiX - 300} ${H * 0.5} ${fujiX - 62} ${H * 0.245} L${fujiX + 62} ${H * 0.245} Q${fujiX + 300} ${H * 0.5} ${fujiX + 760} ${H * 0.66} Z`} fill={`url(#${id('fs')})`} />
        <path d={`M${fujiX - 62} ${H * 0.245} L${fujiX + 62} ${H * 0.245} Q${fujiX + 110} ${H * 0.29} ${fujiX + 165} ${H * 0.345} L${fujiX + 128} ${H * 0.335} L${fujiX + 104} ${H * 0.37} L${fujiX + 70} ${H * 0.33} L${fujiX + 38} ${H * 0.385} L${fujiX + 8} ${H * 0.335} L${fujiX - 26} ${H * 0.375} L${fujiX - 58} ${H * 0.33} L${fujiX - 96} ${H * 0.365} L${fujiX - 124} ${H * 0.335} L${fujiX - 165} ${H * 0.345} Q${fujiX - 110} ${H * 0.29} ${fujiX - 62} ${H * 0.245} Z`} fill={`url(#${id('snow')})`} opacity="0.9" />
        <path d={`M${fujiX - 62} ${H * 0.245} L${fujiX + 62} ${H * 0.245} Q${fujiX + 110} ${H * 0.29} ${fujiX + 165} ${H * 0.345} L${fujiX + 128} ${H * 0.335} L${fujiX + 104} ${H * 0.37} L${fujiX + 70} ${H * 0.33} L${fujiX + 38} ${H * 0.385} L${fujiX + 8} ${H * 0.335} L${fujiX - 26} ${H * 0.375} L${fujiX - 58} ${H * 0.33} L${fujiX - 96} ${H * 0.365} L${fujiX - 124} ${H * 0.335} L${fujiX - 165} ${H * 0.345} Q${fujiX - 110} ${H * 0.29} ${fujiX - 62} ${H * 0.245} Z`} fill={`url(#${id('fs')})`} />
      </g>}
      {art.ridges.map((d, i) => (
        <g key={i}>
          {!(art.town && i >= 3) && <path d={d} fill={spec.ridges[i]} />}
          <rect x="0" y={H * (0.43 + i * 0.062)} width={W} height={H * 0.11} fill={`url(#${id('mist')})`} />
          {i === 2 && has('pagoda') && <path d={pagoda(fujiX < W / 2 ? W * 0.585 : W * 0.86, H * 0.6, 112)} fill={spec.ridges[3]} />}
        </g>
      ))}
      {art.town && <g>
        {art.town.blocks.map((b, i) => <rect key={i} x={b.x} y={horizon - b.h} width={b.w} height={b.h + 4} fill={i % 3 ? spec.ridges[3] : spec.ridges[4]} />)}
        {art.town.windows.map(([x, y, o], i) => <rect key={i} x={x} y={y} width="5" height="6" fill={i % 9 === 0 ? spec.mist : spec.accent} opacity={o * 0.8} />)}
      </g>}
      {spec.water && <g>
        <rect x="0" y={horizon} width={W} height={H - horizon} fill={`url(#${id('water')})`} />
        {sun && Array.from({ length: mini ? 10 : 26 }, (_, i) => <rect key={i} x={sun.x * W - (sun.r * (1.4 - i * 0.04))} y={horizon + 8 + i * i * 0.55 + i * 6} width={sun.r * 2 * (1.4 - i * 0.04)} height="2.2" fill={sun.color} opacity={0.5 - i * 0.017} rx="1" />)}
        {art.shimmer.map(([x, y, w], i) => <rect key={i} x={x} y={y} width={w} height="1.4" fill={spec.mist} opacity="0.13" />)}
        {has('torii') && <g><path d={torii(W * 0.6, horizon + 60, 150)} fill={spec.accent} opacity="0.92" /><path d={torii(W * 0.6, horizon + 60, 150)} fill={spec.accent} opacity="0.22" transform={`translate(0 ${2 * (horizon + 60)}) scale(1 -1)`} /></g>}
      </g>}
      {!spec.water && has('torii') && <path d={torii(W * 0.36, horizon + 40, 170)} fill={spec.silhouette} />}
      {has('grid') && <g stroke={spec.accent} strokeOpacity="0.45" strokeWidth="1.5">
        <rect x="0" y={horizon - 120} width={W} height={H} fill={spec.silhouette} stroke="none" />
        {Array.from({ length: 16 }, (_, i) => { const y = horizon - 120 + Math.pow(i / 15, 2.2) * (H - horizon + 120); return <line key={'h' + i} x1="0" x2={W} y1={y} y2={y} />; })}
        {Array.from({ length: 31 }, (_, i) => <line key={'v' + i} x1={W / 2 + (i - 15) * 14} y1={horizon - 120} x2={W / 2 + (i - 15) * 260} y2={H} />)}
      </g>}
      {art.bam && <path d={art.bam} fill={spec.silhouette} opacity="0.94" />}
      {art.pines.map((d, i) => <path key={i} d={d} fill={spec.silhouette} />)}
      {spec.water && art.lanterns.map(([x, y], i) => <g key={i}><circle cx={x} cy={y} r="14" fill={spec.accent} opacity="0.12" /><circle cx={x} cy={y} r="2.6" fill={spec.accent} /></g>)}
      {has('petals') && art.petals.map(([x, y, s, a], i) => <ellipse key={i} cx={x} cy={y} rx={s} ry={s * 0.55} fill={spec.accent} opacity="0.55" transform={`rotate(${a} ${x} ${y})`} />)}
      <rect width={W} height={H} fill={`url(#${id('vig')})`} />
      {grain && !mini && <rect width={W} height={H} filter={`url(#${id('grain')})`} opacity="0.8" />}
    </svg>
  );
});
