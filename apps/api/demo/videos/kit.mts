// What every lesson video shares: its shape, and the drawing helpers more than one video uses.
// The drawing primitives and the colours are in ../draw.mts.

import { arrow, C, clamp, group, lerp, line, type Plot, rect, seg, text } from '../draw.mts';

export interface Scene {
  caption: string;
  say?: string;
  draw: (p: number) => string;
}

export interface Video {
  slug: string;
  title: string;
  area: string;
  /** The topic (concept) the lesson is filed under, by name. */
  topic: string;
  /** The lesson's description under the player. */
  body: string;
  scenes: Scene[];
  /** The frame used as the poster: scene index and progress. */
  poster: [number, number];
}

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const relu = (x: number) => Math.max(0, x);
export const softmax = (xs: number[]) => {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};

/** A rounded box with a label centred in it. */
export function box(cx: number, cy: number, w: number, h: number, label: string, o: { fill?: string; stroke?: string; color?: string; size?: number; mono?: boolean } = {}) {
  return (
    rect(cx - w / 2, cy - h / 2, w, h, o.fill ?? C.surface, 14, `stroke="${o.stroke ?? C.line}" stroke-width="3"`) +
    text(cx, cy + (o.size ?? 30) * 0.35, label, { size: o.size ?? 30, anchor: 'middle', fill: o.color ?? C.ink, mono: o.mono ?? true, weight: 600 })
  );
}

/** Rough rendered width of a bold label (Segoe UI bold and Consolas both run about 0.55 em a character). */
export const textW = (s: string, size: number) => [...s].length * size * 0.55;

/** A word chip centred on (cx, cy), sized to its label unless `w` is given. */
export function chipAt(cx: number, cy: number, label: string, o: { w?: number; h?: number; size?: number; fill?: string; stroke?: string; color?: string; mono?: boolean } = {}) {
  const size = o.size ?? 32;
  const w = o.w ?? textW(label, size) + 40;
  const h = o.h ?? 60;
  return (
    rect(cx - w / 2, cy - h / 2, w, h, o.fill ?? C.surface, 14, `stroke="${o.stroke ?? C.line}" stroke-width="3"`) +
    text(cx, cy + size * 0.35, label, { size, anchor: 'middle', fill: o.color ?? C.ink, mono: o.mono, weight: 700 })
  );
}

/** An arrow along a polyline, drawn to `t` of its length; the head appears on the last leg. */
export function pathArrow(pts: [number, number][], color: string, t = 1, width = 5) {
  if (t <= 0) return '';
  const lens = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1]));
  let left = lens.reduce((a, b) => a + b, 0) * clamp(t);
  let out = '';
  for (let i = 0; i < lens.length && left > 0; i++) {
    const f = Math.min(1, left / lens[i]!);
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[i + 1]!;
    out += i === lens.length - 1 ? arrow(x1, y1, x2, y2, color, f, width) : line(x1, y1, lerp(x1, x2, f), lerp(y1, y2, f), color, width);
    left -= lens[i]!;
  }
  return out;
}

/** f drawn on plot `pl` over [a, b] only, to `t` of the way. */
export function curveOn(pl: Plot, f: (x: number) => number, a: number, b: number, t = 1, color: string = C.teal, width = 6, extra = '') {
  if (t <= 0) return '';
  const steps = 240;
  const pts: string[] = [];
  for (let i = 0; i <= steps * t; i++) {
    const v = a + ((b - a) * i) / steps;
    pts.push(`${pl.X(v).toFixed(1)},${pl.Y(f(v)).toFixed(1)}`);
  }
  return `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" ${extra}/>`;
}

/** Deterministic "random" numbers in [0, 1), so every frame draws the same values. */
export const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** A row of cells shaded by value (−1 pale, +1 full colour) on white tiles. */
export function cellRow(x: number, y: number, vals: number[], cw: number, ch: number, color: string, appear = 1) {
  return vals
    .map((v, i) => {
      const a = seg(appear, (i / vals.length) * 0.6, (i / vals.length) * 0.6 + 0.4);
      const op = (0.08 + 0.92 * clamp((v + 1) / 2)).toFixed(2);
      return group(rect(x + i * cw, y, cw - 4, ch, C.surface, 5) + rect(x + i * cw, y, cw - 4, ch, color, 5, `opacity="${op}"`), a);
    })
    .join('');
}
