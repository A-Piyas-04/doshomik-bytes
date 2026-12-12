import { readFileSync } from 'node:fs';
import { isNumeric, isStopword, scriptOf, spellingVariants } from './text';
import { TECHNICAL_WORDS } from './vocabulary';

// Spelling correction for paper search. Two word lists: the collection's own words (titles,
// authors, summaries, in English and Bangla), which always win, and 60,000 common English words
// (data/en-words.txt, most frequent first), so a typo of a word the collection lacks still
// becomes a real word ("shep" → "ship") that meaning search can use.
//
// Candidates come from a bigram index and are scored with an edit distance that charges less for
// the slips people actually make: a vowel for a vowel, a neighbouring key, a doubled or undoubled
// letter, two letters swapped, and the vowel signs and letters Bangla spellers confuse.

// ---------- Edit distance ----------

const LATIN_VOWELS = new Set('aeiouy');

const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const ADJACENT = new Map<string, Set<string>>();
for (let row = 0; row < KEYBOARD_ROWS.length; row++) {
  for (let col = 0; col < KEYBOARD_ROWS[row]!.length; col++) {
    const near = new Set<string>();
    for (const [r, c] of [[row, col - 1], [row, col + 1], [row - 1, col], [row - 1, col + 1], [row + 1, col - 1], [row + 1, col]] as const) {
      const key = KEYBOARD_ROWS[r]?.[c];
      if (key) near.add(key);
    }
    ADJACENT.set(KEYBOARD_ROWS[row]![col]!, near);
  }
}

/** Bangla spellings people mix up: short and long i and u signs and vowels, the n, sh and j letters, khanda ta, anusvara. */
const BANGLA_CONFUSABLE = [['ি', 'ী'], ['ু', 'ূ'], ['ই', 'ঈ'], ['উ', 'ঊ'], ['ন', 'ণ'], ['শ', 'ষ', 'স'], ['জ', 'য'], ['ত', 'ৎ'], ['ং', 'ঙ']];
const CONFUSABLE = new Map<string, Set<string>>();
for (const group of BANGLA_CONFUSABLE) for (const ch of group) CONFUSABLE.set(ch, new Set(group));

const COST = { vowel: 0.6, adjacent: 0.7, bangla: 0.4, doubled: 0.5, swap: 0.7, other: 1 } as const;

function substitution(a: string, b: string): number {
  if (a === b) return 0;
  if (LATIN_VOWELS.has(a) && LATIN_VOWELS.has(b)) return COST.vowel;
  if (ADJACENT.get(a)?.has(b)) return COST.adjacent;
  if (CONFUSABLE.get(a)?.has(b)) return COST.bangla;
  return COST.other;
}

/**
 * Weighted Damerau-Levenshtein (optimal string alignment) from what was typed to a candidate, in
 * code points. Stops early and returns Infinity once the cost must exceed `max`.
 */
export function editCost(typed: string, candidate: string, max = Infinity): number {
  const a = [...typed];
  const b = [...candidate];
  if (Math.abs(a.length - b.length) * COST.doubled > max) return Infinity;
  const cols = b.length + 1;
  let prev2 = new Float64Array(cols);
  let prev = new Float64Array(cols);
  let row = new Float64Array(cols);
  for (let j = 0; j < cols; j++) prev[j] = j === 0 ? 0 : prev[j - 1]! + (j > 1 && b[j - 1] === b[j - 2] ? COST.doubled : COST.other);
  // A swap reaches two rows back, so a path can skip one row: stop only when two rows in a row are over.
  let previousBest = 0;
  for (let i = 1; i <= a.length; i++) {
    const deletion = i > 1 && a[i - 1] === a[i - 2] ? COST.doubled : COST.other;
    row[0] = prev[0]! + deletion;
    let best = row[0]!;
    for (let j = 1; j < cols; j++) {
      const insertion = j > 1 && b[j - 1] === b[j - 2] ? COST.doubled : COST.other;
      let value = Math.min(prev[j]! + deletion, row[j - 1]! + insertion, prev[j - 1]! + substitution(a[i - 1]!, b[j - 1]!));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] && a[i - 1] !== a[i - 2]) {
        value = Math.min(value, prev2[j - 2]! + COST.swap);
      }
      row[j] = value;
      if (value < best) best = value;
    }
    if (best > max && previousBest > max) return Infinity;
    previousBest = best;
    [prev2, prev, row] = [prev, row, prev2];
  }
  const result = prev[b.length]!;
  return result > max ? Infinity : result;
}

