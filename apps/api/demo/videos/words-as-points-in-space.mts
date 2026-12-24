import { arrow, C, circle, easeInOut, easeOut, fmt, group, L, lerp, line, plot, type Plot, rect, seg, text } from '../draw.mts';
import { chipAt, rand, type Video } from './kit.mts';

/** Made-up 2-D positions: animals up-left, cities up-right, words for moving below. */
const WORDS: [string, number, number, number][] = [
  ['cat', -3.0, 2.0, 0],
  ['dog', -2.4, 2.5, 0],
  ['horse', -3.6, 1.3, 0],
  ['cow', -2.5, 0.7, 0],
  ['Dhaka', 2.3, 2.2, 1],
  ['Delhi', 3.2, 1.7, 1],
  ['Paris', 2.5, 1.0, 1],
  ['Tokyo', 3.6, 2.6, 1],
  ['run', -1.0, -2.3, 2],
  ['walk', 0.2, -2.7, 2],
  ['swim', 1.2, -2.1, 2],
  ['jump', -0.1, -1.6, 2],
];
const embPlot = () => plot(L.x0, 290, 736, 510, -5, 5, -3.5, 3.5);
const cosSim = (a: [number, number], b: [number, number]) => (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));
const wordAt = (w: string): [number, number] => {
  const found = WORDS.find((x) => x[0] === w)!;
  return [found[1], found[2]];
};

