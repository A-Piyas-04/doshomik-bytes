import { arrow, C, circle, easeInOut, easeOut, fmt, group, L, lerp, line, plot, seg, text } from '../draw.mts';
import { sigmoid, relu, type Video } from './kit.mts';

const N_IN = [0.5, -1.2, 2.0];
const N_W = [0.8, 0.3, -0.5];
const N_B = 0.2;
const N_Z = N_IN.reduce((s, x, i) => s + x * N_W[i]!, N_B); // −0.76

function neuronNet(pIn: number, pW: number) {
  const ys = [370, 540, 710];
  const nx = 600;
  const ny = 540;
  let out = '';
  ys.forEach((y, i) => {
    const a = easeOut(seg(pIn, i * 0.22, i * 0.22 + 0.4));
    const sx = 218;
    const ang = Math.atan2(ny - y, nx - sx);
    const ex = nx - 78 * Math.cos(ang);
    const ey = ny - 78 * Math.sin(ang);
    out += group(arrow(sx, y, ex, ey, C.teal2, a, 5), a);
    out += group(circle(170, y, 48, C.surface, `stroke="${C.teal}" stroke-width="4"`) + text(170, y + 11, fmt(N_IN[i]!, 1), { size: 30, mono: true, anchor: 'middle', weight: 600 }), a);
    const wa = seg(pW, i * 0.25, i * 0.25 + 0.3);
    const mx = lerp(sx, ex, 0.55);
    const my = lerp(y, ey, 0.55) - 18;
    out += group(text(mx, my, `w=${fmt(N_W[i]!, 1)}`, { size: 28, mono: true, fill: C.goldText, anchor: 'middle', weight: 600 }), wa);
  });
  out += circle(nx, ny, 78, C.teal) + text(nx, ny + 16, 'Σ  f', { size: 44, fill: C.surface, anchor: 'middle', weight: 700 });
  out += group(arrow(678, ny, 790, ny, C.teal, 1, 5), seg(pIn, 0.8, 1));
  return out;
}

