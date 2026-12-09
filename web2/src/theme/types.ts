// A theme is pure data. Components read only CSS custom properties (see apply.ts), so a new
// appearance is a new object in themes.ts and never an edit to a screen component.

export interface ThemeColors {
  bg: string;          // base behind everything (solid fallback when the wallpaper is off)
  surface: string;     // window body
  surfaceAlt: string;  // raised rows, inputs
  overlay: string;     // popovers, dialogs
  ink: string;         // primary text
  inkMuted: string;    // secondary text (>= 4.5:1 on surface)
  inkFaint: string;    // tertiary text, only for non-essential labels (>= 3:1)
  line: string;        // hairline borders
  lineStrong: string;
  accent: string;      // primary action / focus
  accentInk: string;   // text on accent
  accent2: string;     // second gradient stop of the active window border
  success: string;
  warning: string;
  danger: string;
  info: string;
  highlight: string;   // decorative gold
}

export interface EditorScheme {
  id: string;
  name: string;
  bg: string; fg: string; gutter: string; gutterInk: string; activeLine: string; selection: string; cursor: string;
  keyword: string; property: string; string: string; number: string; comment: string; tag: string; attr: string; punct: string;
}

export type SceneKind = 'serenity' | 'sakura' | 'tokyo' | 'dream' | 'ronin' | 'celestial' | 'overclock' | 'mocha';

export interface WallpaperSpec {
  id: string;
  name: string;
  kanji: string;
  scene: SceneKind;
  sky: string[];             // top -> horizon gradient stops
  sun: { x: number; y: number; r: number; color: string; glow: string } | null;
  stars: number;             // 0..1 density
  ridges: string[];          // far -> near mountain colours
  mist: string;              // colour of the mist bands
  water: string | null;      // lake colour, null = no lake
  silhouette: string;        // foreground trees / buildings
  accent: string;            // lanterns, windows, torii
  fuji: boolean;
  structures: Array<'pagoda' | 'torii' | 'city' | 'grid' | 'aurora' | 'planet' | 'petals' | 'bamboo'>;
  focus?: string;            // object-position for a painted version (keeps the subject clear of the reading area)
}

export interface ThemeDefinition {
  id: string;
  name: string;
  kanji: string;
  tagline: string;
  unlock: { kind: 'default' } | { kind: 'achievement'; achievementId: string };
  colors: ThemeColors;
  fonts: { ui: string; mono: string; display: string };
  wallpaperId: string;
  editorSchemeId: string;
  window: { radius: number; border: number; gap: number; titlebar: 'kanji' | 'dots' | 'minimal' };
  panel: { opacity: number; blur: number; saturate: number };
  shadow: { window: string; popover: string };
  decor: { kanji: boolean; particles: 'none' | 'petals' | 'fireflies' | 'snow'; grain: boolean };
  motion: { ease: [number, number, number, number]; scale: number };
}