/** The scatter of words, with optional cluster washes and per-word fading. */
function wordMap(pl: Plot, o: { appear?: number; washes?: number; fade?: (w: string) => number } = {}) {
  let out = '';
  const washes: [number, number, number, number, string, number, number, 'middle' | 'start'][] = [
    // ellipse cx, cy, rx, ry; label, its x and y (all px)
    [238, 432, 125, 92, 'animals', 238, 328, 'middle'],
    [680, 415, 116, 84, 'cities', 680, 320, 'middle'],
    [470, 705, 140, 70, 'moving', 626, 712, 'start'],
  ];
  washes.forEach(([cx, cy, rx, ry, label, lx, ly, anchor], i) => {
    const a = seg(o.washes ?? 0, i * 0.25, i * 0.25 + 0.4);
    out += group(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${C.tealWash}"/>` + text(lx, ly, label, { size: 26, fill: C.ink2, anchor, weight: 700 }), a);
  });
  WORDS.forEach(([w, x, y], i) => {
    const a = seg(o.appear ?? 1, (i / WORDS.length) * 0.7, (i / WORDS.length) * 0.7 + 0.3) * (o.fade?.(w) ?? 1);
    out += group(circle(pl.X(x), pl.Y(y), 10, C.teal) + text(pl.X(x) + 16, pl.Y(y) + 9, w, { size: 26, weight: 600 }), a);
  });
  return out;
}

export const embeddings: Video = {
  slug: 'words-as-points-in-space',
  title: 'Words as points in space',
  area: 'LLMs',
  topic: 'Word embeddings',
  body: 'How a model turns each word into a list of numbers, why similar words land close together, and how a direction, like man to woman, carries meaning.',
  poster: [3, 1],
  scenes: [
    {
      caption: 'To a model, every word is a list of numbers, called an embedding. Words used in similar ways get similar lists.',
      draw: (p) => {
        const rows: [string, string, number][] = [
          ['cat', '[ 0.62, 0.18, −0.40, 0.33, … ]', 380],
          ['dog', '[ 0.58, 0.22, −0.35, 0.29, … ]', 480],
          ['Dhaka', '[ −0.31, 0.77, 0.09, −0.52, … ]', 660],
        ];
        let out = '';
        rows.forEach(([w, v, y], i) => {
          const a = seg(p, i * 0.15, i * 0.15 + 0.2);
          out += group(chipAt(134, y, w, { w: 140, h: 60, size: 30 }) + arrow(214, y, 262, y, C.teal2, 1, 4) + text(280, y + 10, v, { size: 28, mono: true, fill: C.teal, weight: 700 }), a);
        });
        out += group(rect(L.x0 - 10, 338, 756, 184, 'none', 16, `stroke="${C.gold}" stroke-width="4"`) + text(L.x1, 562, 'similar', { size: 28, weight: 700, fill: C.goldText, anchor: 'end' }), seg(p, 0.65, 0.8));
        return out;
      },
    },
    {
      caption: 'Plot each word as a point, and similar words cluster: animals in one place, cities in another, words for moving in a third.',
      draw: (p) => {
        const pl = embPlot();
        return pl.axes() + wordMap(pl, { appear: seg(p, 0, 0.5), washes: seg(p, 0.5, 0.95) });
      },
    },
    {
      caption: 'Closeness means similar use. It is often measured by the angle between two vectors, called cosine similarity.',
      draw: (p) => {
        const pl = embPlot();
        const ox = pl.X(0);
        const oy = pl.Y(0);
        const keep = new Set(['cat', 'dog', 'Dhaka']);
        const to = (w: string, color: string, t: number) => {
          const [x, y] = wordAt(w);
          const X = pl.X(x);
          const Y = pl.Y(y);
          const d = Math.hypot(X - ox, Y - oy);
          return arrow(ox, oy, X - ((X - ox) * 16) / d, Y - ((Y - oy) * 16) / d, color, t, 4);
        };
        const arc = (w1: string, w2: string, r: number, color: string) => {
          const [x1, y1] = wordAt(w1);
          const [x2, y2] = wordAt(w2);
          const a1 = Math.atan2(pl.Y(y1) - oy, pl.X(x1) - ox);
          let a2 = Math.atan2(pl.Y(y2) - oy, pl.X(x2) - ox);
          if (a2 - a1 > Math.PI) a2 -= 2 * Math.PI;
          if (a1 - a2 > Math.PI) a2 += 2 * Math.PI;
          const pts = Array.from({ length: 41 }, (_, k) => {
            const a = lerp(a1, a2, k / 40);
            return `${(ox + r * Math.cos(a)).toFixed(1)},${(oy + r * Math.sin(a)).toFixed(1)}`;
          });
          return `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"/>`;
        };
        const cd = cosSim(wordAt('cat'), wordAt('dog'));
        const cD = cosSim(wordAt('cat'), wordAt('Dhaka'));
        return (
          pl.axes() +
          wordMap(pl, { fade: (w) => (keep.has(w) ? 1 : 1 - 0.75 * seg(p, 0, 0.15)) }) +
          to('cat', C.teal2, easeOut(seg(p, 0.1, 0.3))) +
          to('dog', C.teal2, easeOut(seg(p, 0.15, 0.35))) +
          to('Dhaka', C.teal2, easeOut(seg(p, 0.2, 0.4))) +
          group(arc('cat', 'dog', 170, C.gold), seg(p, 0.4, 0.5)) +
          group(arc('cat', 'Dhaka', 70, C.ink3), seg(p, 0.6, 0.7)) +
          group(text(L.x0 + 20, 600, `cos(cat, dog) = ${fmt(cd)}`, { size: 26, mono: true, weight: 700, fill: C.goldText }), seg(p, 0.48, 0.58)) +
          group(text(L.x0 + 20, 640, `cos(cat, Dhaka) = ${fmt(cD)}`, { size: 26, mono: true, weight: 700, fill: C.ink2 }), seg(p, 0.68, 0.78))
        );
      },
    },
    {
      caption: 'Directions carry meaning too: king − man + woman lands near queen. The step from man to woman matches the step from king to queen.',
      say: 'Directions carry meaning too. King, minus man, plus woman, lands near queen. The step from man to woman matches the step from king to queen.',
      draw: (p) => {
        const pl = embPlot();
        const P = (x: number, y: number): [number, number] => [pl.X(x), pl.Y(y)];
        const man = P(-3.0, -1.9);
        const woman = P(1.2, -1.5);
        const king = P(-2.4, 1.7);
        const queen = P(1.9, 2.0);
        const res = P(-2.4 + 3.0 + 1.2, 1.7 + 1.9 - 1.5);
        const shorten = (a: [number, number], b: [number, number], s = 18): [number, number, number, number] => {
          const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return [a[0] + ((b[0] - a[0]) * s) / d, a[1] + ((b[1] - a[1]) * s) / d, b[0] - ((b[0] - a[0]) * s) / d, b[1] - ((b[1] - a[1]) * s) / d];
        };
        const dot = (pt: [number, number], label: string, right: boolean, a: number, gap = 20) =>
          group(circle(pt[0], pt[1], 12, C.teal) + text(pt[0] + (right ? gap : -gap), pt[1] + 10, label, { size: 30, weight: 700, anchor: right ? 'start' : 'end' }), a);
        const mw = shorten(man, woman);
        const kr = shorten(king, res, 18);
        return (
          rect(L.x0, 290, 736, 510, C.surface, 16) +
          group(text(203, 350, 'king − man + woman', { size: 32, mono: true, weight: 700 }), seg(p, 0, 0.12)) +
          group(text(203 + 19 * 17.6, 350, '≈ queen', { size: 32, mono: true, weight: 700, fill: C.goldText }), seg(p, 0.85, 0.95)) +
          dot(man, 'man', false, seg(p, 0.05, 0.15)) +
          dot(woman, 'woman', true, seg(p, 0.1, 0.2)) +
          dot(king, 'king', false, seg(p, 0.15, 0.25)) +
          dot(queen, 'queen', true, seg(p, 0.2, 0.3), 40) +
          group(arrow(mw[0], mw[1], mw[2], mw[3], C.teal2, easeOut(seg(p, 0.3, 0.5)), 5), seg(p, 0.3, 0.33)) +
          group(text((man[0] + woman[0]) / 2, (man[1] + woman[1]) / 2 + 46, 'woman − man', { size: 26, mono: true, anchor: 'middle', fill: C.teal, weight: 700 }), seg(p, 0.45, 0.55)) +
          group(line(man[0], man[1], king[0], king[1], C.ink3, 3, 'stroke-dasharray="8 10"') + line(woman[0], woman[1], res[0], res[1], C.ink3, 3, 'stroke-dasharray="8 10"'), seg(p, 0.5, 0.6)) +
          group(arrow(kr[0], kr[1], kr[2], kr[3], C.gold, easeOut(seg(p, 0.55, 0.78)), 5), seg(p, 0.55, 0.58)) +
          group(circle(res[0], res[1], 26, 'none', `stroke="${C.gold}" stroke-width="4"`), seg(p, 0.78, 0.88)) +
          group(text((king[0] + res[0]) / 2, (king[1] + res[1]) / 2 + 46, 'same step', { size: 26, anchor: 'middle', fill: C.goldText, weight: 700 }), seg(p, 0.7, 0.8))
        );
      },
    },
    {
      caption: 'Real embeddings have hundreds of dimensions, often more. We drew just two, but closeness and direction work the same way.',
      draw: (p) => {
        const cols = 20;
        const cell = 24;
        const gx = L.x0;
        const gy = 386;
        let out = chipAt(134, 312, 'Dhaka', { w: 140, h: 56, size: 30 }) + group(text(L.x0, 370, 'one word, 300 numbers (word2vec size)', { size: 26, fill: C.ink2, weight: 600 }), seg(p, 0, 0.1));
        const shown = Math.round(300 * easeInOut(seg(p, 0.05, 0.55)));
        for (let i = 0; i < shown; i++) {
          const x = gx + (i % cols) * cell;
          const y = gy + Math.floor(i / cols) * cell;
          out += rect(x, y, cell - 3, cell - 3, C.teal, 3, `opacity="${(0.12 + 0.88 * rand(i + 500)).toFixed(2)}"`);
        }
        const a = seg(p, 0.62, 0.78);
        const mx = 620;
        const my = 520;
        out += group(arrow(gx + cols * cell + 8, my + 90, mx - 12, my + 90, C.teal2, easeOut(seg(p, 0.6, 0.72)), 4), seg(p, 0.6, 0.63));
        out += group(
          rect(mx, my, 180, 180, C.surface, 14) +
            line(mx + 12, my + 90, mx + 168, my + 90, C.line, 3) +
            line(mx + 90, my + 12, mx + 90, my + 168, C.line, 3) +
            [[-3, 2], [-2.4, 2.5], [2.3, 2.2], [3.2, 1.7], [-1, -2.3], [0.2, -2.7]].map(([x, y]) => circle(mx + 90 + x! * 20, my + 90 - y! * 20, 6, C.teal)).join('') +
            text(mx + 90, my + 220, 'what we drew: 2', { size: 24, anchor: 'middle', fill: C.ink2, weight: 600 }),
          a,
        );
        return out;
      },
    },
  ],
};
