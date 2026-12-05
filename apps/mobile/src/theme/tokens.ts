/**
 * Design tokens. Every colour, size and radius in the app comes from here; components never use
 * literals.
 *
 * Colour theme: the owner's palette of 30 Nov 2026: ink #151820, deep teal #285763, teal #4CA0A3,
 * gold #D2A452, cream #F1E0C5. Light-first: a light cream page, white surfaces, ink text, deep teal
 * for actions and progress, gold for XP and reward, cream for tracks and the gold wash, and (from
 * 5 Dec 2026, the owner's Learn tile design) a brighter yellow for Practice. The dark
 * theme sits on the ink with cream text and the lighter teal. Red stays only for errors, likes and
 * wrong answers; the learn areas keep their own colours (below).
 */

export type SchemeName = 'dark' | 'light';

export interface Palette {
  /** Page background (between cards and rows). */
  bg: string;
  /** Cards, rows, inputs, sheets: the white layer on the grey page. */
  surface: string;
  /** Pressed states, skeleton blocks, the language switch track. */
  elevated: string;
  border: string;
  /** Hairlines between list rows. */
  divider: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  /** Deep teal: primary actions, links, filled bookmarks, progress, the reading dots. */
  accent: string;
  /** Text and icons on an accent fill. */
  onAccent: string;
  /** Mint wash behind accent tags ("#MLBasics", "Read") and selected rows. */
  accentWash: string;
  /** Amber, the second accent: XP and reward, "New"/"Trending" badges, highlight text on ink. */
  highlight: string;
  highlightWash: string;
  highlightText: string;
  /** Ink blocks: the selected chip, the "Up next" banner. */
  inverse: string;
  onInverse: string;
  /** The "Up next" banner: ink on the light page, a raised block on the dark one. */
  banner: string;
  onBanner: string;
  /** The empty part of a bar on the banner: the cream, faint. */
  bannerTrack: string;
  /** A light teal label on the banner ("Continue learning"), AA on it in both themes. */
  bannerAccent: string;
  /**
   * Practice's yellow (the owner's Learn tile design, 5 Dec 2026): the Practice tile, the Practice
   * page's lead block, and the actions that start practice or an exam. `onPractice` is the ink on
   * it, `practiceDeep` the deeper yellow of a mark on it (the tile's glyph square, the bar on the
   * Continue tile), `practiceWash` a pale yellow behind practice states on white, and
   * `practiceText` yellow-family text on surfaces.
   */
  practice: string;
  onPractice: string;
  practiceDeep: string;
  practiceWash: string;
  practiceText: string;
  like: string;
  danger: string;
  warning: string;
  success: string;
  /** Unread notification dot (coral). */
  alert: string;
  scrim: string;
}

const brand = {
  ink: '#151820',
  cream: '#F1E0C5',
  /** The lighter teal: the accent on ink (dark theme), washes in light. */
  mint: '#4CA0A3',
  teal: '#285763',
  amber: '#D2A452',
};

export const palettes: Record<SchemeName, Palette> = {
  light: {
    bg: '#F8F0E2',
    surface: '#FFFFFF',
    elevated: brand.cream,
    border: '#E3D6C1',
    divider: '#ECE2D2',
    text: brand.ink,
    textSecondary: '#4A4F58',
    // 5.2:1 on the surface, 4.6:1 on the page: metadata stays AA even at caption size.
    textTertiary: '#686D74',
    accent: brand.teal,
    onAccent: '#FFFFFF',
    accentWash: '#DFEEEE',
    highlight: brand.amber,
    highlightWash: brand.cream,
    highlightText: '#7D5A1A',
    inverse: brand.ink,
    onInverse: brand.cream,
    banner: brand.ink,
    onBanner: brand.cream,
    bannerTrack: 'rgba(241, 224, 197, 0.2)',
    // 8.7:1 on the ink banner.
    bannerAccent: '#6CC4C6',
    // Ink on the yellow is 9.6:1.
    practice: '#F6B829',
    onPractice: brand.ink,
    practiceDeep: '#E9A514',
    practiceWash: '#FDF1D3',
    practiceText: '#7D5A1A',
    like: '#E5484D',
    danger: '#D33A40',
    warning: '#9A6A12',
    success: brand.teal,
    alert: '#EF5350',
    // Light enough that the screen under a sheet stays readable as context.
    scrim: 'rgba(21, 24, 32, 0.34)',
  },
  dark: {
    bg: brand.ink,
    surface: '#1D2129',
    elevated: '#272C35',
    border: '#2F3540',
    divider: '#252A33',
    text: brand.cream,
    textSecondary: '#B5AC9D',
    // 4.9:1 on the surface, 5.4:1 on the page (was 4.0:1 and failed AA for captions).
    textTertiary: '#958D81',
    accent: brand.mint,
    onAccent: brand.ink,
    accentWash: 'rgba(76, 160, 163, 0.16)',
    highlight: brand.amber,
    highlightWash: 'rgba(210, 164, 82, 0.16)',
    highlightText: '#E2BE7C',
    inverse: brand.cream,
    onInverse: brand.ink,
    banner: brand.teal,
    onBanner: brand.cream,
    bannerTrack: 'rgba(241, 224, 197, 0.22)',
    // 4.7:1 on the deep teal banner.
    bannerAccent: '#8FD3D5',
    // A touch softer than in light, so the block doesn't glare on the ink page.
    practice: '#EDB23E',
    onPractice: brand.ink,
    practiceDeep: '#D99A22',
    practiceWash: 'rgba(237, 178, 62, 0.14)',
    practiceText: '#F0C46A',
    like: '#F2545B',
    danger: '#EF5A5F',
    warning: '#E2BE7C',
    success: brand.mint,
    alert: '#F2545B',
    scrim: 'rgba(8, 9, 12, 0.52)',
  },
};

