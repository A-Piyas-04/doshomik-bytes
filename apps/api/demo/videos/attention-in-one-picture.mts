import { C, easeOut, group, L, rect, seg, text } from '../draw.mts';
import { softmax, type Video } from './kit.mts';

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

export const attention: Video = {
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
