import { useTheme } from './theme';
import { areaColor, personColor, type AreaColor } from './tokens';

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
 * - `face`: the block's fill, a clearly coloured solid tone. Light: the colour at 55% on white, ink
 *   on it 7.6:1 or more. Dark: the colour at 40% on the surface, a deep tone with white text 7:1+.
 * - `edge`: the rim and ledge. Light: a deep shade of the colour (60% colour, 40% ink). Dark: the
 *   colour itself, bright on black, as the brief's yellow rim is.
 * - `back`: the offset layer behind a layered card. Light: the full colour, as the brief's back
 *   layer is its full yellow. Dark: the colour at 60% on black.
 * - `ink`: coloured words and marks on the face (a kicker, a part number), 4.7:1 or more.
 * - `soft`: secondary text on the face, in place of textSecondary/textTertiary, which drop under
 *   4.5:1 on the stronger fills. 5:1 or more.
 * - `emboss`: the hard shadow under a display title on the face (white in light, as the brief's).
 * All checked for the five areas, the two extra colours, the neutral grey and the practice yellow.
 */
export interface ColorBlock {
  face: string;
  edge: string;
  back: string;
  ink: string;
  soft: string;
  emboss: string;
}

/** A solid coloured block's colours, from one colour (an area's solid, the practice yellow). */
export function useColorBlock(): (color: string) => ColorBlock {
  const { scheme, colors } = useTheme();
  if (scheme === 'dark') {
    return (color) => {
      const face = mix(color, colors.surface, 0.4);
      return { face, edge: color, back: mix(color, '#000000', 0.6), ink: mix(color, '#FFFFFF', 0.5), soft: mix(colors.text, face, 0.8), emboss: '#000000' };
    };
  }
  return (color) => {
    const face = mix(color, colors.surface, 0.55);
    return { face, edge: mix(color, colors.text, 0.6), back: color, ink: mix(color, colors.text, 0.4), soft: mix(colors.text, face, 0.78), emboss: '#FFFFFF' };
  };
}

/**
 * The background of a text post (feed blocks, grid tiles): its area's solid block face, plus the
 * area's ink on it for its glyph (the words themselves are always the text colour). A post with no
 * topic keeps the neutral (light grey in the light theme).
 */
export function useTextPostPaint(slug: string | null | undefined): { bg: string; fg: string } {
  const { scheme } = useTheme();
  const colorBlock = useColorBlock();
  const area = areaColor(slug, scheme);
  if (!slug) return { bg: area.solid, fg: area.on };
  const paint = colorBlock(area.solid);
  return { bg: paint.face, fg: paint.ink };
}

export function usePersonColor(name: string): AreaColor {
  const { scheme } = useTheme();
  return personColor(name, scheme);
}
