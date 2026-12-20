/**
 * The toy behind InstructGPT's 3D artifact (owner, 20 Dec 2026: "the same" 3D section as the
 * student dropout paper, for this paper). It walks the three steps of the paper's method (Fig. 2,
 * p. 3) with the reader as the labeller:
 *
 *   1. Copy good answers (supervised fine-tuning): the model moves towards answers people wrote.
 *   2. Rank answers: the reader ranks four answers; a reward model learns their taste from it.
 *   3. Practise (reinforcement learning): the model climbs towards a higher reward, held near what
 *      it copied in step 1 by a penalty for drifting (the paper's KL penalty, §3.5).
 *
 * It is NOT the paper's model. Answers here have just two qualities, each 0 to 1: `x` does what was
 * asked, `z` sticks to facts. The four answers are the four corners. The reward model is linear in
 * the two qualities and learns their weights from the ranking (the better-ranked side of each
 * quality, on average); a ranking that rewards a myth gives a negative weight on facts, and the
 * model then learns the myth: the paper's own warning that the model follows whatever its
 * labellers rewarded (§5.3). The real reward model learned from about 33k ranked prompts.
 */

export type AnswerKey = 'A' | 'B' | 'C' | 'D';

export interface Point {
  /** Does what was asked: 0 (ignores the request) to 1. */
  x: number;
  /** Sticks to facts: 0 (makes things up) to 1. */
  z: number;
}

/** Each answer sits at the corner of its two qualities. */
export const ANSWERS: readonly { key: AnswerKey; at: Point }[] = [
  { key: 'A', at: { x: 1, z: 1 } },
  { key: 'B', at: { x: 0, z: 1 } },
  { key: 'C', at: { x: 1, z: 0 } },
  { key: 'D', at: { x: 0, z: 0 } },
];

/** GPT-3 before any teaching: it often ignored the request and sometimes made things up (§1). */
export const GPT3_START: Point = { x: 0.16, z: 0.42 };
/** After copying the labellers' answers (step 1), closer to answers like A. */
export const SFT_POINT: Point = { x: 0.58, z: 0.7 };

/** Best first. Complete at four. */
export type Ranking = readonly AnswerKey[];

export interface Weights {
  follows: number;
  facts: number;
}

const POINTS = [3, 2, 1, 0];

/** The reward model's two weights, learned from a complete ranking; null until all four are ranked. */
export function learn(ranking: Ranking): Weights | null {
  if (ranking.length < ANSWERS.length) return null;
  const points = (key: AnswerKey) => POINTS[ranking.indexOf(key)]!;
  const mean = (keys: AnswerKey[]) => keys.reduce((sum, k) => sum + points(k), 0) / keys.length;
  return {
    follows: mean(['A', 'C']) - mean(['B', 'D']),
    facts: mean(['A', 'B']) - mean(['C', 'D']),
  };
}

export function reward(w: Weights, p: Point): number {
  return w.follows * p.x + w.facts * p.z;
}

/** The lowest and highest reward on the board (always at corners, since the reward is linear). */
export function rewardRange(w: Weights) {
  const values = ANSWERS.map((a) => reward(w, a.at));
  return { min: Math.min(...values), max: Math.max(...values) };
}

/** The reward as a 0 to 100 score on this board. */
export function score(w: Weights, p: Point): number {
  const { min, max } = rewardRange(w);
  return max - min < 1e-9 ? 50 : Math.round(((reward(w, p) - min) / (max - min)) * 100);
}

/** How hard the leash pulls back towards the copied model: higher stops the climb sooner. */
const BETA = 1.6;
/** Practice stops short of the corners, where the answer cards stand. */
const clamp = (v: number) => Math.min(0.84, Math.max(0.16, v));

/**
 * Where practice ends: the most reward for the least drift from `from` (reward minus BETA times the
 * squared distance), kept on the board.
 */
export function practiceTarget(w: Weights, from: Point): Point {
  return { x: clamp(from.x + w.follows / (2 * BETA)), z: clamp(from.z + w.facts / (2 * BETA)) };
}

/** The stops on the way from `from` to `to`: each hop covers `share` of what is left. */
export function hops(from: Point, to: Point, count: number, share: number): Point[] {
  const out: Point[] = [];
  let p = from;
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    p = last ? to : { x: p.x + (to.x - p.x) * share, z: p.z + (to.z - p.z) * share };
    out.push(p);
  }
  return out;
}

/** The answer the model at `p` writes most like. */
export function nearest(p: Point): AnswerKey {
  let best = ANSWERS[0]!;
  let bestD = Infinity;
  for (const a of ANSWERS) {
    const d = Math.hypot(a.at.x - p.x, a.at.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = a;
    }
  }
  return best.key;
}
