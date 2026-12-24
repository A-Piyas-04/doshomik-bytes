import { arrow, C, circle, easeInOut, easeOut, group, rect, seg, text } from '../draw.mts';
import { box, pathArrow, type Video } from './kit.mts';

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

export const residual: Video = {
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