/** How far a typo of a word this long may be from its correction. Short words get one slip. */
export function maxCost(length: number): number {
  if (length <= 3) return 0;
  if (length <= 4) return 1;
  if (length <= 7) return 1.6;
  return 2.2;
}

// ---------- Word index ----------

const bigramsOf = (word: string): string[] => {
  const chars = ['^', ...word, '$'];
  const out: string[] = [];
  for (let i = 0; i < chars.length - 1; i++) out.push(chars[i]! + chars[i + 1]!);
  return out;
};

/** Candidates per lookup that get the full edit distance. */
const SHORTLIST = 200;

/** Words with an inverted bigram index, for finding what is spelt nearly like a typo. */
export class WordIndex {
  readonly words: string[];
  private readonly ids = new Map<string, number>();
  private readonly postings = new Map<string, number[]>();
  private readonly counts: Uint8Array;

  constructor(words: Iterable<string>) {
    this.words = [...new Set(words)];
    this.counts = new Uint8Array(this.words.length);
    this.words.forEach((word, id) => {
      this.ids.set(word, id);
      for (const gram of new Set(bigramsOf(word))) {
        let list = this.postings.get(gram);
        if (!list) this.postings.set(gram, (list = []));
        list.push(id);
      }
    });
  }

  has(word: string): boolean {
    return this.ids.has(word);
  }

  idOf(word: string): number | undefined {
    return this.ids.get(word);
  }

  /** Words close enough to `typed`, with their cost. */
  near(typed: string, max: number): { word: string; cost: number }[] {
    if (max <= 0) return [];
    const grams = [...new Set(bigramsOf(typed))];
    // One slip breaks at most 3 bigrams (a swap), so a candidate keeps the rest.
    const slips = Math.ceil(max);
    const needed = Math.max(1, grams.length - 3 * slips);
    const touched: number[] = [];
    for (const gram of grams) {
      for (const id of this.postings.get(gram) ?? []) {
        if (this.counts[id] === 0) touched.push(id);
        if (this.counts[id]! < 255) this.counts[id]!++;
      }
    }
    const length = [...typed].length;
    const shortlist: { id: number; shared: number }[] = [];
    for (const id of touched) {
      const shared = this.counts[id]!;
      this.counts[id] = 0;
      if (shared < needed) continue;
      if (Math.abs([...this.words[id]!].length - length) > slips + 1) continue;
      shortlist.push({ id, shared });
    }
    // A real correction keeps most of the typed bigrams: only the best-sharing words are worth
    // the edit distance (common bigrams such as "^a" would otherwise touch thousands of words).
    shortlist.sort((a, b) => b.shared - a.shared);
    const out: { word: string; cost: number }[] = [];
    for (const { id } of shortlist.slice(0, SHORTLIST)) {
      const word = this.words[id]!;
      const cost = editCost(typed, word, max);
      if (cost <= max && word !== typed) out.push({ word, cost });
    }
    return out;
  }
}

// ---------- The common-English list ----------

let general: { index: WordIndex; rank: Map<string, number>; sorted: string[] } | null = null;

/** Where technical words rank among common words: well known, but never above everyday words. */
const TECHNICAL_RANK = 3000;

