import { C, easeInOut, easeOut, group, L, lerp, rect, seg, text } from '../draw.mts';
import { softmax, type Video } from './kit.mts';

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

export const softmaxVideo: Video = {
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
