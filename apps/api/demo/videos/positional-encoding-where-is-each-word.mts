import { arrow, C, circle, easeOut, fmt, group, L, rect, seg, text } from '../draw.mts';
import { chipAt, rand, cellRow, type Video } from './kit.mts';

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

export const positional: Video = {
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
