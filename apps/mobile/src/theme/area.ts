import { useTheme } from './theme';
import { areaColor, lightTwin, palettes, personColor, type AreaColor } from './tokens';

/** The colour of a learn area, in the current theme. */
export function useArea(slug: string | null | undefined): AreaColor {
  const { scheme } = useTheme();
  return areaColor(slug, scheme);
}

/** A colour lookup for many areas at once (lists). */
export function useAreaPalette(): (slug: string | null | undefined) => AreaColor {
  const { scheme } = useTheme();
  return (slug) => areaColor(slug, scheme);
}

const HEX = /^#[0-9a-f]{6}$/i;

/** `color` laid over `base` at `amount` (0..1), as an opaque hex. Both are #RRGGBB. */
function mix(color: string, base: string, amount: number): string {
  if (!HEX.test(color) || !HEX.test(base)) return color;
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const out = [0, 1, 2].map((i) => Math.round(channel(base, i) + (channel(color, i) - channel(base, i)) * amount));
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/**
 * A coloured block, every colour solid (owner, 14 Dec 2026: the old 24% wash on a 55% rim read as
 * glassmorphism; "a more solid colour", like the paper brief's yellow cards). From one colour (an
 * area's solid, the practice yellow):
 * - `face`: the block's fill, the colour at 55% on white, a clearly coloured solid tone; ink on it
 *   7.6:1 or more.
 * - `edge`: the rim and ledge, a deep shade of the colour (60% colour, 40% ink).
 * - `back`: the offset layer behind a layered card, the full colour, as the brief's back layer is
 *   its full yellow.
 * - `ink`: coloured words and marks on the face (a kicker, a part number), 4.7:1 or more.
 * - `text`: the words on the face (the light theme's ink).
 * - `soft`: secondary text on the face, in place of textSecondary/textTertiary, which drop under
 *   4.5:1 on the stronger fills. 5:1 or more.
 * - `emboss`: the hard shadow under a display title on the face (white, as the brief's).
 * All checked for the five areas, the two extra colours, the neutral grey and the practice yellow.
 *
 * The same in both themes. In the dark theme a block is drawn exactly as in the light one, from the
 * colour's light twin, and what sits on it is drawn in the light palette (`BlockScope`), as the paper
 * brief's white cards are (owner, 14 Dec 2026: a deep 40% face under a bright rim on black read as
 * "neon glassmorphism"). A block stands solid on the black page; nothing coloured is dimmed.
 */
export interface ColorBlock {
  face: string;
  edge: string;
  back: string;
  ink: string;
  text: string;
  soft: string;
  emboss: string;
}

const LIGHT = palettes.light;

function blockOf(color: string): ColorBlock {
  const face = mix(color, LIGHT.surface, 0.55);
  return { face, edge: mix(color, LIGHT.text, 0.6), back: color, ink: mix(color, LIGHT.text, 0.4), text: LIGHT.text, soft: mix(LIGHT.text, face, 0.78), emboss: '#FFFFFF' };
}

/** A solid coloured block's colours, from one colour (an area's solid, the practice yellow). */
export function useColorBlock(): (color: string) => ColorBlock {
  const { scheme } = useTheme();
  return scheme === 'dark' ? (color) => blockOf(lightTwin(color)) : blockOf;
}

/** Black or white, whichever reads better on `color` (a solid badge in the dark theme). */
export function readableOn(color: string): string {
  if (!HEX.test(color)) return '#000000';
  const lum = (i: number) => {
    const c = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * lum(0) + 0.7152 * lum(1) + 0.0722 * lum(2);
  return (l + 0.05) / 0.05 >= 1.05 / (l + 0.05) ? '#000000' : '#FFFFFF';
}

/**
 * The background of a text post (feed blocks, grid tiles): its area's solid block face, the area's
 * ink on it for its glyph, and `text` for the words (the light theme's ink on a face, in both
 * themes). A post with no topic keeps the neutral (light grey in the light theme, charcoal in dark).
 */
export function useTextPostPaint(slug: string | null | undefined): { bg: string; fg: string; text: string } {
  const { scheme } = useTheme();
  const colorBlock = useColorBlock();
  const area = areaColor(slug, scheme);
  if (!slug) return { bg: area.solid, fg: area.on, text: area.on };
  const paint = colorBlock(area.solid);
  return { bg: paint.face, fg: paint.ink, text: paint.text };
}

export function usePersonColor(name: string): AreaColor {
  const { scheme } = useTheme();
  return personColor(name, scheme);
}
