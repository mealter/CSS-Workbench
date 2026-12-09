import type { EditorScheme, ThemeDefinition, WallpaperSpec } from './types';

const FONTS = {
  ui: "'IBM Plex Sans', system-ui, sans-serif",
  mono: "'JetBrains Mono Variable', ui-monospace, monospace",
  display: "'Shippori Mincho', 'Yu Mincho', serif",
};

// ---------------------------------------------------------------- wallpapers
export const WALLPAPERS: WallpaperSpec[] = [
  {
    id: 'kanagawa-dusk', name: 'Kanagawa shomi', kanji: '夕', scene: 'serenity',
    sky: ['#16161f', '#1f2335', '#2d3456', '#6a5f7a', '#c9a27e'],
    sun: { x: 0.72, y: 0.3, r: 58, color: '#f3e4c0', glow: '#e6c384' },
    stars: 0.5, ridges: ['#5e6487', '#47496a', '#34354f', '#26273a', '#1b1b26'], mist: '#c8c0d6',
    water: '#1d2235', silhouette: '#121219', accent: '#e46876', fuji: true, structures: ['pagoda', 'torii'],
  },
  {
    id: 'bamboo-morning', name: 'Bambuk tongi', kanji: '竹', scene: 'serenity',
    sky: ['#1b2a2a', '#2c4440', '#4f6f62', '#9db48a', '#e6dfb8'],
    sun: { x: 0.26, y: 0.4, r: 56, color: '#f6f0cf', glow: '#dcd7ba' },
    stars: 0, ridges: ['#6f8f7c', '#557665', '#3e5c4e', '#2b4237', '#18241f'], mist: '#e2e8d0',
    water: '#20302c', silhouette: '#101a16', accent: '#e6c384', fuji: false, structures: ['bamboo', 'torii'],
  },
  {
    id: 'sakura-dawn', name: 'Sakura tongi', kanji: '桜', scene: 'sakura',
    sky: ['#2a1f33', '#4a3352', '#8a5a78', '#d88fa5', '#f6d2c4'],
    sun: { x: 0.5, y: 0.5, r: 84, color: '#fff1e8', glow: '#f7b7c8' },
    stars: 0.15, ridges: ['#b689a8', '#916c8c', '#6d5070', '#4a3550', '#2c1f33'], mist: '#ffe6ef',
    water: '#3c2a45', silhouette: '#1d1424', accent: '#ffb3c6', fuji: true, structures: ['petals', 'pagoda'],
  },
  {
    id: 'tokyo-midnight', name: 'Tungi Tokio', kanji: '夜', scene: 'tokyo',
    sky: ['#07070d', '#0e1022', '#1a1838', '#3a2350', '#6b2f5c'],
    sun: { x: 0.18, y: 0.22, r: 38, color: '#e8e4ff', glow: '#9d8cff' },
    stars: 0.35, ridges: ['#2b2547', '#211c38', '#18152a', '#100e1d', '#0a0912'], mist: '#ff7ab8',
    water: '#0c0b16', silhouette: '#06060b', accent: '#ffcf6e', fuji: false, structures: ['city'],
  },
  {
    id: 'dreamscape', name: 'Tush manzarasi', kanji: '夢', scene: 'dream',
    sky: ['#0d1026', '#1b1d4a', '#36306e', '#5b4c96', '#8f7cc7'],
    sun: null, stars: 0.8, ridges: ['#4b5a9e', '#3a4580', '#2a3262', '#1d2245', '#12152c'], mist: '#b9a8ff',
    water: '#141735', silhouette: '#0b0c1c', accent: '#7fdbca', fuji: false, structures: ['aurora', 'planet'],
  },
  {
    id: 'ronin-ember', name: 'Ronin shafag‘i', kanji: '侍', scene: 'ronin',
    sky: ['#1a0f10', '#3b1716', '#7a2a22', '#c4502f', '#e9a15a'],
    sun: { x: 0.62, y: 0.46, r: 120, color: '#ffdca8', glow: '#ff7b54' },
    stars: 0, ridges: ['#8a3b2c', '#652a22', '#461d19', '#2c1312', '#170a0a'], mist: '#ffb38a',
    water: null, silhouette: '#0e0707', accent: '#c34043', fuji: true, structures: ['torii'],
  },
  {
    id: 'celestial', name: 'Samoviy', kanji: '星', scene: 'celestial',
    sky: ['#03040b', '#070b1c', '#0f1733', '#1b2750', '#2f3f6d'],
    sun: { x: 0.8, y: 0.2, r: 26, color: '#ffffff', glow: '#a8c8ff' },
    stars: 1, ridges: ['#24305a', '#1b2547', '#141b36', '#0d1226', '#070a16'], mist: '#a8c8ff',
    water: '#070a18', silhouette: '#04060e', accent: '#e6c384', fuji: true, structures: ['aurora'],
  },
  {
    id: 'overclock', name: 'Overclock', kanji: '電', scene: 'overclock',
    sky: ['#05070a', '#071016', '#0b1a1f', '#102a2a', '#1f4a3a'],
    sun: { x: 0.5, y: 0.52, r: 110, color: '#ff4fd8', glow: '#00ffa3' },
    stars: 0.2, ridges: ['#11303a', '#0d2530', '#0a1a22', '#071218', '#04090c'], mist: '#00ffa3',
    water: null, silhouette: '#020405', accent: '#00ffa3', fuji: false, structures: ['grid'],
  },
  {
    id: 'mocha-lake', name: 'Mocha ko‘li', kanji: '湖', scene: 'mocha',
    sky: ['#181825', '#1e1e2e', '#313244', '#585b70', '#b4befe'],
    sun: { x: 0.3, y: 0.38, r: 60, color: '#f5e0dc', glow: '#cba6f7' },
    stars: 0.4, ridges: ['#7f849c', '#6c7086', '#45475a', '#313244', '#181825'], mist: '#cdd6f4',
    water: '#1e1e2e', silhouette: '#11111b', accent: '#f9e2af', fuji: true, structures: ['pagoda'],
  },
];

