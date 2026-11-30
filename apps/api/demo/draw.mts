// Drawing kit for the demo lesson videos: portrait 4:5 frames (864×1080) as SVG, in the app's
// palette. Everything is plain SVG strings so sharp can rasterise each frame.

export const W = 864;
export const H = 1080;
export const FPS = 30;

/** The app palette (apps/mobile/src/theme/tokens.ts, 30 Nov 2026). */
export const C = {
  page: '#F8F0E2',
  surface: '#FFFFFF',
  ink: '#151820',
  ink2: '#4A4F58',
  ink3: '#7A7F86',
  teal: '#285763',
  teal2: '#4CA0A3',
  tealWash: '#DFEEEE',
  gold: '#D2A452',
  goldText: '#7D5A1A',
  cream: '#F1E0C5',
  line: '#E3D6C1',
  red: '#D33A40',
};

const SANS = 'Segoe UI';
const MONO = 'Consolas';

/** Layout: header on top, the diagram in the middle, the caption panel at the bottom. */
export const L = { x0: 64, x1: W - 64, top: 250, bottom: 850, captionTop: 872 };

// ---------- Timing ----------

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Progress of `p` through the window [a, b], 0 before and 1 after. */
export const seg = (p: number, a: number, b: number) => clamp((p - a) / (b - a));
export const easeOut = (t: number) => 1 - (1 - t) ** 3;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- Primitives ----------

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

interface TextOpts {
  size?: number;
  weight?: number | string;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
  mono?: boolean;
  opacity?: number;
  spacing?: number;
}

export function text(x: number, y: number, s: string, o: TextOpts = {}) {
  return `<text x="${x}" y="${y}" font-family="${o.mono ? MONO : SANS}" font-size="${o.size ?? 32}" font-weight="${o.weight ?? 400}" fill="${o.fill ?? C.ink}" text-anchor="${o.anchor ?? 'start'}" opacity="${o.opacity ?? 1}"${o.spacing ? ` letter-spacing="${o.spacing}"` : ''}>${esc(s)}</text>`;
}

/** Splits text into lines that fit `width` at `size` (Segoe UI averages about half an em per character). */
export function wrap(s: string, width: number, size: number, perEm = 0.5): string[] {
  const max = Math.floor(width / (size * perEm));
  const lines: string[] = [];
  let line = '';
  for (const word of s.split(/\s+/)) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines;
}

export function lines(x: number, y: number, ls: string[], lineHeight: number, o: TextOpts = {}) {
  return ls.map((l, i) => text(x, y + i * lineHeight, l, o)).join('');
}

export const rect = (x: number, y: number, w: number, h: number, fill: string, r = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${r}" fill="${fill}" ${extra}/>`;

export const circle = (cx: number, cy: number, r: number, fill: string, extra = '') => `<circle cx="${cx}" cy="${cy}" r="${Math.max(0, r)}" fill="${fill}" ${extra}/>`;

export const line = (x1: number, y1: number, x2: number, y2: number, stroke: string, width = 3, extra = '') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" ${extra}/>`;

/** A line drawn to `t` of its length, with an arrowhead once it is complete enough. */
export function arrow(x1: number, y1: number, x2: number, y2: number, color: string, t = 1, width = 4) {
  if (t <= 0) return '';
  const ex = lerp(x1, x2, t);
  const ey = lerp(y1, y2, t);
  const a = Math.atan2(y2 - y1, x2 - x1);
  const head = 16;
  const p1 = `${ex - head * Math.cos(a - 0.45)},${ey - head * Math.sin(a - 0.45)}`;
  const p2 = `${ex - head * Math.cos(a + 0.45)},${ey - head * Math.sin(a + 0.45)}`;
  return line(x1, y1, ex, ey, color, width) + (t > 0.2 ? `<polygon points="${ex},${ey} ${p1} ${p2}" fill="${color}"/>` : '');
}

export const group = (inner: string, opacity = 1, transform = '') =>
  opacity <= 0 ? '' : `<g opacity="${clamp(opacity)}"${transform ? ` transform="${transform}"` : ''}>${inner}</g>`;

export const fmt = (v: number, digits = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(digits);

// ---------- Plots ----------

export interface Plot {
  X: (v: number) => number;
  Y: (v: number) => number;
  axes: (labels?: { x?: string; y?: string }) => string;
  /** The curve of `f`, drawn from the left up to `t` of the way. */
  curve: (f: (x: number) => number, t?: number, color?: string, width?: number) => string;
}

export function plot(x: number, y: number, w: number, h: number, xMin: number, xMax: number, yMin: number, yMax: number): Plot {
  const X = (v: number) => x + ((v - xMin) / (xMax - xMin)) * w;
  const Y = (v: number) => y + h - ((v - yMin) / (yMax - yMin)) * h;
  return {
    X,
    Y,
    axes: (labels = {}) => {
      const zeroY = clamp(Y(0), y, y + h);
      const zeroX = clamp(X(0), x, x + w);
      return (
        rect(x, y, w, h, C.surface, 16) +
        line(x + 12, zeroY, x + w - 12, zeroY, C.line, 3) +
        line(zeroX, y + 12, zeroX, y + h - 12, C.line, 3) +
        (labels.x ? text(x + w - 16, zeroY - 14, labels.x, { size: 24, fill: C.ink3, anchor: 'end' }) : '') +
        (labels.y ? text(zeroX + 14, y + 36, labels.y, { size: 24, fill: C.ink3 }) : '')
      );
    },
    curve: (f, t = 1, color = C.teal, width = 6) => {
      if (t <= 0) return '';
      const steps = 160;
      const pts: string[] = [];
      for (let i = 0; i <= steps * t; i++) {
        const v = xMin + ((xMax - xMin) * i) / steps;
        const fy = f(v);
        if (fy < yMin - (yMax - yMin) || fy > yMax + (yMax - yMin)) continue;
        pts.push(`${X(v).toFixed(1)},${clamp(Y(fy), y - 4, y + h + 4).toFixed(1)}`);
      }
      return `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"/>`;
    },
  };
}

// ---------- The frame ----------

export interface FrameInput {
  area: string;
  title: string;
  caption: string;
  /** Progress through the whole video, 0–1. */
  progress: number;
  body: string;
}

/**
 * A full frame: progress line on top, the area and the video title, the diagram, and the caption
 * panel at the bottom (so the lesson works muted).
 */
export function frame(f: FrameInput): string {
  const titleLines = wrap(f.title, L.x1 - L.x0, 50, 0.52);
  const captionLines = wrap(f.caption, L.x1 - L.x0 - 56, 32, 0.47).slice(0, 4);
  const captionH = 48 + captionLines.length * 44;
  const capY = H - 40 - captionH; // anchored to the bottom; three lines start at L.captionTop
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
${rect(0, 0, W, H, C.page)}
${rect(0, 0, W * clamp(f.progress), 8, C.teal)}
${text(L.x0, 92, f.area.toUpperCase(), { size: 24, weight: 600, fill: C.goldText, spacing: 3 })}
${lines(L.x0, 152, titleLines, 60, { size: 50, weight: 700 })}
${f.body}
${rect(L.x0 - 8, capY, L.x1 - L.x0 + 16, captionH, C.surface, 20)}
${lines(L.x0 + 24, capY + 58, captionLines, 44, { size: 32, weight: 600, fill: C.ink })}
${text(W - 64, H - 16, 'doshomik bytes', { size: 18, fill: C.ink3, anchor: 'end', spacing: 2 })}
</svg>`;
}