/**
 * One vivid colour per learn area: the area's identity everywhere it appears (chips, badges, the
 * paper hero, course covers, coloured text posts, Explore tiles). `solid` is the fill, `on` the
 * text on it, `tint` a light wash, `ink` text on the wash. Areas added later cycle through
 * `extraAreas` by slug.
 */
export interface AreaColor {
  solid: string;
  on: string;
  tint: string;
  ink: string;
}

const AREAS_LIGHT: Record<string, AreaColor> = {
  'ml-fundamentals': { solid: '#0E9F7A', on: '#FFFFFF', tint: '#DDF4EC', ink: '#0B6E55' },
  'deep-learning': { solid: '#6A4CF5', on: '#FFFFFF', tint: '#ECE8FF', ink: '#4A2FC9' },
  'computer-vision': { solid: '#F0564A', on: '#FFFFFF', tint: '#FFE6E2', ink: '#B9342A' },
  transformers: { solid: '#F5A70F', on: '#1F1600', tint: '#FFF0CF', ink: '#8A5600' },
  llms: { solid: '#2A78F0', on: '#FFFFFF', tint: '#E2EDFF', ink: '#1956BB' },
};
const AREAS_DARK: Record<string, AreaColor> = {
  'ml-fundamentals': { solid: '#18B88E', on: '#06231B', tint: 'rgba(24,184,142,0.16)', ink: '#5FD6B2' },
  'deep-learning': { solid: '#7D63FF', on: '#FFFFFF', tint: 'rgba(125,99,255,0.18)', ink: '#B3A3FF' },
  'computer-vision': { solid: '#FF6A5E', on: '#2A0805', tint: 'rgba(255,106,94,0.16)', ink: '#FF9E95' },
  transformers: { solid: '#F7B32B', on: '#1F1600', tint: 'rgba(247,179,43,0.16)', ink: '#FFD27A' },
  llms: { solid: '#4A8CFF', on: '#FFFFFF', tint: 'rgba(74,140,255,0.18)', ink: '#9CC0FF' },
};
const EXTRA_LIGHT: AreaColor[] = [
  { solid: '#D9448E', on: '#FFFFFF', tint: '#FDE4F0', ink: '#A12A65' },
  { solid: '#0F8FB5', on: '#FFFFFF', tint: '#DDF2F9', ink: '#0A6683' },
];
const EXTRA_DARK: AreaColor[] = [
  { solid: '#EF5FA6', on: '#2A0517', tint: 'rgba(239,95,166,0.16)', ink: '#F7A3CC' },
  { solid: '#27A9CF', on: '#03202A', tint: 'rgba(39,169,207,0.16)', ink: '#86D3EA' },
];
/** Content with no area (a post without a topic): light grey with ink text, so it stays quiet. */
const NEUTRAL_LIGHT: AreaColor = { solid: '#E3E6E0', on: '#15181E', tint: '#ECEEEA', ink: '#3A4048' };
const NEUTRAL_DARK: AreaColor = { solid: '#3A3F48', on: '#F4F1E8', tint: '#282C34', ink: '#C9CBC6' };

function hash(text: string): number {
  let h = 0;
  for (const char of text) h = (h * 31 + char.charCodeAt(0)) >>> 0;
  return h;
}

/** The colour of a learn area (by field slug); neutral when there is no area. */
export function areaColor(slug: string | null | undefined, scheme: SchemeName): AreaColor {
  if (!slug) return scheme === 'dark' ? NEUTRAL_DARK : NEUTRAL_LIGHT;
  const known = (scheme === 'dark' ? AREAS_DARK : AREAS_LIGHT)[slug];
  if (known) return known;
  const extra = scheme === 'dark' ? EXTRA_DARK : EXTRA_LIGHT;
  return extra[hash(slug) % extra.length]!;
}

/** A stable colour for a person (avatar fallbacks), drawn from the area palette. */
export function personColor(name: string, scheme: SchemeName): AreaColor {
  const all = Object.values(scheme === 'dark' ? AREAS_DARK : AREAS_LIGHT);
  return all[hash(name) % all.length]!;
}

/** The colours of the logo itself, for the loading screen and splash. */
export const brandColors = brand;

/** 4 dp grid. Nothing uses an off-scale value. */
export const space = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, x3: 32, x4: 40, x5: 48 } as const;

/** Small radii on purpose: blocks 12, buttons and chips 8, badges 4. No pills; only avatars are circles. */
export const radius = { xs: 4, sm: 8, md: 12, lg: 14, sheet: 18, full: 999 } as const;

export const hairline = 1;

/** Touch targets are at least this, even when the glyph is 20 dp. */
export const minTouch = 44;

export const layout = {
  screenPadding: 16,
  headerHeight: 52,
  tabBarHeight: 58,
  /** The offline strip above the tab bar (toasts sit above it while it shows). */
  offlineStripHeight: 30,
  /** Readable measure for long text (paper summaries, lessons). */
  maxTextWidth: 640,
} as const;

/** Motion durations (ms). Springs only for the like pop, sheet drag and the level-up emblem. */
export const motion = { tap: 150, state: 200, screen: 260, loader: 220 } as const;
