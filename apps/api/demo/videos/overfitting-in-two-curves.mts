import { C, circle, clamp, easeInOut, easeOut, group, L, lerp, line, plot, type Plot, seg, text } from '../draw.mts';
import { curveOn, type Video } from './kit.mts';

const ofTrue = (x: number) => 3 + 2 * Math.sin(0.55 * x - 0.4);
const OF_X = [0.6, 1.4, 2.3, 3.1, 4.0, 4.9, 5.7, 6.6, 7.4, 8.3, 9.2];
const OF_Y = OF_X.map((x, i) => ofTrue(x) + [0.5, -0.4, 0.3, -0.55, 0.45, 0.2, -0.5, 0.45, -0.35, 0.4, -0.3][i]!);
/** More points from the same pattern with fresh noise: "more data". */
const OF_X2 = [1.0, 1.9, 2.7, 3.6, 4.4, 5.3, 6.1, 7.0, 7.8, 8.7, 9.6];
const OF_Y2 = OF_X2.map((x, i) => ofTrue(x) + [-0.3, 0.35, -0.2, 0.3, -0.4, -0.25, 0.4, -0.3, 0.3, -0.35, 0.25][i]!);

/** The least-squares straight line through the points. */
const ofLine = (() => {
  const n = OF_X.length;
  const mx = OF_X.reduce((a, b) => a + b, 0) / n;
  const my = OF_Y.reduce((a, b) => a + b, 0) / n;
  const slope = OF_X.reduce((s, x, i) => s + (x - mx) * (OF_Y[i]! - my), 0) / OF_X.reduce((s, x) => s + (x - mx) ** 2, 0);
  return (x: number) => my + slope * (x - mx);
})();

/**
 * A curve through every point: a cubic Hermite spline plus a bump between each pair of points,
 * alternating up and down, so it swings the way an over-flexible model does.
 */
const ofWiggle = (() => {
  const xs = OF_X;
  const ys = OF_Y;
  const m = ys.map((_, i) => {
    const a = Math.max(0, i - 1);
    const b = Math.min(ys.length - 1, i + 1);
    return (ys[b]! - ys[a]!) / (xs[b]! - xs[a]!);
  });
  return (x: number) => {
    let i = 0;
    while (i < xs.length - 2 && x > xs[i + 1]!) i++;
    const h = xs[i + 1]! - xs[i]!;
    const s = clamp((x - xs[i]!) / h);
    const s2 = s * s;
    const s3 = s2 * s;
    const spline = (2 * s3 - 3 * s2 + 1) * ys[i]! + (s3 - 2 * s2 + s) * h * m[i]! + (-2 * s3 + 3 * s2) * ys[i + 1]! + (s3 - s2) * h * m[i + 1]!;
    return spline + (i % 2 === 0 ? 0.42 : -0.42) * Math.sin(Math.PI * s);
  };
})();

const ofPlot = (h = 500) => plot(L.x0, 290, 736, h, 0, 10, 0, 6.5);
const ofDots = (pl: Plot, xs: number[], ys: number[], appear = 1, color: string = C.teal, r = 11) =>
  xs.map((x, i) => group(circle(pl.X(x), pl.Y(ys[i]!), r, color), seg(appear, (i / xs.length) * 0.7, (i / xs.length) * 0.7 + 0.3))).join('');

const trainLoss = (e: number) => 0.12 + 1.7 * Math.exp(-e / 9);
const valLoss = (e: number) => 0.3 + 1.6 * Math.exp(-e / 9) + 0.0003 * e * e;
const BEST_EPOCH = (() => {
  let best = 0;
  for (let e = 0; e <= 50; e += 0.25) if (valLoss(e) < valLoss(best)) best = e;
  return best;
})();
const lossPlot = () => plot(L.x0, 290, 736, 470, 0, 50, 0, 2.4);

/** Both loss curves, drawn to `t`, with their direct labels; `under` goes between the plot and the curves. */
function lossCurves(t: number, labels: number, under = '') {
  const pl = lossPlot();
  return (
    pl.axes({ y: 'loss' }) +
    under +
    text(L.x1, 798, 'training time (epochs) →', { size: 24, fill: C.ink3, anchor: 'end' }) +
    pl.curve(trainLoss, t, C.teal2, 6) +
    pl.curve(valLoss, t, C.teal, 6) +
    group(text(pl.X(8), 740, 'training', { size: 28, weight: 700, fill: C.teal2 }), labels) +
    group(text(pl.X(10), 520, 'validation', { size: 28, weight: 700, fill: C.teal }), labels)
  );
}

