/**
 * The toy Random Forest behind the student dropout paper's 3D artifact (owner, 17 Dec 2026: a "3D
 * interactive artifact" section after How It Works, for this paper only, as a trial).
 *
 * It is NOT the paper's model. The paper publishes no trees, so nine small hand-made trees stand in
 * for a forest to show how one works: each tree asks one or two questions about a student and votes,
 * and the majority is the forest's answer. Every tree leans only the way the paper's survival
 * analysis found (§4.3, p. 13): international students at higher risk (HR 2.41), men at slightly
 * higher risk (HR 1.30), and each extra year of age lower (HR 0.95). The trees are balanced so those
 * three keep the paper's order of strength (citizenship > the age range shown > gender); no tree
 * ever votes "drop out" for a student and "stay" for the same student made riskier on one detail.
 * The paper's own forest leaned most on residence and school track, whose direction it does not
 * report, so they are left out rather than guessed. The artifact's footnote says all this in a line.
 */

export type Citizenship = 'domestic' | 'international';
export type Gender = 'woman' | 'man';
export const AGES = [18, 21, 25, 30] as const;
export type Age = (typeof AGES)[number];

export interface Student {
  citizenship: Citizenship;
  gender: Gender;
  age: Age;
}

/** A close call (4 of 9) that a younger age tips over, so the first change shows the vote. */
export const START_STUDENT: Student = { citizenship: 'domestic', gender: 'man', age: 21 };

export type Vote = 'drop' | 'stay';

export type Question = { kind: 'international' } | { kind: 'man' } | { kind: 'under'; age: number };

export type TreeNode = Vote | { ask: Question; yes: TreeNode; no: TreeNode };

const INTL: Question = { kind: 'international' };
const MAN: Question = { kind: 'man' };
const under = (age: number): Question => ({ kind: 'under', age });
const ask = (q: Question, yes: TreeNode, no: TreeNode): TreeNode => ({ ask: q, yes, no });

/**
 * The nine trees, in their order round the ring. Votes for every student (drop-out votes of 9):
 *
 *                     18  21  25  30
 *   domestic woman     3   2   1   0
 *   domestic man       5   4   3   1
 *   international w.   7   7   6   5
 *   international m.   9   9   8   6
 */
export const FOREST: readonly TreeNode[] = [
  ask(INTL, 'drop', ask(under(19), 'drop', 'stay')),
  ask(under(22), 'drop', ask(INTL, 'drop', 'stay')),
  ask(INTL, 'drop', ask(under(26), 'drop', 'stay')),
  ask(INTL, 'drop', ask(MAN, 'drop', 'stay')),
  ask(under(22), ask(INTL, 'drop', 'stay'), 'stay'),
  ask(MAN, ask(INTL, 'drop', 'stay'), 'stay'),
  ask(under(26), ask(INTL, 'drop', 'stay'), 'stay'),
  ask(INTL, 'drop', 'stay'),
  ask(MAN, ask(under(26), 'drop', 'stay'), 'stay'),
];

export const TREE_COUNT = FOREST.length;

function answer(q: Question, s: Student): boolean {
  switch (q.kind) {
    case 'international':
      return s.citizenship === 'international';
    case 'man':
      return s.gender === 'man';
    case 'under':
      return s.age < q.age;
  }
}

export interface TreeWalk {
  /** The questions this tree asked this student, in order, with the answers. */
  steps: { question: Question; answer: boolean }[];
  vote: Vote;
}

/** Follow one tree from its root to a vote for this student. */
export function walk(tree: TreeNode, student: Student): TreeWalk {
  const steps: TreeWalk['steps'] = [];
  let node = tree;
  while (typeof node !== 'string') {
    const yes = answer(node.ask, student);
    steps.push({ question: node.ask, answer: yes });
    node = yes ? node.yes : node.no;
  }
  return { steps, vote: node };
}

export function votes(student: Student): Vote[] {
  return FOREST.map((tree) => walk(tree, student).vote);
}

/** Majority of nine: five or more drop-out votes. */
export function verdict(all: readonly Vote[]): Vote {
  return all.filter((v) => v === 'drop').length * 2 > all.length ? 'drop' : 'stay';
}
