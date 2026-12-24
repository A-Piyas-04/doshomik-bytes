import { arrow, C, easeOut, group, L, line, rect, seg, text } from '../draw.mts';
import { box, type Video } from './kit.mts';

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

export const backprop: Video = {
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