export const overfitting: Video = {
  slug: 'overfitting-in-two-curves',
  title: 'Overfitting, in two curves',
  area: 'ML fundamentals',
  topic: 'Overfitting and regularisation',
  body: 'A model can ace its training data and still fail on new data. See overfitting in two loss curves, and the usual fixes: early stopping, more data, weight decay and dropout.',
  poster: [3, 1],
  scenes: [
    {
      caption: 'Here is some noisy data. A straight line is too simple to follow its shape, so it misses the pattern. That is underfitting.',
      draw: (p) => {
        const pl = ofPlot();
        return (
          pl.axes({ x: 'x', y: 'y' }) +
          curveOn(pl, ofLine, 0, 10, easeOut(seg(p, 0.45, 0.75)), C.ink3, 5) +
          ofDots(pl, OF_X, OF_Y, seg(p, 0, 0.4)) +
          group(text(L.x0 + 28, 740, 'straight line: underfits', { size: 28, weight: 700, fill: C.ink2 }), seg(p, 0.72, 0.86))
        );
      },
    },
    {
      caption: 'A curve that bends through every point fits the training data perfectly. But it has memorised the noise, not the pattern.',
      draw: (p) => {
        const pl = ofPlot();
        return (
          pl.axes({ x: 'x', y: 'y' }) +
          group(curveOn(pl, ofLine, 0, 10, 1, C.ink3, 5), 1 - seg(p, 0, 0.15)) +
          curveOn(pl, ofWiggle, OF_X[0]!, OF_X[OF_X.length - 1]!, easeInOut(seg(p, 0.1, 0.6)), C.red, 5) +
          ofDots(pl, OF_X, OF_Y) +
          group(text(L.x0 + 28, 740, 'hits every point: memorised', { size: 28, weight: 700, fill: C.red }), seg(p, 0.6, 0.74))
        );
      },
    },
    {
      caption: 'Training loss keeps falling, but loss on held-out validation data turns back up. The gap between them is overfitting.',
      draw: (p) => {
        const pl = lossPlot();
        const g = seg(p, 0.62, 0.8);
        const pts: string[] = [];
        for (let e = BEST_EPOCH; e <= 50; e += 0.5) pts.push(`${pl.X(e).toFixed(1)},${pl.Y(valLoss(e)).toFixed(1)}`);
        for (let e = 50; e >= BEST_EPOCH; e -= 0.5) pts.push(`${pl.X(e).toFixed(1)},${pl.Y(trainLoss(e)).toFixed(1)}`);
        return (
          lossCurves(easeInOut(seg(p, 0, 0.6)), seg(p, 0.25, 0.4), group(`<polygon points="${pts.join(' ')}" fill="${C.red}" opacity="0.14"/>`, g)) +
          group(text(L.x1 - 16, 670, 'overfitting', { size: 30, weight: 700, fill: C.red, anchor: 'end' }), seg(p, 0.72, 0.86))
        );
      },
    },
    {
      caption: 'The best moment to stop is where validation loss is lowest. Keeping the model from that point is called early stopping.',
      draw: (p) => {
        const pl = lossPlot();
        const bx = pl.X(BEST_EPOCH);
        const by = pl.Y(valLoss(BEST_EPOCH));
        const a = seg(p, 0.15, 0.4);
        return (
          lossCurves(1, 1) +
          group(line(bx, 304, bx, 746, C.gold, 4, 'stroke-dasharray="12 10"'), a) +
          group(circle(bx, by, 15, C.gold), seg(p, 0.3, 0.45)) +
          group(text(bx + 18, 344, 'early stopping', { size: 30, weight: 700, fill: C.goldText }) + text(bx + 18, 380, 'lowest validation loss', { size: 24, fill: C.goldText, weight: 600 }), seg(p, 0.45, 0.6))
        );
      },
    },
    {
      caption: 'Other fixes help too: more data, weight decay and dropout. Each makes memorising harder, so the model learns a smoother fit.',
      draw: (p) => {
        const pl = ofPlot(330);
        const t = easeInOut(seg(p, 0.15, 0.75));
        const morph = (x: number) => lerp(ofWiggle(x), ofTrue(x), t);
        const a = OF_X[0]!;
        const b = OF_X[OF_X.length - 1]!;
        const fixes: [string, string][] = [
          ['more data', 'harder to memorise'],
          ['weight decay', 'keeps the weights small'],
          ['dropout', 'switches off random units'],
        ];
        return (
          pl.axes({ x: 'x', y: 'y' }) +
          group(curveOn(pl, morph, a, b, 1, C.red, 5), 1 - t) +
          group(curveOn(pl, morph, a, b, 1, C.gold, 6), t) +
          ofDots(pl, OF_X2, OF_Y2, seg(p, 0.1, 0.3), C.teal2, 9) +
          ofDots(pl, OF_X, OF_Y, 1, C.teal, 10) +
          group(text(L.x0 + 28, 596, 'smoother fit', { size: 28, weight: 700, fill: C.goldText }), seg(p, 0.78, 0.9)) +
          fixes
            .map(([name, what], i) =>
              group(text(L.x0 + 28, 690 + i * 50, name, { size: 28, weight: 700, fill: C.teal }) + text(330, 690 + i * 50, what, { size: 26, fill: C.ink2 }), easeOut(seg(p, 0.1 + i * 0.2, 0.25 + i * 0.2))),
            )
            .join('')
        );
      },
    },
  ],
};
