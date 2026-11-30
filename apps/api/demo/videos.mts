// The demo lesson videos. Each scene has a caption (shown on screen), what the narrator says (when it
// differs: symbols read badly), and a drawing for its progress p (0–1).

import { arrow, C, circle, clamp, easeInOut, easeOut, fmt, group, L, lerp, line, lines, plot, type Plot, rect, seg, text } from './draw.mts';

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

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const relu = (x: number) => Math.max(0, x);
const softmax = (xs: number[]) => {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / s);
};

/** A rounded box with a label centred in it. */
function box(cx: number, cy: number, w: number, h: number, label: string, o: { fill?: string; stroke?: string; color?: string; size?: number; mono?: boolean } = {}) {
  return (
    rect(cx - w / 2, cy - h / 2, w, h, o.fill ?? C.surface, 14, `stroke="${o.stroke ?? C.line}" stroke-width="3"`) +
    text(cx, cy + (o.size ?? 30) * 0.35, label, { size: o.size ?? 30, anchor: 'middle', fill: o.color ?? C.ink, mono: o.mono ?? true, weight: 600 })
  );
}

// ---------------------------------------------------------------------------------------------
// 1. What a neuron computes
// ---------------------------------------------------------------------------------------------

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

const neuron: Video = {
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

// ---------------------------------------------------------------------------------------------
// 2. Activation functions, compared
// ---------------------------------------------------------------------------------------------

const activations: Video = {
  slug: 'activation-functions-compared',
  title: 'Activation functions, compared',
  area: 'Deep learning',
  topic: 'Neural networks',
  body: 'Why networks need non-linear activations, and how sigmoid, tanh and ReLU differ in range and in how their gradients behave.',
  poster: [4, 1],
  scenes: [
    {
      caption: 'Without activations, stacked layers collapse into one straight-line function. Activations add the bends.',
      say: 'Without activations, stacked layers collapse into one straight line function. Activations add the bends.',
      draw: (p) => {
        const pl = plot(L.x0 + 20, 300, 696, 470, -3, 3, -2, 3);
        const bent = (x: number) => relu(x) * 1.2 - relu(x - 1.2) * 0.9 - 0.4 * relu(-x - 1);
        return (
          pl.axes() +
          pl.curve((x) => 0.5 * x, easeOut(seg(p, 0, 0.3)), C.ink3, 5) +
          group(text(L.x0 + 48, 360, 'linear ∘ linear = linear', { size: 32, mono: true, fill: C.ink2 }), seg(p, 0.1, 0.3) * (1 - seg(p, 0.5, 0.6))) +
          pl.curve(bent, easeOut(seg(p, 0.5, 0.9)), C.teal, 7) +
          group(text(L.x0 + 48, 360, '+ activation = bends', { size: 32, mono: true, fill: C.goldText, weight: 700 }), seg(p, 0.6, 0.7))
        );
      },
    },
    {
      caption: 'Sigmoid squeezes any number into 0 to 1. Far from zero it goes flat, so its gradient almost vanishes.',
      say: 'Sigmoid squeezes any number into the range zero to one. Far from zero it goes flat, so its gradient almost vanishes.',
      draw: (p) => {
        const pl = plot(L.x0 + 20, 300, 696, 470, -6, 6, -0.2, 1.2);
        const tails = seg(p, 0.55, 0.7);
        return (
          pl.axes({ x: 'x', y: 'sigmoid' }) +
          group(rect(pl.X(-6), 312, pl.X(-3) - pl.X(-6), 446, C.red, 0, 'opacity="0.08"') + rect(pl.X(3), 312, pl.X(6) - pl.X(3) - 12, 446, C.red, 0, 'opacity="0.08"'), tails) +
          pl.curve(sigmoid, easeOut(seg(p, 0, 0.5))) +
          group(text(pl.X(-4.5), pl.Y(0.55), 'flat', { size: 30, fill: C.red, anchor: 'middle', weight: 700 }) + text(pl.X(4.5), pl.Y(0.45), 'flat', { size: 30, fill: C.red, anchor: 'middle', weight: 700 }), tails) +
          group(text(L.x0 + 48, 360, 'range 0 … 1', { size: 32, mono: true, fill: C.goldText, weight: 700 }), seg(p, 0.3, 0.45))
        );
      },
    },
    {
      caption: 'Tanh has the same S shape, but it is centred on zero and runs from −1 to 1.',
      say: 'Tanh has the same S shape, but it is centred on zero, and runs from minus one to one.',
      draw: (p) => {
        const pl = plot(L.x0 + 20, 300, 696, 470, -4, 4, -1.3, 1.3);
        return pl.axes({ x: 'x', y: 'tanh' }) + pl.curve(Math.tanh, easeOut(seg(p, 0, 0.55))) + group(text(L.x0 + 48, 360, 'range −1 … 1', { size: 32, mono: true, fill: C.goldText, weight: 700 }), seg(p, 0.4, 0.55));
      },
    },
    {
      caption: 'ReLU passes positive values through and zeroes the rest. Its gradient stays 1 for positive inputs, so deep networks train well.',
      say: 'ReLU passes positive values through, and zeroes the rest. Its gradient stays at one for positive inputs, so deep networks train well.',
      draw: (p) => {
        const pl = plot(L.x0 + 20, 300, 696, 470, -3, 3, -1, 3);
        return (
          pl.axes({ x: 'x', y: 'ReLU' }) +
          pl.curve(relu, easeOut(seg(p, 0, 0.45))) +
          group(text(pl.X(1.5) + 24, pl.Y(1.5) + 8, 'slope 1', { size: 30, fill: C.goldText, weight: 700 }), seg(p, 0.5, 0.65)) +
          group(text(pl.X(-1.6), pl.Y(0) - 18, 'slope 0', { size: 30, fill: C.ink3, weight: 700, anchor: 'middle' }), seg(p, 0.6, 0.75))
        );
      },
    },
    {
      caption: 'Use ReLU inside the network, and sigmoid or softmax at the output when you need probabilities.',
      draw: (p) => {
        const items: [string, string, (x: number) => number, number, number, number][] = [
          ['sigmoid', '0 … 1', sigmoid, -6, 6, -0.2],
          ['tanh', '−1 … 1', Math.tanh, -3, 3, -1.2],
          ['ReLU', '0 … ∞', relu, -2, 2, -0.6],
        ];
        return items
          .map(([name, range, f, a, b, lo], i) => {
            const x = 64 + i * 258;
            const pl = plot(x, 380, 220, 240, a, b, lo, name === 'ReLU' ? 2.2 : name === 'sigmoid' ? 1.2 : 1.2);
            const o = easeOut(seg(p, i * 0.2, i * 0.2 + 0.3));
            return group(pl.axes() + pl.curve(f, 1, C.teal, 5) + text(x + 110, 680, name, { size: 34, weight: 700, anchor: 'middle' }) + text(x + 110, 722, range, { size: 28, mono: true, fill: C.ink2, anchor: 'middle' }), o);
          })
          .join('');
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 3. Gradient descent, one step at a time
// ---------------------------------------------------------------------------------------------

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

const gradientDescent: Video = {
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

// ---------------------------------------------------------------------------------------------
// 4. Backpropagation and the chain rule
// ---------------------------------------------------------------------------------------------

function backpropGraph(forward: number, back: number, params: number) {
  const cx = 380;
  const rows = [320, 450, 580, 710];
  const chain = ['x = 2', 'u = w · x', 'y = u + b', 'L = (y − t)²'];
  const side: [string, number][] = [
    ['w = 3', 450],
    ['b = 1', 580],
    ['t = 5', 710],
  ];
  let out = '';
  rows.forEach((y, i) => {
    out += box(cx, y, 250, 66, chain[i]!, { size: 30 });
    if (i > 0) out += arrow(cx, rows[i - 1]! + 34, cx, y - 34, C.teal2, easeOut(seg(forward, (i - 1) * 0.3, (i - 1) * 0.3 + 0.3)), 4);
  });
  for (const [label, y] of side) {
    out += box(150, y, 150, 58, label, { size: 28, fill: C.cream, stroke: C.cream });
    out += line(225, y, 255, y, C.ink3, 3);
  }
  // Forward values (teal), right of the chain.
  const values: [string, number][] = [
    ['u = 6', 450],
    ['y = 7', 580],
    ['L = 4', 710],
  ];
  values.forEach(([v, y], i) => {
    out += group(text(540, y - 4, v, { size: 32, mono: true, fill: C.teal, weight: 700 }), seg(forward, i * 0.3 + 0.2, i * 0.3 + 0.35));
  });
  // Gradients (gold), right of the chain, under the values; params under their boxes.
  out += group(text(540, 618, '∂L/∂y = 4', { size: 28, mono: true, fill: C.goldText, weight: 700 }) + arrow(510, 690, 510, 610, C.gold, 1, 4), seg(back, 0, 0.3));
  out += group(text(540, 488, '∂L/∂u = 4', { size: 28, mono: true, fill: C.goldText, weight: 700 }) + arrow(510, 560, 510, 480, C.gold, 1, 4), seg(back, 0.4, 0.6));
  out += group(text(150, 640, '∂L/∂b = 4', { size: 26, mono: true, fill: C.goldText, weight: 700, anchor: 'middle' }), seg(params, 0, 0.3));
  out += group(text(150, 510, '∂L/∂w = 8', { size: 26, mono: true, fill: C.goldText, weight: 700, anchor: 'middle' }), seg(params, 0.5, 0.8));
  return out;
}

const backprop: Video = {
  slug: 'backpropagation-and-the-chain-rule',
  title: 'Backpropagation and the chain rule',
  area: 'Deep learning',
  topic: 'Backpropagation',
  body: 'A forward pass, then gradients flowing backwards through a three-step network: the chain rule with numbers you can check by hand.',
  poster: [3, 1],
  scenes: [
    {
      caption: 'Backpropagation finds how much each weight changed the loss. Take a tiny network: multiply by w, add b, compare with a target.',
      draw: (p) => group(backpropGraph(0, 0, 0), easeOut(seg(p, 0, 0.35))),
    },
    {
      caption: 'The forward pass runs top to bottom: 2 × 3 = 6, plus 1 is 7, and against a target of 5 the loss is 4.',
      say: 'The forward pass runs top to bottom. Two times three is six, plus one is seven, and against a target of five, the loss is four.',
      draw: (p) => backpropGraph(p, 0, 0),
    },
    {
      caption: 'Now go backwards. The slope of the loss with respect to y is 2 × (7 − 5) = 4.',
      say: 'Now go backwards. The slope of the loss with respect to y is two times seven minus five, which is four.',
      draw: (p) => backpropGraph(1, seg(p, 0.2, 0.6) * 0.3, 0),
    },
    {
      caption: 'Addition passes the gradient straight through, so b and u both get 4. Multiplication scales it by the input, so w gets 4 × 2 = 8.',
      say: 'Addition passes the gradient straight through, so b and u both get four. Multiplication scales it by the input, so w gets four times two, which is eight.',
      draw: (p) => backpropGraph(1, 0.3 + seg(p, 0, 0.4) * 0.7, seg(p, 0.3, 0.95)),
    },
    {
      caption: 'That is the chain rule: multiply the local slopes along the path. Gradient descent then moves w and b against them.',
      draw: (p) => {
        const a = easeOut(seg(p, 0.1, 0.4));
        return (
          group(backpropGraph(1, 1, 1), 1 - 0.75 * a) +
          group(
            rect(L.x0 + 20, 380, 696, 300, C.surface, 20, `stroke="${C.gold}" stroke-width="3"`) +
              text(432, 450, '∂L/∂w = ∂L/∂y · ∂y/∂u · ∂u/∂w', { size: 30, mono: true, anchor: 'middle', weight: 600 }) +
              text(432, 540, '= 4 · 1 · 2 = 8', { size: 50, mono: true, anchor: 'middle', weight: 700, fill: C.goldText }) +
              text(432, 630, 'w ← w − η · 8', { size: 32, mono: true, anchor: 'middle', fill: C.teal, weight: 700 }),
            a,
          )
        );
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 5. Softmax turns scores into probabilities
// ---------------------------------------------------------------------------------------------

const CLASSES = ['cat', 'dog', 'bird'];
const LOGITS = [2.0, 1.0, 0.1];
const EXPS = LOGITS.map(Math.exp);
const PROBS = softmax(LOGITS);

/** Horizontal bars in cream tracks, with every value in one right-hand column, clear of the tracks. */
function bars(values: number[], max: number, label: (v: number, i: number) => string, colors?: string[]) {
  const x0 = 220;
  const span = 440;
  return values
    .map((v, i) => {
      const y = 360 + i * 150;
      const w = Math.max(6, (Math.max(0, v) / max) * span);
      return (
        text(64, y + 14, CLASSES[i]!, { size: 40, weight: 700 }) +
        rect(x0, y - 34, span, 68, C.cream, 12) +
        rect(x0, y - 34, w, 68, colors?.[i] ?? C.teal2, 12) +
        text(L.x1, y + 12, label(v, i), { size: 32, mono: true, weight: 700, anchor: 'end', fill: C.ink })
      );
    })
    .join('');
}

const softmaxVideo: Video = {
  slug: 'softmax-scores-to-probabilities',
  title: 'Softmax turns scores into probabilities',
  area: 'Transformers',
  topic: 'Softmax',
  body: 'From raw scores to probabilities in two moves, exponentiate and normalise, and what temperature does to the result.',
  poster: [2, 1],
  scenes: [
    {
      caption: "A model's last layer gives raw scores, called logits. They can be any size, and they don't add up to anything.",
      draw: (p) => group(text(64, 290, 'scores (logits)', { size: 30, fill: C.ink2, weight: 600 }) + bars(LOGITS.map((v) => v * easeOut(seg(p, 0, 0.5))), 2.5, (v) => v.toFixed(1)), seg(p, 0, 0.2)),
    },
    {
      caption: 'Softmax first raises e to each score. Every value turns positive, and bigger scores pull further ahead.',
      say: 'Softmax first raises e to the power of each score. Every value turns positive, and bigger scores pull further ahead.',
      draw: (p) => {
        const t = easeInOut(seg(p, 0.1, 0.7));
        const vals = LOGITS.map((l, i) => lerp(l * (8 / 2.5), EXPS[i]!, t));
        return text(64, 290, 'e ^ score', { size: 30, fill: C.ink2, weight: 600, mono: true }) + bars(vals, 8, (_v, i) => (t < 1 ? lerp(LOGITS[i]!, EXPS[i]!, t) : EXPS[i]!).toFixed(2));
      },
    },
    {
      caption: 'Then it divides each by their total, about 11.2. Now every value is between 0 and 1, and they add up to 1.',
      say: 'Then it divides each one by their total, about eleven point two. Now every value is between zero and one, and they add up to one.',
      draw: (p) => {
        const t = easeInOut(seg(p, 0.1, 0.6));
        const vals = EXPS.map((e, i) => lerp(e / 8, PROBS[i]!, t));
        return (
          text(64, 290, `÷ ${EXPS.reduce((a, b) => a + b, 0).toFixed(2)}`, { size: 30, fill: C.ink2, weight: 600, mono: true }) +
          bars(vals, 1, (v) => `${Math.round(v * 100)}%`, [C.gold, C.teal2, C.teal2]) +
          group(text(432, 800, '66% + 24% + 10% = 100%', { size: 34, mono: true, anchor: 'middle', weight: 700, fill: C.teal }), seg(p, 0.7, 0.85))
        );
      },
    },
    {
      caption: 'Dividing the scores by a temperature first changes the shape: low T sharpens the top answer, high T spreads it out.',
      say: 'Dividing the scores by a temperature first changes the shape. A low temperature sharpens the top answer, a high one spreads it out.',
      draw: (p) => {
        const T = p < 0.45 ? lerp(1, 0.4, easeInOut(seg(p, 0.05, 0.4))) : lerp(0.4, 3, easeInOut(seg(p, 0.5, 0.9)));
        const probs = softmax(LOGITS.map((l) => l / T));
        return text(64, 290, `T = ${T.toFixed(1)}`, { size: 36, mono: true, weight: 700, fill: C.goldText }) + bars(probs, 1, (v) => `${Math.round(v * 100)}%`, [C.gold, C.teal2, C.teal2]);
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 6. Attention in one picture
// ---------------------------------------------------------------------------------------------

const TOKENS = ['The', 'cat', 'sat', 'on', 'the', 'mat'];
const SCORES = [0.2, 2.1, 1.0, 0.6, 0.1, 1.4];
const WEIGHTS = softmax(SCORES.map((s) => s / 2));
const tokY = (i: number) => 330 + i * 86;

function chips(highlight: number, appear = 1) {
  return TOKENS.map((t, i) =>
    group(
      rect(64, tokY(i) - 34, 150, 64, i === highlight ? C.gold : C.surface, 14, `stroke="${i === highlight ? C.gold : C.line}" stroke-width="3"`) +
        text(139, tokY(i) + 10, t, { size: 32, weight: 700, anchor: 'middle', fill: C.ink }),
      seg(appear, i * 0.12, i * 0.12 + 0.25),
    ),
  ).join('');
}

const attention: Video = {
  slug: 'attention-in-one-picture',
  title: 'Attention in one picture',
  area: 'Transformers',
  topic: 'Attention mechanism',
  body: 'One word asks every other word how relevant it is: dot products, scaling, softmax, and a weighted mix of values.',
  poster: [3, 1],
  scenes: [
    {
      caption: 'In attention, every word looks at every other word and decides how much each one matters to it.',
      draw: (p) => {
        let arcs = '';
        const a = seg(p, 0.55, 0.85);
        for (let i = 0; i < TOKENS.length; i++)
          for (let j = i + 1; j < TOKENS.length; j++) {
            const y1 = tokY(i);
            const y2 = tokY(j);
            const bulge = 230 + (j - i) * 70;
            arcs += `<path d="M214 ${y1} C ${bulge + 214} ${y1}, ${bulge + 214} ${y2}, 214 ${y2}" fill="none" stroke="${C.teal2}" stroke-width="2" opacity="0.5"/>`;
          }
        return group(arcs, a) + chips(-1, seg(p, 0, 0.6));
      },
    },
    {
      caption: 'Take the word “sat”. Its query is compared with each word’s key using a dot product. Bigger means more relevant.',
      say: 'Take the word sat. Its query is compared with each word’s key, using a dot product. Bigger means more relevant.',
      draw: (p) =>
        chips(2) +
        text(260, 284, 'query · key', { size: 28, mono: true, fill: C.ink2, weight: 600 }) +
        SCORES.map((s, i) => group(text(260, tokY(i) + 12, s.toFixed(1), { size: 36, mono: true, weight: 700, fill: C.ink }), seg(p, 0.2 + i * 0.1, 0.3 + i * 0.1))).join(''),
    },
    {
      caption: 'The scores are divided by √d, the square root of the key size, then softmax turns them into weights that sum to 1.',
      say: 'The scores are divided by the square root of the key size, then softmax turns them into weights that add up to one.',
      draw: (p) => {
        const t = easeOut(seg(p, 0.15, 0.7));
        return (
          chips(2) +
          text(260, 284, '÷ √d, softmax', { size: 28, mono: true, fill: C.ink2, weight: 600 }) +
          WEIGHTS.map((w, i) => {
            const y = tokY(i);
            const bw = w * 520 * t * 1.3;
            return text(260, y + 12, SCORES[i]!.toFixed(1), { size: 30, mono: true, fill: C.ink3 }) + rect(340, y - 24, 440, 48, C.cream, 10) + rect(340, y - 24, Math.min(440, bw), 48, i === 1 ? C.gold : C.teal2, 10) + group(text(790, y + 10, `${Math.round(w * 100)}%`, { size: 28, mono: true, weight: 700, anchor: 'end', fill: C.ink }), seg(p, 0.6, 0.75));
          }).join('')
        );
      },
    },
    {
      caption: 'The output for “sat” is a weighted mix of every word’s value. Most of it comes from “cat” and “mat”.',
      say: 'The output for sat is a weighted mix of every word’s value. Most of it comes from cat, and mat.',
      draw: (p) => {
        const a = easeOut(seg(p, 0, 0.6));
        let arcs = '';
        WEIGHTS.forEach((w, i) => {
          if (i === 2) return;
          const y1 = tokY(2);
          const y2 = tokY(i);
          const bulge = 240 + Math.abs(i - 2) * 80;
          arcs += `<path d="M214 ${y1} C ${bulge + 214} ${y1}, ${bulge + 214} ${y2}, 214 ${y2}" fill="none" stroke="${i === 1 || i === 5 ? C.gold : C.teal2}" stroke-width="${(w * 60).toFixed(1)}" stroke-linecap="round" opacity="${0.85 * a}"/>`;
        });
        return arcs + chips(2) + group(text(L.x1, 284, 'out(sat) = Σ wᵢ · vᵢ', { size: 30, mono: true, anchor: 'end', weight: 700, fill: C.goldText }), seg(p, 0.5, 0.7));
      },
    },
    {
      caption: 'A transformer does this for every word at once, in several heads, layer after layer.',
      draw: (p) => {
        const cell = 78;
        const x0 = 236;
        const y0 = 330;
        let out = '';
        TOKENS.forEach((t, i) => {
          out += text(x0 - 16, y0 + i * cell + cell / 2 + 10, t, { size: 28, weight: 700, anchor: 'end' });
          out += text(x0 + i * cell + cell / 2, y0 - 16, t, { size: 24, weight: 600, anchor: 'middle', fill: C.ink2 });
        });
        TOKENS.forEach((_r, i) => {
          const row = i === 2 ? WEIGHTS : softmax(TOKENS.map((_c, j) => (i === j ? 1.2 : 0) + Math.sin(i * 1.7 + j * 2.3) * 0.9));
          row.forEach((w, j) => {
            const a = seg(p, (i + j) * 0.04, (i + j) * 0.04 + 0.2);
            out += group(rect(x0 + j * cell + 3, y0 + i * cell + 3, cell - 6, cell - 6, C.teal, 8, `opacity="${(0.12 + w * 1.6).toFixed(2)}"`), a);
          });
        });
        out += group(rect(x0 - 2, y0 + 2 * cell - 2, cell * 6 + 4, cell + 4, 'none', 10, `stroke="${C.gold}" stroke-width="5"`), seg(p, 0.6, 0.75));
        return out;
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 7. How a convolution slides
// ---------------------------------------------------------------------------------------------

const IMG = Array.from({ length: 6 }, () => [0, 0, 0, 1, 1, 1]);
const KERNEL = [
  [-1, 0, 1],
  [-1, 0, 1],
  [-1, 0, 1],
];
const conv = (r: number, c: number) => KERNEL.reduce((s, row, i) => s + row.reduce((t, k, j) => t + k * IMG[r + i]![c + j]!, 0), 0);
const CELL = 54;
const IX = 64;
const IY = 320;
const KX = 520;
const OX = 520;
const OY = 560;

function convScene(kpos: number | null, filled: number, showKernel: number, edge = 0) {
  let out = text(IX, IY - 20, 'image', { size: 26, weight: 700, fill: C.ink2 });
  IMG.forEach((row, r) =>
    row.forEach((v, c) => {
      out += rect(IX + c * CELL + 2, IY + r * CELL + 2, CELL - 4, CELL - 4, v ? C.cream : C.ink, 6) + text(IX + c * CELL + CELL / 2, IY + r * CELL + CELL / 2 + 9, String(v), { size: 24, mono: true, anchor: 'middle', fill: v ? C.ink : C.cream });
    }),
  );
  out += group(
    text(KX, IY - 20, 'kernel', { size: 26, weight: 700, fill: C.ink2 }) +
      KERNEL.map((row, r) => row.map((k, c) => rect(KX + c * CELL + 2, IY + r * CELL + 2, CELL - 4, CELL - 4, C.tealWash, 6) + text(KX + c * CELL + CELL / 2, IY + r * CELL + CELL / 2 + 9, k < 0 ? '−1' : String(k), { size: 24, mono: true, anchor: 'middle', fill: C.teal, weight: 700 })).join('')).join(''),
    showKernel,
  );
  out += group(text(OX, OY - 20, 'feature map', { size: 26, weight: 700, fill: C.ink2 }), showKernel);
  for (let i = 0; i < 16; i++) {
    const r = Math.floor(i / 4);
    const c = i % 4;
    const v = conv(r, c);
    const on = i < filled;
    out += group(rect(OX + c * CELL + 2, OY + r * CELL + 2, CELL - 4, CELL - 4, on ? C.teal : C.surface, 6, on ? `opacity="${(0.25 + v / 4).toFixed(2)}"` : `stroke="${C.line}" stroke-width="2"`), showKernel);
    if (on) out += text(OX + c * CELL + CELL / 2, OY + r * CELL + CELL / 2 + 9, String(v), { size: 24, mono: true, anchor: 'middle', fill: v >= 2 ? C.surface : C.ink, weight: 700 });
  }
  if (kpos !== null) {
    const r = Math.floor(kpos / 4);
    const c = kpos % 4;
    out += rect(IX + c * CELL - 2, IY + r * CELL - 2, CELL * 3 + 4, CELL * 3 + 4, 'none', 10, `stroke="${C.gold}" stroke-width="6"`);
    out += rect(OX + c * CELL - 1, OY + r * CELL - 1, CELL + 2, CELL + 2, 'none', 8, `stroke="${C.gold}" stroke-width="5"`);
  }
  if (edge > 0) {
    out += group(line(IX + 3 * CELL, IY - 6, IX + 3 * CELL, IY + 6 * CELL + 6, C.gold, 6) + rect(OX + CELL - 2, OY - 2, CELL * 2 + 4, CELL * 4 + 4, 'none', 10, `stroke="${C.gold}" stroke-width="5"`), edge);
  }
  return out;
}

const convolution: Video = {
  slug: 'how-a-convolution-slides',
  title: 'How a convolution slides',
  area: 'Computer vision',
  topic: 'Convolutional neural networks',
  body: 'A 3×3 kernel slides across a small image and builds a feature map, one multiply-and-add at a time. This kernel finds vertical edges.',
  poster: [2, 0.8],
  scenes: [
    {
      caption: 'A convolution slides a small grid of weights, called a kernel, across an image.',
      draw: (p) => group(convScene(null, 0, seg(p, 0.45, 0.65)), seg(p, 0, 0.3)),
    },
    {
      caption: 'At each spot it multiplies the kernel by the pixels under it and adds them up. That sum is one output pixel.',
      draw: (p) => {
        const pos = p < 0.35 ? 0 : 1;
        const filled = p > 0.7 ? 2 : p > 0.25 ? 1 : 0;
        const calc = seg(p, 0.4, 0.6);
        return (
          convScene(pos, filled, 1) +
          group(
            lines(IX, 720, ['row: −1·0 + 0·0 + 1·1 = 1', '3 rows: 1 + 1 + 1 = 3'], 46, { size: 28, mono: true, fill: C.ink, weight: 600 }),
            calc,
          )
        );
      },
    },
    {
      caption: 'Then it shifts one step and repeats, until the whole output, the feature map, is filled in.',
      draw: (p) => {
        const k = Math.min(15, Math.floor(seg(p, 0, 0.9) * 16));
        return convScene(k, k + 1, 1);
      },
    },
    {
      caption: 'This kernel lights up where dark meets light: a vertical edge. A CNN learns its own kernels for edges, textures and shapes.',
      draw: (p) => convScene(null, 16, 1, seg(p, 0.1, 0.35)),
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// Helpers for the later videos
// ---------------------------------------------------------------------------------------------

/** Rough rendered width of a bold label (Segoe UI bold and Consolas both run about 0.55 em a character). */
const textW = (s: string, size: number) => [...s].length * size * 0.55;

/** A word chip centred on (cx, cy), sized to its label unless `w` is given. */
function chipAt(cx: number, cy: number, label: string, o: { w?: number; h?: number; size?: number; fill?: string; stroke?: string; color?: string; mono?: boolean } = {}) {
  const size = o.size ?? 32;
  const w = o.w ?? textW(label, size) + 40;
  const h = o.h ?? 60;
  return (
    rect(cx - w / 2, cy - h / 2, w, h, o.fill ?? C.surface, 14, `stroke="${o.stroke ?? C.line}" stroke-width="3"`) +
    text(cx, cy + size * 0.35, label, { size, anchor: 'middle', fill: o.color ?? C.ink, mono: o.mono, weight: 700 })
  );
}

/** An arrow along a polyline, drawn to `t` of its length; the head appears on the last leg. */
function pathArrow(pts: [number, number][], color: string, t = 1, width = 5) {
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
function curveOn(pl: Plot, f: (x: number) => number, a: number, b: number, t = 1, color: string = C.teal, width = 6, extra = '') {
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
const rand = (i: number) => {
  const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** A row of cells shaded by value (−1 pale, +1 full colour) on white tiles. */
function cellRow(x: number, y: number, vals: number[], cw: number, ch: number, color: string, appear = 1) {
  return vals
    .map((v, i) => {
      const a = seg(appear, (i / vals.length) * 0.6, (i / vals.length) * 0.6 + 0.4);
      const op = (0.08 + 0.92 * clamp((v + 1) / 2)).toFixed(2);
      return group(rect(x + i * cw, y, cw - 4, ch, C.surface, 5) + rect(x + i * cw, y, cw - 4, ch, color, 5, `opacity="${op}"`), a);
    })
    .join('');
}

// ---------------------------------------------------------------------------------------------
// 8. Overfitting, in two curves
// ---------------------------------------------------------------------------------------------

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

const overfitting: Video = {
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

// ---------------------------------------------------------------------------------------------
// 9. Why deep networks need shortcuts
// ---------------------------------------------------------------------------------------------

const STACK = { x: 160, w: 240, top: 310, pitch: 56, h: 42, barX: 440, barMax: 340 };
const stackY = (i: number) => STACK.top + i * STACK.pitch;

/** Eight layers, output on top, with the gradient's size at each layer as a bar; optional shortcuts. */
function deepStack(o: { bars: number[]; pBars: number; skips?: number; note?: string; noteColor?: string; pNote?: number; noteAt?: [number, number] }) {
  let out =
    text(STACK.x + STACK.w / 2, 292, 'output', { size: 24, fill: C.ink3, anchor: 'middle' }) +
    text(STACK.x + STACK.w / 2, 786, 'input', { size: 24, fill: C.ink3, anchor: 'middle' }) +
    text(STACK.barX, 292, 'gradient, on the way back', { size: 24, fill: C.ink3 });
  for (let i = 0; i < 8; i++) {
    const y = stackY(i);
    out += rect(STACK.x, y, STACK.w, STACK.h, C.surface, 10, `stroke="${C.line}" stroke-width="3"`);
    out += text(STACK.x + STACK.w / 2, y + 29, `layer ${8 - i}`, { size: 24, anchor: 'middle', fill: C.ink2, weight: 600 });
    const g = easeOut(seg(o.pBars, i * 0.1, i * 0.1 + 0.25));
    if (g > 0) out += rect(STACK.barX, y + 6, Math.max(8, STACK.barMax * o.bars[i]! * g), 30, C.teal, 8);
  }
  out += group(arrow(420, stackY(0) + 4, 420, stackY(7) + STACK.h, C.ink3, easeOut(seg(o.pBars, 0, 0.9)), 3), seg(o.pBars, 0, 0.05));
  if (o.skips) {
    for (let b = 0; b < 4; b++) {
      const y1 = stackY(2 * b + 1) + STACK.h + 4;
      const y0 = stackY(2 * b) - 4;
      out += group(`<path d="M${STACK.x} ${y1} C ${STACK.x - 64} ${y1}, ${STACK.x - 64} ${y0}, ${STACK.x} ${y0}" fill="none" stroke="${C.gold}" stroke-width="5" stroke-linecap="round"/>`, seg(o.skips, b * 0.2, b * 0.2 + 0.3));
    }
  }
  if (o.note) out += group(text(o.noteAt![0], o.noteAt![1], o.note, { size: 26, weight: 700, fill: o.noteColor ?? C.ink2 }), o.pNote ?? 1);
  return out;
}

/** A residual block, bottom to top: x, two layers (F), the sum, the output; the shortcut on the right. */
function resBlock(o: { build: number; skip: number; out: number; zero?: number }) {
  const cx = 330;
  const z = o.zero ?? 0;
  const dim = 1 - 0.65 * z;
  const b = (i: number) => easeOut(seg(o.build, i * 0.22, i * 0.22 + 0.3));
  let out = '';
  out += group(box(cx, 760, 100, 60, 'x', { size: 32 }), b(0));
  out += group(
    rect(cx - 140, 498, 280, 194, C.tealWash, 18) + box(cx, 650, 240, 60, 'layer', { size: 28, mono: false }) + box(cx, 540, 240, 60, 'layer', { size: 28, mono: false }) + arrow(cx, 730, cx, 683, C.teal, b(1), 4) + arrow(cx, 620, cx, 573, C.teal, b(1), 4),
    b(1) * dim,
  );
  // The F(x) label fades out before "F(x) = 0" fades in, so the two never overlap.
  out += group(arrow(cx, 510, cx, 455, C.teal, b(2), 4), b(2) * dim);
  out += group(text(cx - 18, 492, 'F(x)', { size: 28, mono: true, weight: 700, fill: C.teal, anchor: 'end' }), b(2) * (1 - seg(z, 0, 0.4)));
  out += group(text(cx - 18, 492, 'F(x) = 0', { size: 28, mono: true, weight: 700, fill: C.teal, anchor: 'end' }), seg(z, 0.6, 1));
  out += group(circle(cx, 420, 32, C.surface, `stroke="${C.teal}" stroke-width="4"`) + text(cx, 433, '+', { size: 40, weight: 700, anchor: 'middle', fill: C.ink }), b(2));
  out += group(arrow(cx, 388, cx, 354, C.teal, 1, 4), b(3));
  out += pathArrow(
    [
      [cx + 50, 760],
      [620, 760],
      [620, 420],
      [cx + 34, 420],
    ],
    C.gold,
    easeInOut(o.skip),
    5,
  );
  out += group(text(644, 584, 'shortcut', { size: 26, weight: 700, fill: C.goldText }) + text(644, 622, 'carries x', { size: 26, fill: C.goldText, weight: 600 }), seg(o.skip, 0.7, 1));
  const label = z > 0.5 ? 'x' : 'F(x) + x';
  const swap = z > 0 ? Math.abs(z - 0.5) * 2 : 1;
  out += group(box(cx, 320, 260, 64, label, { size: 30, stroke: z > 0.5 ? C.gold : C.line, color: z > 0.5 ? C.goldText : C.ink }), o.out * swap);
  return out;
}

const RES_PLAIN = [1, 0.6, 0.36, 0.22, 0.13, 0.078, 0.047, 0.028];
const RES_SKIP = [1, 0.96, 0.93, 0.9, 0.88, 0.86, 0.84, 0.82];

const residual: Video = {
  slug: 'why-deep-networks-need-shortcuts',
  title: 'Why deep networks need shortcuts',
  area: 'Deep learning',
  topic: 'Residual connections',
  body: "Why very deep networks stop learning, and how one shortcut, adding a block's input back to its output, lets gradients reach layers more than a hundred deep.",
  poster: [1, 1],
  scenes: [
    {
      caption: 'In a very deep network, the gradient passes back through every layer and often shrinks at each one. The first layers barely learn.',
      draw: (p) => deepStack({ bars: RES_PLAIN, pBars: seg(p, 0.1, 0.8), note: 'almost nothing left', noteColor: C.red, pNote: seg(p, 0.8, 0.92), noteAt: [STACK.barX + 30, stackY(7) + 30] }),
    },
    {
      caption: 'A residual block adds a shortcut: the input x skips past the layers and is added back on. The output is F(x) + x.',
      say: 'A residual block adds a shortcut. The input x skips past the layers, and is added back on. The output is F of x, plus x.',
      draw: (p) => resBlock({ build: seg(p, 0, 0.45), skip: seg(p, 0.45, 0.8), out: seg(p, 0.8, 0.92) }),
    },
    {
      caption: 'If a block has nothing useful to add, its layers can push F(x) to zero, and x passes straight through. That is easy to learn.',
      say: 'If a block has nothing useful to add, its layers can push F of x to zero, and x passes straight through. That is easy to learn.',
      draw: (p) => resBlock({ build: 1, skip: 1, out: 1, zero: easeInOut(seg(p, 0.2, 0.7)) }),
    },
    {
      caption: 'On the way back, the gradient takes the shortcuts too. The + x path passes it on unchanged, so even the first layers learn.',
      say: 'On the way back, the gradient takes the shortcuts too. The plus x path passes it on unchanged, so even the first layers learn.',
      draw: (p) => deepStack({ bars: RES_SKIP, pBars: seg(p, 0.3, 0.9), skips: seg(p, 0, 0.35), note: 'first layers still learn', noteColor: C.teal, pNote: seg(p, 0.85, 0.95), noteAt: [STACK.barX, 786] }),
    },
    {
      caption: 'That is how networks with more than a hundred layers train well. ResNet-152, from 2015, has 152 layers built from these blocks.',
      say: 'That is how networks with more than a hundred layers train well. ResNet 152, from 2015, has 152 layers, built from these blocks.',
      draw: (p) => {
        const base = 760;
        const pitch = 3;
        const towers: [string, string, number, number, number][] = [
          ['VGG-19, 2014', '19 layers', 19, 120, 0],
          ['ResNet-152, 2015', '152 layers', 152, 400, 0.15],
        ];
        let out = '';
        for (const [name, count, n, x, start] of towers) {
          // Each tower grows from the base; a hairline every 3 layers marks ResNet's blocks.
          const h = n * pitch * easeOut(seg(p, start, start + 0.5));
          out += rect(x, base - h, 160, h, C.teal, 4);
          if (n === 152) for (let j = 1; j <= 50; j++) if ((1 + 3 * j) * pitch <= h) out += rect(x, base - (1 + 3 * j) * pitch - 1, 160, 2, C.page);
          out += group(text(x + 80, base - n * pitch - 16, count, { size: 30, weight: 700, anchor: 'middle' }), seg(p, start + 0.4, start + 0.55));
          out += group(text(x + 80, 800, name, { size: 26, weight: 600, anchor: 'middle', fill: C.ink2 }), seg(p, start, start + 0.15));
        }
        // ResNet-152: a stem layer, 50 three-layer blocks with a shortcut around each, and the classifier.
        let arcs = '';
        for (let j = 0; j < 50; j++) {
          const y1 = base - (1 + 3 * j) * pitch;
          const y0 = base - (4 + 3 * j) * pitch;
          arcs += `M562 ${y1} Q 590 ${(y0 + y1) / 2}, 562 ${y0} `;
        }
        out += group(`<path d="${arcs}" fill="none" stroke="${C.gold}" stroke-width="3"/>`, seg(p, 0.7, 0.85));
        out += group(text(596, 520, 'a shortcut', { size: 26, weight: 700, fill: C.goldText }) + text(596, 556, 'every 3 layers', { size: 26, weight: 700, fill: C.goldText }), seg(p, 0.78, 0.9));
        return out;
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 10. Positional encoding: where is each word?
// ---------------------------------------------------------------------------------------------

/**
 * Sinusoidal position vectors as in the original transformer, shrunk to 8 dimensions with base 16
 * (the paper uses 10000) so the waves show over positions 0–7. Dimension pairs share a frequency:
 * 1, 1/2, 1/4, 1/8.
 */
const pe = (pos: number, i: number) => {
  const w = 2 ** -Math.floor(i / 2);
  return i % 2 === 0 ? Math.sin(pos * w) : Math.cos(pos * w);
};
const peRow = (pos: number, d = 8) => Array.from({ length: d }, (_, i) => pe(pos, i));
const SENT_A = ['dog', 'bites', 'man'];
const SENT_B = ['man', 'bites', 'dog'];
const SLOTS = [250, 432, 614];
const embVal = (word: string, j: number) => 2 * rand([...word].reduce((s, ch) => s + ch.charCodeAt(0), 0) * 7 + j) - 1;

const positional: Video = {
  slug: 'positional-encoding-where-is-each-word',
  title: 'Positional encoding: where is each word?',
  area: 'Transformers',
  topic: 'Positional encoding',
  body: "Attention can't see word order on its own. The original transformer fixed this by adding sine and cosine patterns to each word, giving every position its own signature.",
  poster: [3, 1],
  scenes: [
    {
      caption: 'Attention on its own ignores word order. To it, “dog bites man” and “man bites dog” are the same three words.',
      say: 'Attention on its own ignores word order. To it, dog bites man, and man bites dog, are the same three words.',
      draw: (p) => {
        // Each sentence, then what attention sees: the same unordered bag of words.
        const bag: [string, number, number][] = [
          ['man', 594, -26],
          ['bites', 708, -26],
          ['dog', 650, 26],
        ];
        let out = text(L.x0, 296, 'sentence', { size: 24, fill: C.ink3 }) + group(text(650, 296, 'what attention sees', { size: 24, fill: C.ink3, anchor: 'middle' }), seg(p, 0.3, 0.4));
        ([
          [SENT_A, 376],
          [SENT_B, 556],
        ] as const).forEach(([words, y], r) => {
          words.forEach((w, i) => (out += group(chipAt(119 + i * 120, y, w, { w: 110, h: 60, size: 30 }), seg(p, r * 0.12 + i * 0.04, r * 0.12 + i * 0.04 + 0.1))));
          const a = seg(p, 0.35 + r * 0.2, 0.5 + r * 0.2);
          out += group(arrow(430, y, 490, y, C.ink3, easeOut(a), 4), a);
          out += group(
            rect(510, y - 62, 280, 124, C.surface, 18, `stroke="${C.line}" stroke-width="3" stroke-dasharray="10 8"`) + bag.map(([b, x, dy]) => chipAt(x, y + dy, b, { w: 96, h: 44, size: 24 })).join(''),
            seg(p, 0.42 + r * 0.2, 0.55 + r * 0.2),
          );
        });
        out += group(text(650, 482, '=', { size: 48, anchor: 'middle', fill: C.red, weight: 700 }) + text(432, 700, 'word order is lost', { size: 30, anchor: 'middle', fill: C.red, weight: 700 }), seg(p, 0.8, 0.92));
        return out;
      },
    },
    {
      caption: "The fix: before attention, each word's embedding gets a position vector added to it. Every position has its own vector.",
      draw: (p) => {
        const cw = 26;
        const heads: [string, number][] = [
          ['word', 117],
          ['embedding', 186 + 3 * cw],
          ['position', 378 + 3 * cw],
          ['sum', 574 + 3 * cw],
        ];
        let out = heads.map(([h, x], i) => group(text(x, 318, h, { size: 24, fill: i === 2 ? C.goldText : C.ink3, anchor: 'middle', weight: i === 2 ? 700 : 400 }), i === 2 ? seg(p, 0.3, 0.4) : i === 3 ? seg(p, 0.65, 0.75) : seg(p, 0, 0.1))).join('');
        SENT_A.forEach((w, r) => {
          const y = 400 + r * 132;
          const emb = Array.from({ length: 6 }, (_, j) => embVal(w, j));
          const pos = peRow(r, 6);
          const sum = emb.map((v, j) => (v + pos[j]!) / 2);
          const a = seg(p, r * 0.08, r * 0.08 + 0.15);
          out += group(chipAt(117, y, w, { w: 106, h: 56, size: 30 }) + cellRow(186, y - 20, emb, cw, 40, C.teal), a);
          const pa = seg(p, 0.32 + r * 0.1, 0.45 + r * 0.1);
          out += group(text(360, y + 12, '+', { size: 36, anchor: 'middle', fill: C.ink2, weight: 700 }) + cellRow(378, y - 20, pos, cw, 40, C.gold) + text(378 + 3 * cw, y + 52, `pos ${r}`, { size: 24, mono: true, anchor: 'middle', fill: C.goldText, weight: 700 }), pa);
          const sa = seg(p, 0.68 + r * 0.07, 0.8 + r * 0.07);
          out += group(text(554, y + 12, '=', { size: 36, anchor: 'middle', fill: C.ink2, weight: 700 }) + cellRow(574, y - 20, sum, cw, 40, C.teal), sa);
        });
        return out;
      },
    },
    {
      caption: 'These position vectors are built from sine and cosine waves, from fast to slow. Reading each wave at a position gives one number.',
      draw: (p) => {
        const WX = (pos: number) => 212 + pos * 80;
        const waves: [string, string, number][] = [
          ['sin', 'fast', 0],
          ['cos', 'fast', 1],
          ['sin', 'slow', 4],
          ['cos', 'slow', 5],
        ];
        let out = '';
        waves.forEach(([fn, speed, dim], r) => {
          const top = 296 + r * 110;
          const cy = top + 48;
          const a = seg(p, r * 0.1, r * 0.1 + 0.3);
          const pts: string[] = [];
          for (let k = 0; k <= 200 * easeOut(a); k++) {
            const pos = -0.4 + (7.65 * k) / 200;
            pts.push(`${WX(pos).toFixed(1)},${(cy - 34 * pe(pos, dim)).toFixed(1)}`);
          }
          out += rect(176, top, 620, 96, C.surface, 14);
          out += text(64, cy - 2, fn, { size: 28, mono: true, weight: 700 }) + text(64, cy + 28, speed, { size: 24, fill: C.ink3 });
          if (pts.length > 1) out += `<polyline points="${pts.join(' ')}" fill="none" stroke="${C.teal2}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
          for (let pos = 0; pos < 8; pos++) out += group(circle(WX(pos), cy - 34 * pe(pos, dim), 9, C.teal), seg(p, 0.4 + r * 0.05 + pos * 0.015, 0.45 + r * 0.05 + pos * 0.015));
        });
        out += text(64, 760, 'position', { size: 24, fill: C.ink3 });
        for (let pos = 0; pos < 8; pos++) out += text(WX(pos), 760, String(pos), { size: 24, mono: true, anchor: 'middle', fill: C.ink3 });
        const hl = seg(p, 0.7, 0.8);
        out += group(rect(WX(3) - 24, 288, 48, 442, 'none', 12, `stroke="${C.gold}" stroke-width="4"`), hl);
        const v = [0, 1, 4, 5].map((d) => fmt(pe(3, d))).join(', ');
        out += group(text(432, 812, `position 3 → ${v}`, { size: 26, mono: true, anchor: 'middle', fill: C.goldText, weight: 700 }), seg(p, 0.78, 0.9));
        return out;
      },
    },
    {
      caption: 'So every position gets its own pattern. In this grid, each row is a position and each column a dimension. No two rows match.',
      draw: (p) => {
        const HX = 262;
        const HY = 346;
        const CW = 58;
        const CH = 52;
        let out = rect(HX - 12, HY - 12, 8 * CW + 20, 8 * CH + 20, C.surface, 16);
        out += text(HX - 22, 284, 'position ↓', { size: 24, fill: C.ink3, anchor: 'end' }) + text(HX + 4 * CW, 284, 'dimension →', { size: 24, fill: C.ink3, anchor: 'middle' });
        for (let c = 0; c < 8; c++) out += text(HX + c * CW + CW / 2 - 2, HY - 22, String(c), { size: 24, mono: true, anchor: 'middle', fill: C.ink3 });
        for (let r = 0; r < 8; r++) {
          out += text(HX - 22, HY + r * CH + 34, String(r), { size: 24, mono: true, anchor: 'end', fill: C.ink2, weight: 700 });
          const a = seg(p, r * 0.06, r * 0.06 + 0.2);
          peRow(r).forEach((v, c) => {
            out += group(rect(HX + c * CW, HY + r * CH, CW - 4, CH - 4, C.teal, 6, `opacity="${(0.08 + 0.92 * (v + 1) / 2).toFixed(2)}"`), a);
          });
        }
        out += group(rect(HX - 6, HY + 3 * CH - 6, 8 * CW + 8, CH + 8, 'none', 10, `stroke="${C.gold}" stroke-width="5"`), seg(p, 0.65, 0.78));
        return out;
      },
    },
    {
      caption: 'Now the two sentences differ: “dog” at the start and “dog” at the end get different vectors. And nearby positions look alike.',
      say: 'Now the two sentences differ. Dog at the start, and dog at the end, get different vectors. And nearby positions look alike.',
      draw: (p) => {
        let out = '';
        SLOTS.forEach((x, i) => (out += text(x, 288, `pos ${i}`, { size: 24, mono: true, anchor: 'middle', fill: C.ink3 })));
        ([
          [SENT_A, 336],
          [SENT_B, 466],
        ] as const).forEach(([words, y], r) => {
          words.forEach((w, i) => {
            const hot = w === 'dog' && seg(p, 0.2, 0.3) > 0;
            const a = seg(p, r * 0.08, r * 0.08 + 0.15);
            out += group(chipAt(SLOTS[i]!, y, w, { w: 150, h: 56, stroke: hot ? C.gold : C.line }) + cellRow(SLOTS[i]! - 70, y + 38, peRow(i), 18, 22, w === 'dog' ? C.gold : C.teal), a);
          });
        });
        const sims = Array.from({ length: 8 }, (_, q) => peRow(3).reduce((s, v, i) => s + v * pe(q, i), 0) / 4);
        const ca = seg(p, 0.5, 0.62);
        out += group(text(64, 600, 'similarity to position 3', { size: 26, weight: 700, fill: C.ink2 }), ca);
        out += group(text(64, 800, 'position', { size: 24, fill: C.ink3 }), ca);
        sims.forEach((s, q) => {
          const x = 250 + q * 66;
          const h = 140 * Math.max(0, s) * easeOut(seg(p, 0.55 + q * 0.03, 0.7 + q * 0.03));
          out += rect(x - 22, 770 - h, 44, h, q === 3 ? C.teal : C.teal2, 6);
          out += group(text(x, 800, String(q), { size: 24, mono: true, anchor: 'middle', fill: C.ink3 }), ca);
        });
        return out;
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 11. How text becomes tokens
// ---------------------------------------------------------------------------------------------

const SENTENCE = 'Tokenisation turns text into numbers';
/** One illustrative split; real tokenisers differ in the details. */
const PIECES = ['Token', 'isation', 'turns', 'text', 'into', 'numbers'];
/** Made-up IDs, for illustration. */
const PIECE_IDS = [4421, 17531, 10685, 1495, 1139, 5219];
const chipW = (s: string, size = 32) => textW(s, size) + 36;

/** Chips laid out left to right from x0, `gap` apart (or `tight` for the pieces of one word). */
function chipRow(words: string[], x0: number, cy: number, o: { gaps?: number[]; fill?: (i: number) => string; stroke?: (i: number) => string; appear?: number; size?: number } = {}) {
  let x = x0;
  const centres: number[] = [];
  let out = '';
  words.forEach((w, i) => {
    const cw = chipW(w, o.size);
    centres.push(x + cw / 2);
    out += group(chipAt(x + cw / 2, cy, w, { w: cw, size: o.size ?? 32, fill: o.fill?.(i), stroke: o.stroke?.(i) }), seg(o.appear ?? 1, (i / words.length) * 0.6, (i / words.length) * 0.6 + 0.4));
    x += cw + (o.gaps?.[i] ?? 20);
  });
  return { svg: out, centres };
}

const bangla = (x: number, y: number, s: string, size = 36) => `<text x="${x}" y="${y}" font-family="Nirmala UI" font-size="${size}" fill="${C.ink}">${s}</text>`;

const tokens: Video = {
  slug: 'how-text-becomes-tokens',
  title: 'How text becomes tokens',
  area: 'LLMs',
  topic: 'Tokenisation',
  body: 'How a tokeniser chops text into pieces and IDs, why some languages, Bangla among them, often need more tokens for the same sentence, and what that costs.',
  poster: [3, 1],
  scenes: [
    {
      caption: "A language model can't read letters. It works only with numbers, so text has to be turned into numbers first.",
      draw: (p) => {
        const a = easeOut(seg(p, 0, 0.3));
        let out = group(rect(L.x0, 300, 736, 100, C.surface, 18) + text(432, 362, SENTENCE, { size: 36, anchor: 'middle', weight: 600 }), a);
        out += group(arrow(432, 420, 432, 520, C.teal, easeOut(seg(p, 0.35, 0.55)), 5), seg(p, 0.35, 0.4));
        for (let i = 0; i < 6; i++) {
          const x = 104 + i * 112;
          out += group(rect(x, 548, 96, 72, C.cream, 12) + text(x + 48, 596, '?', { size: 36, mono: true, anchor: 'middle', fill: C.ink3, weight: 700 }), seg(p, 0.5 + i * 0.05, 0.6 + i * 0.05));
        }
        out += group(text(432, 690, 'the model needs numbers', { size: 28, anchor: 'middle', fill: C.ink2, weight: 600 }), seg(p, 0.8, 0.92));
        return out;
      },
    },
    {
      caption: 'A tokeniser splits text into pieces it has seen often, called tokens. Common words stay whole, and a rarer word breaks into parts.',
      draw: (p) => {
        const rare = (i: number) => (i < 2 ? C.gold : C.surface);
        const row1 = chipRow(PIECES.slice(0, 2), L.x0, 500, { gaps: [4], fill: rare, stroke: rare, appear: seg(p, 0.2, 0.45) });
        const row2 = chipRow(PIECES.slice(2), L.x0, 630, { appear: seg(p, 0.35, 0.6) });
        return (
          rect(L.x0, 300, 736, 100, C.surface, 18) +
          text(432, 362, SENTENCE, { size: 36, anchor: 'middle', weight: 600 }) +
          group(arrow(206, 412, 206, 456, C.teal, 1, 5), seg(p, 0.1, 0.2)) +
          row1.svg +
          row2.svg +
          group(text(400, 498, '← a rarer word, in two pieces', { size: 28, weight: 700, fill: C.goldText }) + text(400, 532, 'an example split', { size: 24, fill: C.ink3 }), seg(p, 0.65, 0.8))
        );
      },
    },
    {
      caption: 'Each token has an ID in a vocabulary that often holds tens of thousands of pieces. The model reads only the IDs.',
      say: 'Each token has an ID in a vocabulary that often holds tens of thousands of pieces. The model reads only the ID numbers.',
      draw: (p) => {
        let out = '';
        const rows = [PIECES.slice(0, 3), PIECES.slice(3)];
        rows.forEach((words, r) => {
          const cy = 330 + r * 150;
          const row = chipRow(words, L.x0, cy, { gaps: [28, 28] });
          out += row.svg;
          row.centres.forEach((x, i) => {
            const k = r * 3 + i;
            out += group(text(x, cy + 66, String(PIECE_IDS[k]), { size: 28, mono: true, anchor: 'middle', fill: C.teal, weight: 700 }), seg(p, 0.1 + k * 0.07, 0.2 + k * 0.07));
          });
        });
        out += group(arrow(432, 572, 432, 622, C.teal, easeOut(seg(p, 0.55, 0.65)), 5), seg(p, 0.55, 0.6));
        out += group(
          rect(L.x0, 640, 736, 80, C.surface, 16, `stroke="${C.gold}" stroke-width="4"`) + text(432, 692, PIECE_IDS.join('  '), { size: 34, mono: true, anchor: 'middle', fill: C.goldText, weight: 700 }),
          seg(p, 0.62, 0.75),
        );
        out += group(text(432, 766, 'what the model reads (example IDs)', { size: 26, anchor: 'middle', fill: C.ink2, weight: 600 }), seg(p, 0.72, 0.85));
        return out;
      },
    },
    {
      caption: 'Languages the tokeniser saw less of, Bangla among them, often need more tokens for the same sentence. Here is an example.',
      draw: (p) => {
        const block = (x: number, y: number, color: string, a: number) => group(rect(x, y, 40, 34, color, 7), a);
        let out = text(L.x1, 300, 'illustrative example', { size: 24, fill: C.ink3, anchor: 'end' });
        out += group(text(L.x0, 300, 'English', { size: 26, weight: 700, fill: C.ink2 }) + text(L.x0, 356, 'Good morning. How are you?', { size: 36, weight: 600 }), seg(p, 0, 0.12));
        for (let i = 0; i < 7; i++) out += block(L.x0 + i * 48, 382, C.teal2, seg(p, 0.12 + i * 0.02, 0.16 + i * 0.02));
        out += group(text(L.x0, 490, 'Bangla', { size: 26, weight: 700, fill: C.ink2 }) + bangla(L.x0, 548, 'সুপ্রভাত। আপনি কেমন আছেন?'), seg(p, 0.35, 0.47));
        for (let i = 0; i < 21; i++) out += block(L.x0 + (i % 14) * 48, 578 + Math.floor(i / 14) * 44, C.gold, seg(p, 0.47 + i * 0.015, 0.51 + i * 0.015));
        out += group(text(432, 726, 'same meaning, many more tokens', { size: 28, anchor: 'middle', fill: C.goldText, weight: 700 }), seg(p, 0.85, 0.95));
        return out;
      },
    },
    {
      caption: 'More tokens means more cost, because models charge and compute per token. It also leaves less room in the context window.',
      draw: (p) => {
        const slots = 40;
        const sw = (736 - 16) / slots;
        const win = (y: number, label: string, n: number, color: string, a: number, f: number) =>
          group(
            text(L.x0, y - 16, label, { size: 26, weight: 700, fill: C.ink2 }) +
              rect(L.x0, y, 736, 60, C.surface, 12, `stroke="${C.line}" stroke-width="3"`) +
              Array.from({ length: Math.round(n * f) }, (_, i) => rect(L.x0 + 8 + i * sw, y + 10, sw - 3, 40, color, 4)).join('') +
              group(text(L.x1 - 16, y + 40, 'room left', { size: 24, fill: C.ink3, anchor: 'end' }), seg(f, 0.95, 1)),
            a,
          );
        const cost = (y: number, label: string, n: number, color: string, a: number, f: number) =>
          group(text(L.x0, y, label, { size: 26, weight: 600, fill: C.ink2 }) + rect(210, y - 24, 24 * n * f, 30, color, 6), a);
        // Cost first, then the context window, in the order the caption gives them.
        return (
          text(L.x0, 296, 'cost', { size: 24, fill: C.ink3 }) +
          cost(352, 'English', 7, C.teal2, seg(p, 0, 0.08), easeOut(seg(p, 0.03, 0.18))) +
          cost(412, 'Bangla', 21, C.gold, seg(p, 0.08, 0.16), easeOut(seg(p, 0.12, 0.35))) +
          group(text(L.x0, 488, 'context window (not to scale)', { size: 24, fill: C.ink3 }), seg(p, 0.45, 0.55)) +
          win(544, 'English', 7, C.teal2, seg(p, 0.45, 0.55), easeOut(seg(p, 0.5, 0.65))) +
          win(674, 'Bangla', 21, C.gold, seg(p, 0.6, 0.7), easeOut(seg(p, 0.65, 0.9)))
        );
      },
    },
  ],
};

// ---------------------------------------------------------------------------------------------
// 12. Words as points in space
// ---------------------------------------------------------------------------------------------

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

const embeddings: Video = {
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

export const VIDEOS: Video[] = [neuron, activations, gradientDescent, backprop, softmaxVideo, attention, convolution, overfitting, residual, positional, tokens, embeddings];