// ---------------------------------------------------------------- editor schemes
export const EDITOR_SCHEMES: EditorScheme[] = [
  { id: 'kanagawa-wave', name: 'Kanagawa to‘lqini', bg: '#1a1a22', fg: '#dcd7ba', gutter: '#1a1a22', gutterInk: '#6b6b74', activeLine: '#2a2a3780', selection: '#2d4f67', cursor: '#e6c384',
    keyword: '#957fb8', property: '#7e9cd8', string: '#98bb6c', number: '#ffa066', comment: '#8a8980', tag: '#e46876', attr: '#e6c384', punct: '#9cabca' },
  { id: 'washi', name: 'Washi qog‘ozi (yorug‘)', bg: '#f2ecdc', fg: '#2a2a35', gutter: '#ebe3cf', gutterInk: '#8c8471', activeLine: '#e4dbc4', selection: '#c9d6ea', cursor: '#43436c',
    keyword: '#6a4c9c', property: '#2f5aa8', string: '#3f6a22', number: '#9a4a14', comment: '#665f52', tag: '#a52a3a', attr: '#735808', punct: '#555066' },
  { id: 'sakura-ink', name: 'Sakura siyohi', bg: '#21182a', fg: '#f3dfe6', gutter: '#21182a', gutterInk: '#8a7290', activeLine: '#2e2338', selection: '#4f3459', cursor: '#ffb3c6',
    keyword: '#d7a0ff', property: '#ffb3c6', string: '#b8e0a8', number: '#ffc58a', comment: '#9a849e', tag: '#ff8fab', attr: '#ffd6a5', punct: '#c9b6d0' },
  { id: 'neon-night', name: 'Neon tun', bg: '#0b0b14', fg: '#e6e6ff', gutter: '#0b0b14', gutterInk: '#5c5c80', activeLine: '#16162a', selection: '#2d2559', cursor: '#ffcf6e',
    keyword: '#ff7ab8', property: '#7ad7ff', string: '#a6ff9e', number: '#ffcf6e', comment: '#7a7aa0', tag: '#ff7ab8', attr: '#c3a6ff', punct: '#9ea0c8' },
  { id: 'phosphor', name: 'Fosfor', bg: '#05090a', fg: '#c8ffe6', gutter: '#05090a', gutterInk: '#3f6b5c', activeLine: '#0b1714', selection: '#12382d', cursor: '#00ffa3',
    keyword: '#ff4fd8', property: '#00ffa3', string: '#e6ff6b', number: '#6bd7ff', comment: '#5b8a79', tag: '#ff4fd8', attr: '#6bd7ff', punct: '#8ab8a6' },
  { id: 'mocha', name: 'Mocha', bg: '#1e1e2e', fg: '#cdd6f4', gutter: '#1e1e2e', gutterInk: '#7f849c', activeLine: '#313244aa', selection: '#45475a', cursor: '#f5e0dc',
    keyword: '#cba6f7', property: '#89b4fa', string: '#a6e3a1', number: '#fab387', comment: '#9399b2', tag: '#f38ba8', attr: '#f9e2af', punct: '#bac2de' },
];

