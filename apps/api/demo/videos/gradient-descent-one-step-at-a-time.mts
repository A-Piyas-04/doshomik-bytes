import { arrow, C, circle, easeOut, group, L, line, plot, seg, text } from '../draw.mts';
import { type Video } from './kit.mts';

const loss = (w: number) => 0.5 * (w - 2) ** 2 + 0.3;
const descend = (w0: number, lr: number, n: number) => {
  const ws = [w0];
  for (let i = 0; i < n; i++) ws.push(ws[i]! - lr * (ws[i]! - 2));
  return ws;
};
const gdPlot = () => plot(L.x0, 290, 736, 500, -2, 6, 0, 9);
/** Clips to gdPlot's box, so a diverging trail can't leave it. */
const gdClip = (inner: string) =>
  `<defs><clipPath id="gd-box"><rect x="${L.x0}" y="290" width="736" height="500" rx="16"/></clipPath></defs><g clip-path="url(#gd-box)">${inner}</g>`;
/** Notes sit in the empty middle of the valley, clear of the "loss" label and both walls. */
const GD_NOTE_X = 432;

function trail(ws: number[], k: number, color: string, pl = gdPlot()) {
  let out = '';
  for (let i = 1; i <= k && i < ws.length; i++) out += line(pl.X(ws[i - 1]!), pl.Y(loss(ws[i - 1]!)), pl.X(ws[i]!), pl.Y(loss(ws[i]!)), color, 3, 'opacity="0.8"');
  for (let i = 0; i <= k && i < ws.length; i++) out += circle(pl.X(ws[i]!), pl.Y(loss(ws[i]!)), 8, color);
  const w = ws[Math.min(k, ws.length - 1)]!;
  return out + circle(pl.X(w), pl.Y(loss(w)), 18, C.ink);
}

export const gradientDescent: Video = {
  slug: 'gradient-descent-one-step-at-a-time',
  title: 'Gradient descent, one step at a time',
  area: 'ML fundamentals',
  topic: 'Gradient descent',
  body: 'How a model walks downhill on its loss, one step at a time, and what the learning rate does when it is too small, about right or too large.',
  poster: [2, 0.75],
  scenes: [
    {
      caption: 'Training means finding the weights that make the loss small. Picture the loss as a valley.',
      draw: (p) => {
        const pl = gdPlot();
        return (
          pl.axes({ x: 'weight w', y: 'loss' }) +
          pl.curve(loss, easeOut(seg(p, 0, 0.6))) +
          group(circle(pl.X(2), pl.Y(0.3), 12, C.gold) + text(pl.X(2), pl.Y(0.3) - 26, 'minimum', { size: 28, fill: C.goldText, anchor: 'middle', weight: 700 }), seg(p, 0.65, 0.8))
        );
      },
    },
    {
      caption: 'The gradient is the slope where you stand. Gradient descent steps the other way: downhill.',
      draw: (p) => {
        const pl = gdPlot();
        const w = -1;
        const slope = w - 2;
        const t = seg(p, 0.15, 0.45);
        const tan = line(pl.X(w - 0.9), pl.Y(loss(w) - 0.9 * slope), pl.X(w + 0.9), pl.Y(loss(w) + 0.9 * slope), C.gold, 4);
        return (
          pl.axes({ x: 'weight w', y: 'loss' }) +
          pl.curve(loss) +
          circle(pl.X(w), pl.Y(loss(w)), 18, C.ink) +
          group(tan + text(pl.X(w) + 30, pl.Y(loss(w)) - 40, 'slope −3', { size: 30, mono: true, fill: C.goldText, weight: 700 }), t) +
          group(arrow(pl.X(w) + 12, pl.Y(loss(w)) + 30, pl.X(0.3), pl.Y(loss(0.3)) + 30, C.teal, easeOut(seg(p, 0.5, 0.8)), 6), seg(p, 0.5, 0.55))
        );
      },
    },
    {
      caption: 'Each step subtracts the learning rate times the slope. With a rate of 0.3, it settles into the minimum.',
      say: 'Each step subtracts the learning rate times the slope. With a rate of zero point three, it settles into the minimum.',
      draw: (p) => {
        const pl = gdPlot();
        const ws = descend(-1, 0.3, 12);
        const k = Math.floor(seg(p, 0.05, 0.95) * 12);
        return (
          pl.axes({ x: 'weight w', y: 'loss' }) +
          pl.curve(loss) +
          text(GD_NOTE_X, 372, 'w ← w − η · slope', { size: 30, mono: true, weight: 600, anchor: 'middle' }) +
          text(GD_NOTE_X, 414, 'η = 0.3', { size: 30, mono: true, fill: C.goldText, weight: 700, anchor: 'middle' }) +
          trail(ws, k, C.teal2) +
          text(GD_NOTE_X, 456, `step ${k}  loss ${loss(ws[k]!).toFixed(2)}`, { size: 28, mono: true, anchor: 'middle', fill: C.ink2 })
        );
      },
    },
    {
      caption: 'Make the rate too large and every step overshoots, bouncing higher until it leaves the valley.',
      draw: (p) => {
        const pl = gdPlot();
        const ws = descend(1, 2.4, 5);
        const k = Math.floor(seg(p, 0.05, 0.9) * 5);
        // The last step lands far outside the plot: the clip lets it leave through the top edge.
        return pl.axes({ x: 'weight w', y: 'loss' }) + pl.curve(loss) + text(GD_NOTE_X, 372, 'η = 2.4', { size: 30, mono: true, fill: C.red, weight: 700, anchor: 'middle' }) + gdClip(trail(ws, k, C.red));
      },
    },
    {
      caption: 'Too small and it crawls. When training stalls, the learning rate is one of the first things to tune.',
      draw: (p) => {
        const pl = gdPlot();
        const ws = descend(-1, 0.05, 12);
        const k = Math.floor(seg(p, 0, 0.6) * 12);
        const notes = seg(p, 0.55, 0.75);
        return (
          pl.axes({ x: 'weight w', y: 'loss' }) +
          pl.curve(loss) +
          text(GD_NOTE_X, 372, 'η = 0.05', { size: 30, mono: true, fill: C.ink2, weight: 700, anchor: 'middle' }) +
          trail(ws, k, C.ink3) +
          group(
            text(GD_NOTE_X, 436, 'too small: crawls', { size: 28, anchor: 'middle', fill: C.ink2, weight: 600 }) +
              text(GD_NOTE_X, 474, 'about right: settles', { size: 28, anchor: 'middle', fill: C.teal, weight: 600 }) +
              text(GD_NOTE_X, 512, 'too large: diverges', { size: 28, anchor: 'middle', fill: C.red, weight: 600 }),
            notes,
          )
        );
      },
    },
  ],
};
