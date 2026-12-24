import { C, easeOut, group, L, plot, rect, seg, text } from '../draw.mts';
import { sigmoid, relu, type Video } from './kit.mts';

export const activations: Video = {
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