export const neuron: Video = {
  slug: 'what-a-neuron-computes',
  title: 'What a neuron computes',
  area: 'Deep learning',
  topic: 'Neural networks',
  body: 'Inputs times weights, plus a bias, through an activation: the whole job of one neuron, worked through with real numbers.',
  poster: [1, 1],
  scenes: [
    {
      caption: 'A neuron is the smallest working part of a neural network. It does just two things.',
      draw: (p) => {
        const r = 120 * easeOut(seg(p, 0, 0.45));
        return (
          circle(432, 540, r, C.teal) +
          group(text(432, 560, 'Σ  f', { size: 64, fill: C.surface, anchor: 'middle', weight: 700 }), seg(p, 0.3, 0.5)) +
          group(text(300, 740, 'weighted sum', { size: 32, fill: C.ink2, anchor: 'middle', weight: 600 }), seg(p, 0.5, 0.7)) +
          group(text(570, 740, 'activation', { size: 32, fill: C.ink2, anchor: 'middle', weight: 600 }), seg(p, 0.65, 0.85)) +
          group(text(432, 740, '→', { size: 32, fill: C.ink3, anchor: 'middle' }), seg(p, 0.6, 0.75))
        );
      },
    },
    {
      caption: 'First, it multiplies each input by its own weight.',
      draw: (p) => neuronNet(seg(p, 0, 0.55), seg(p, 0.45, 0.95)),
    },
    {
      caption: 'Then it adds the products together, plus a bias. Here the sum, called z, is −0.76.',
      say: 'Then it adds the products together, plus a bias. Here the sum, called z, is minus zero point seven six.',
      draw: (p) => {
        const rows: [string, string][] = [
          ['0.5 × 0.8', '0.40'],
          ['−1.2 × 0.3', '−0.36'],
          ['2.0 × −0.5', '−1.00'],
          ['bias', '+0.20'],
        ];
        let out = '';
        rows.forEach(([l, r], i) => {
          const a = easeOut(seg(p, i * 0.13, i * 0.13 + 0.2));
          const y = 340 + i * 82;
          out += group(text(120, y, l, { size: 40, mono: true }) + text(744, y, r, { size: 40, mono: true, anchor: 'end', weight: 600 }), a);
        });
        out += group(line(120, 640, 744, 640, C.ink3, 3), seg(p, 0.55, 0.62));
        const z = seg(p, 0.62, 0.8);
        out += group(text(120, 720, 'z = Σ w·x + b', { size: 40, weight: 600 }) + text(744, 724, fmt(N_Z * easeOut(z) || N_Z, 2), { size: 56, mono: true, anchor: 'end', weight: 700, fill: C.goldText }), z);
        return out;
      },
    },
    {
      caption: 'Second, it passes z through an activation. ReLU turns negatives into zero, so this neuron outputs 0.',
      say: 'Second, it passes z through an activation. ReLU turns negative numbers into zero, so this neuron outputs zero.',
      draw: (p) => {
        const pl = plot(L.x0 + 20, 300, 696, 470, -3, 3, -1, 3);
        const zx = lerp(2, N_Z, easeInOut(seg(p, 0.4, 0.75)));
        const pt = seg(p, 0.35, 0.45);
        return (
          pl.axes({ x: 'z', y: 'output' }) +
          pl.curve(relu, easeOut(seg(p, 0, 0.4))) +
          group(line(pl.X(zx), pl.Y(-0.9), pl.X(zx), pl.Y(2.9), C.gold, 3, 'stroke-dasharray="10 10"') + circle(pl.X(zx), pl.Y(relu(zx)), 14, C.gold), pt) +
          group(text(L.x0 + 48, 360, 'ReLU(−0.76) = 0', { size: 40, mono: true, weight: 700, fill: C.goldText }), seg(p, 0.78, 0.9)) +
          group(text(L.x0 + 48, 410, 'ReLU(z) = max(0, z)', { size: 28, mono: true, fill: C.ink2 }), seg(p, 0.1, 0.3))
        );
      },
    },
    {
      caption: 'A sigmoid would give about 0.32 instead. Stack many neurons in layers, and you have a neural network.',
      say: 'A sigmoid would give about zero point three two instead. Stack many neurons in layers, and you have a neural network.',
      draw: (p) => {
        const pl = plot(L.x0 + 20, 300, 696, 470, -4, 4, -0.15, 1.15);
        const fade = 1 - seg(p, 0.5, 0.6);
        const graph =
          pl.axes({ x: 'z', y: 'σ(z)' }) +
          pl.curve(sigmoid, easeOut(seg(p, 0, 0.3))) +
          group(circle(pl.X(N_Z), pl.Y(sigmoid(N_Z)), 14, C.gold) + text(L.x0 + 48, 360, `σ(−0.76) = ${sigmoid(N_Z).toFixed(2)}`, { size: 40, mono: true, weight: 700, fill: C.goldText }), seg(p, 0.25, 0.35));
        const layers = [3, 4, 4, 2];
        const xs = [150, 340, 530, 710];
        const pos = layers.map((n, li) => Array.from({ length: n }, (_, i) => [xs[li]!, 540 + (i - (n - 1) / 2) * 110] as const));
        let net = '';
        pos.forEach((col, li) => {
          const a = seg(p, 0.6 + li * 0.08, 0.7 + li * 0.08);
          if (li > 0) for (const [x1, y1] of pos[li - 1]!) for (const [x2, y2] of col) net += group(line(x1, y1, x2, y2, C.line, 3), a);
          for (const [x, y] of col) net += group(circle(x, y, 28, li === 0 || li === layers.length - 1 ? C.teal2 : C.teal), a);
        });
        return group(graph, fade) + net;
      },
    },
  ],
};
