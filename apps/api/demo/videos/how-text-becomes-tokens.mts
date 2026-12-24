import { arrow, C, easeOut, group, L, rect, seg, text } from '../draw.mts';
import { textW, chipAt, type Video } from './kit.mts';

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

export const tokens: Video = {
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
