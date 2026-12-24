import { C, group, line, lines, rect, seg, text } from '../draw.mts';
import { type Video } from './kit.mts';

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

export const convolution: Video = {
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