// ---------------------------------------------------------------- themes
const base: Omit<ThemeDefinition, 'id' | 'name' | 'kanji' | 'tagline' | 'unlock' | 'colors' | 'wallpaperId' | 'editorSchemeId'> = {
  fonts: FONTS,
  window: { radius: 12, border: 1.5, gap: 14, titlebar: 'kanji' },
  panel: { opacity: 0.74, blur: 18, saturate: 1.25 },
  shadow: { window: '0 18px 50px -18px rgb(0 0 0 / 0.65)', popover: '0 24px 60px -20px rgb(0 0 0 / 0.75)' },
  decor: { kanji: true, particles: 'none', grain: true },
  motion: { ease: [0.22, 1, 0.36, 1], scale: 1 },
};

export const THEMES: ThemeDefinition[] = [
  {
    ...base, id: 'serenity', name: 'Yapon osoyishtaligi', kanji: '静', tagline: 'Kanagawa shomi, siyoh va oltin. Hammaga ochiq.',
    unlock: { kind: 'default' }, wallpaperId: 'kanagawa-dusk', editorSchemeId: 'kanagawa-wave',
    colors: { bg: '#16161d', surface: '#1f1f28', surfaceAlt: '#2a2a37', overlay: '#252531', ink: '#dcd7ba', inkMuted: '#a9a596', inkFaint: '#86847a',
      line: '#dcd7ba1f', lineStrong: '#dcd7ba3d', accent: '#7e9cd8', accentInk: '#14141b', accent2: '#957fb8',
      success: '#98bb6c', warning: '#e6c384', danger: '#ec7a86', info: '#7fb4ca', highlight: '#e6c384' },
  },
  {
    ...base, id: 'sakura', name: 'Sakura', kanji: '桜', tagline: 'Pushti tong va to‘kilayotgan gulbarglar.',
    unlock: { kind: 'achievement', achievementId: 'css-25' }, wallpaperId: 'sakura-dawn', editorSchemeId: 'sakura-ink',
    decor: { kanji: true, particles: 'petals', grain: true },
    window: { ...base.window, radius: 16 },
    colors: { bg: '#1d1522', surface: '#241a2b', surfaceAlt: '#33263c', overlay: '#2d2135', ink: '#f6e4ea', inkMuted: '#c7aebb', inkFaint: '#a18a98',
      line: '#f6e4ea1f', lineStrong: '#f6e4ea40', accent: '#f4a3bd', accentInk: '#2a1420', accent2: '#c7a0ff',
      success: '#a8d8a0', warning: '#ffd6a5', danger: '#ff7b93', info: '#a5c8ff', highlight: '#ffd6a5' },
  },
  {
    ...base, id: 'tokyo', name: 'Tungi Tokio', kanji: '夜', tagline: 'Neon chiroqlar va yomg‘irdan keyingi shahar.',
    unlock: { kind: 'achievement', achievementId: 'streak-7' }, wallpaperId: 'tokyo-midnight', editorSchemeId: 'neon-night',
    window: { ...base.window, radius: 8, border: 2 },
    colors: { bg: '#08080e', surface: '#0f0f1a', surfaceAlt: '#1a1a2c', overlay: '#141424', ink: '#ecebff', inkMuted: '#b0aed0', inkFaint: '#8583a8',
      line: '#ecebff1c', lineStrong: '#ecebff3a', accent: '#ff7ab8', accentInk: '#1a0712', accent2: '#7ad7ff',
      success: '#7dffb0', warning: '#ffcf6e', danger: '#ff5c7a', info: '#7ad7ff', highlight: '#ffcf6e' },
  },
  {
    ...base, id: 'dreamscape', name: 'Tush manzarasi', kanji: '夢', tagline: 'Qutb shafag‘i ostidagi sokin sayyora.',
    unlock: { kind: 'achievement', achievementId: 'html-done' }, wallpaperId: 'dreamscape', editorSchemeId: 'mocha',
    decor: { kanji: true, particles: 'fireflies', grain: true }, window: { ...base.window, radius: 18 },
    colors: { bg: '#0e1024', surface: '#15183a', surfaceAlt: '#20244d', overlay: '#1a1d42', ink: '#e8e6ff', inkMuted: '#b3b0dc', inkFaint: '#8c89b8',
      line: '#e8e6ff1f', lineStrong: '#e8e6ff3d', accent: '#7fdbca', accentInk: '#08201b', accent2: '#b9a8ff',
      success: '#9be38f', warning: '#ffd98a', danger: '#ff8fa3', info: '#8fc7ff', highlight: '#ffd98a' },
  },
  {
    ...base, id: 'ronin', name: 'Ronin', kanji: '侍', tagline: 'Qizil quyosh, siyoh va qat’iyat.',
    unlock: { kind: 'achievement', achievementId: 'streak-30' }, wallpaperId: 'ronin-ember', editorSchemeId: 'kanagawa-wave',
    window: { radius: 4, border: 1.5, gap: 12, titlebar: 'kanji' },
    colors: { bg: '#120b0b', surface: '#1a1111', surfaceAlt: '#2a1a19', overlay: '#221515', ink: '#f2e6d8', inkMuted: '#c5ad9c', inkFaint: '#a08877',
      line: '#f2e6d81f', lineStrong: '#f2e6d840', accent: '#e8664a', accentInk: '#1a0806', accent2: '#e6c384',
      success: '#a7c080', warning: '#e6c384', danger: '#ff6b6b', info: '#8fb8c8', highlight: '#e6c384' },
  },
  {
    ...base, id: 'celestial', name: 'Samoviy', kanji: '星', tagline: 'Yulduzlar xaritasi — 100 ta mashq ortidan.',
    unlock: { kind: 'achievement', achievementId: 'practice-100' }, wallpaperId: 'celestial', editorSchemeId: 'kanagawa-wave',
    decor: { kanji: true, particles: 'snow', grain: false },
    colors: { bg: '#05070f', surface: '#0b1020', surfaceAlt: '#151c33', overlay: '#10172b', ink: '#e6ecff', inkMuted: '#aab5d6', inkFaint: '#8590b3',
      line: '#e6ecff1c', lineStrong: '#e6ecff3a', accent: '#a8c8ff', accentInk: '#08111f', accent2: '#e6c384',
      success: '#9fe0b0', warning: '#e6c384', danger: '#ff8a9a', info: '#a8c8ff', highlight: '#e6c384' },
  },
  {
    ...base, id: 'overclock', name: 'Overclock', kanji: '電', tagline: 'Fosfor terminal va tezlik. CSS kursi yakuni.',
    unlock: { kind: 'achievement', achievementId: 'css-done' }, wallpaperId: 'overclock', editorSchemeId: 'phosphor',
    fonts: { ...FONTS, ui: FONTS.mono }, window: { radius: 2, border: 1.5, gap: 10, titlebar: 'minimal' },
    decor: { kanji: false, particles: 'none', grain: false },
    colors: { bg: '#030506', surface: '#071012', surfaceAlt: '#0d1b1e', overlay: '#0a1517', ink: '#d6fff0', inkMuted: '#8ec9b5', inkFaint: '#679c8a',
      line: '#00ffa326', lineStrong: '#00ffa355', accent: '#00ffa3', accentInk: '#00140c', accent2: '#ff4fd8',
      success: '#00ffa3', warning: '#ffe66b', danger: '#ff4f6d', info: '#6bd7ff', highlight: '#ff4fd8' },
  },
  {
    ...base, id: 'mocha', name: 'Mocha', kanji: '茶', tagline: 'Catppuccin ruhidagi yumshoq pastel ranglar.',
    unlock: { kind: 'achievement', achievementId: 'css-50' }, wallpaperId: 'mocha-lake', editorSchemeId: 'mocha',
    window: { ...base.window, radius: 14 },
    colors: { bg: '#11111b', surface: '#1e1e2e', surfaceAlt: '#313244', overlay: '#262637', ink: '#cdd6f4', inkMuted: '#a6adc8', inkFaint: '#8a8fa8',
      line: '#cdd6f41f', lineStrong: '#cdd6f440', accent: '#cba6f7', accentInk: '#1e1030', accent2: '#89b4fa',
      success: '#a6e3a1', warning: '#f9e2af', danger: '#f38ba8', info: '#89dceb', highlight: '#f9e2af' },
  },
];

// The teacher variant keeps the Serenity identity but trades atmosphere for density.
export const TEACHER_OVERRIDES: Partial<ThemeDefinition> = {
  panel: { opacity: 0.95, blur: 10, saturate: 1 },
  window: { radius: 8, border: 1, gap: 10, titlebar: 'minimal' },
  decor: { kanji: false, particles: 'none', grain: false },
};

export const themeById = (id: string) => THEMES.find(t => t.id === id) ?? THEMES[0];
export const wallpaperById = (id: string) => WALLPAPERS.find(w => w.id === id) ?? WALLPAPERS[0];
export const editorById = (id: string) => EDITOR_SCHEMES.find(e => e.id === id) ?? EDITOR_SCHEMES[0];