/** The 60,000 common English words and the field's technical words, loaded on first use (about 100 ms). */
export function generalWords(): { index: WordIndex; rank: Map<string, number>; sorted: string[] } {
  if (!general) {
    const words = readFileSync(new URL('../data/en-words.txt', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean);
    const rank = new Map(words.map((word, i) => [word, i + 1]));
    for (const word of TECHNICAL_WORDS) if (!rank.has(word)) rank.set(word, TECHNICAL_RANK);
    general = { index: new WordIndex(rank.keys()), rank, sorted: [...rank.keys()].sort() };
  }
  return general;
}

// ---------- Corrector ----------

export interface Correction {
  word: string;
  /** Edit cost from what was typed. */
  cost: number;
  /** Whether the collection uses this word (so the corrected search can match it). */
  inCollection: boolean;
}

/** How much a word's commonness or presence in the collection outweighs a slightly costlier edit. */
const PRIOR_WEIGHT = 0.35;

/**
 * Suggests spellings for words neither list knows. The collection's words carry a strong prior
 * (search can match them); common words a weaker one, scaled by how common they are.
 */
export class SpellChecker {
  private readonly corpus: WordIndex;

  /** `collection`: each word the collection uses, with the number of papers using it. */
  constructor(private readonly collection: Map<string, number>) {
    this.corpus = new WordIndex([...collection.keys()].filter((w) => !isNumeric(w)));
  }

  /** A word that needs no correction: the collection uses it, it is a common English word, or the British or American spelling of one. */
  isKnown(word: string): boolean {
    const known = (w: string) => this.collection.has(w) || generalWords().rank.has(w);
    return isNumeric(word) || known(word) || spellingVariants(word).some(known);
  }

  /** Whether some known word starts with `prefix` (a word still being typed, not a typo). */
  isPrefix(prefix: string): boolean {
    for (const word of this.collection.keys()) if (word.startsWith(prefix)) return true;
    const { sorted } = generalWords();
    let low = 0;
    let high = sorted.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (sorted[mid]! < prefix) low = mid + 1;
      else high = mid;
    }
    return low < sorted.length && sorted[low]!.startsWith(prefix);
  }

  inCollection(word: string): boolean {
    return this.collection.has(word);
  }

  /** The best spellings for `typed`, best first (empty for a known or uncorrectable word). */
  suggest(typed: string, limit = 3): Correction[] {
    if (this.isKnown(typed) || isNumeric(typed)) return [];
    const max = maxCost([...typed].length);
    if (max === 0) return [];
    const scored = new Map<string, Correction & { score: number }>();
    const consider = (word: string, cost: number, prior: number, inCollection: boolean) => {
      if (isStopword(word) || [...word].length < 2) return;
      const score = cost - PRIOR_WEIGHT * prior;
      const existing = scored.get(word);
      if (!existing || score < existing.score) scored.set(word, { word, cost, inCollection, score });
    };
    for (const { word, cost } of this.corpus.near(typed, max)) {
      consider(word, cost, 1.2 + 0.15 * Math.log2(1 + (this.collection.get(word) ?? 0)), true);
    }
    if (scriptOf(typed) === 'latin') {
      const { index, rank } = generalWords();
      const total = Math.log(rank.size + 1);
      for (const { word, cost } of index.near(typed, max)) {
        if (scored.has(word)) continue;
        consider(word, cost, 1 - Math.log(rank.get(word)!) / total, false);
      }
    }
    return [...scored.values()]
      .sort((a, b) => a.score - b.score || a.word.localeCompare(b.word))
      .slice(0, limit)
      .map(({ word, cost, inCollection }) => ({ word, cost, inCollection }));
  }

  /**
   * A run-together pair the collection knows ("neuralnetwork" → "neural network"): the split
   * whose rarer half is most used. Null when no split has both halves in the collection.
   */
  split(typed: string): [string, string] | null {
    const chars = [...typed];
    if (chars.length < 6) return null;
    let best: [string, string] | null = null;
    let bestScore = 0;
    for (let i = 2; i <= chars.length - 2; i++) {
      const left = chars.slice(0, i).join('');
      const right = chars.slice(i).join('');
      const score = Math.min(this.collection.get(left) ?? 0, this.collection.get(right) ?? 0);
      if (score > bestScore && !isStopword(left) && !isStopword(right)) {
        best = [left, right];
        bestScore = score;
      }
    }
    return best;
  }

  /** Collection words starting with `prefix`, most used first. */
  completions(prefix: string, limit: number): string[] {
    const out: { word: string; df: number }[] = [];
    for (const [word, df] of this.collection) if (word.startsWith(prefix) && word !== prefix) out.push({ word, df });
    return out
      .sort((a, b) => b.df - a.df || a.word.length - b.word.length)
      .slice(0, limit)
      .map((x) => x.word);
  }

  /** Collection words whose beginning is one slip from `prefix` ("trnasf" → "transformer"), most used first. */
  fuzzyCompletions(prefix: string, limit: number): string[] {
    const length = [...prefix].length;
    if (length < 3) return [];
    const out: { word: string; df: number; cost: number }[] = [];
    for (const [word, df] of this.collection) {
      const chars = [...word];
      if (chars.length < length) continue;
      // The typed part against the same length of the word, give or take a letter.
      let cost = Infinity;
      for (const take of [length - 1, length, length + 1]) {
        if (take < 2 || take > chars.length) continue;
        cost = Math.min(cost, editCost(prefix, chars.slice(0, take).join(''), 1));
      }
      if (cost <= 1) out.push({ word, df, cost });
    }
    return out
      .sort((a, b) => a.cost - b.cost || b.df - a.df)
      .slice(0, limit)
      .map((x) => x.word);
  }
}
