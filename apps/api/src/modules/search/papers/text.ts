// Text handling shared by paper search, its spelling corrector and the worker's indexer, so the
// app, the index and the corrector all cut words the same way. English and Bangla.

/** Letters, combining marks (Bangla vowel signs, hasanta, nukta) and digits form words. */
const WORD = /[\p{L}\p{M}\p{N}]+/gu;
const BENGALI = /[ঀ-৿]/u;
const LATIN_WORD = /^[\p{Script=Latin}\p{M}\p{N}]+$/u;
const COMBINING = /\p{M}/gu;

export type Script = 'bn' | 'latin';

export const scriptOf = (word: string): Script => (BENGALI.test(word) ? 'bn' : 'latin');
export const isNumeric = (word: string) => /^\p{N}+$/u.test(word);

/**
 * One canonical form for a word or a whole text: compatibility-normalised (NFKC), lower case, and
 * for Latin words without accents ("café" → "cafe"). Bangla keeps its marks: they are letters'
 * vowels, not accents. NFKC leaves য়, ড় and ঢ় decomposed (composition exclusions), so both ways of
 * typing them meet.
 */
export function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase();
}

function foldWord(word: string): string {
  return LATIN_WORD.test(word) ? word.normalize('NFD').replace(COMBINING, '') : word;
}

/** The words of a text, normalised, in order. Hyphens and apostrophes split words. */
export function tokenize(text: string): string[] {
  return (normalize(text).match(WORD) ?? []).map(foldWord);
}

const EN_STOPWORDS = `a about above after again against all am an and any are as at be because been before being below
between both but by can could did do does doing done down during each few for from further had has have having he her
here hers herself him himself his how i if in into is it its itself just me more most my myself no nor not now of off on
once only or other our ours ourselves out over own same she should so some such than that the their theirs them
themselves then there these they this those through to too under until up very was we were what when where which while
who whom why will with would you your yours yourself yourselves also via using use used uses get gets got make makes
made much many may might must shall yet ever every let lets per one ones
paper papers article articles`;

// Common Bangla function words: conjunctions, postpositions, pronouns, question words and the
// commonest auxiliaries. Written in NFKC form below, like every indexed word.
const BN_STOPWORDS = `এবং ও আর বা কিংবা অথবা কিন্তু তবে তাই যদি তাহলে কি কী কে কেন কোন কোনো কিভাবে কীভাবে কেমন কখন কোথায় কত
এর এ এই এটা এটি এগুলো সেই সে সেটা সেটি ওই ওটা যে যা যেটা যিনি যারা তা তার তাদের তারা তিনি আমি আমরা আমার আমাদের তুমি তোমার আপনি আপনার
থেকে জন্য দিয়ে নিয়ে সাথে সঙ্গে মধ্যে ভিতরে উপর ওপর নিচে পরে আগে কাছে দ্বারা হতে চেয়ে মতো মত প্রতি
করে করা করেন করছে করতে করবে হয় হয়ে হয়েছে হচ্ছে হলো হল হবে ছিল ছিলো আছে নেই না নয় যায় যাবে পারে পারেন
একটি একটা এক কিছু সব সকল অনেক খুব আরও আরো শুধু মাত্র ই তো ও তবুও`;

const toSet = (words: string) => new Set(words.split(/\s+/).filter(Boolean).map((w) => normalize(w)));

export const STOPWORDS = new Set([...toSet(EN_STOPWORDS), ...toSet(BN_STOPWORDS)]);

export const isStopword = (word: string) => STOPWORDS.has(word);

/** A word worth matching on: not a stopword, and at least 2 characters. */
export function isContentWord(word: string): boolean {
  return !isStopword(word) && [...word].length >= 2;
}

/** The content words of a query, in order, without repeats. */
export function contentWords(text: string): string[] {
  return [...new Set(tokenize(text).filter(isContentWord))];
}

// ---------- British and American spellings ----------

/** [British ending, American ending]: "recognise" ↔ "recognize", "colour" ↔ "color", "modelling" ↔ "modeling". */
const SPELLINGS: [RegExp, string, RegExp, string][] = [
  [/isation(s?)$/, 'ization$1', /ization(s?)$/, 'isation$1'],
  [/is(e|es|ed|ing|er|ers)$/, 'iz$1', /iz(e|es|ed|ing|er|ers)$/, 'is$1'],
  [/ys(e|es|ed|ing)$/, 'yz$1', /yz(e|es|ed|ing)$/, 'ys$1'],
  [/our(s|ed|ing|ful)?$/, 'or$1', /or(s|ed|ing|ful)?$/, 'our$1'],
  [/tre(s?)$/, 'ter$1', /ter(s?)$/, 'tre$1'],
  [/([aeiou])ll(ed|ing|er|ers)$/, '$1l$2', /([aeiou])l(ed|ing|er|ers)$/, '$1ll$2'],
];

/** The same word in the other spelling convention, where a rule applies (Latin words of 5+ letters). */
export function spellingVariants(word: string): string[] {
  if (word.length < 5 || scriptOf(word) !== 'latin') return [];
  const out = new Set<string>();
  for (const [british, toAmerican, american, toBritish] of SPELLINGS) {
    if (british.test(word)) out.add(word.replace(british, toAmerican));
    if (american.test(word)) out.add(word.replace(american, toBritish));
  }
  out.delete(word);
  return [...out];
}

// ---------- Word families ----------

/** Endings stripped to find a word's family ("delivery", "delivered", "deliveries" → "deliver"). Longest first. */
const SUFFIXES = [
  'izations', 'isations', 'ization', 'isation', 'ations', 'ation', 'ements', 'ement', 'ments', 'ment',
  'ingly', 'ings', 'ing', 'iers', 'ier', 'ies', 'ied', 'ers', 'ery', 'er', 'ed', 'es', 'ly', 's', 'y',
] as const;
const ADD_E = new Set(['ed', 'ing', 'ings', 'er', 'ers', 'es', 'ation', 'ations']);
const ADD_Y = new Set(['ies', 'ied', 'ier', 'iers']);
const DOUBLED = /([b-df-hj-np-tv-z])\1$/;

/**
 * The stems a Latin word might share with its relatives: the word itself, and for each ending
 * it has, what is left (also with a final double consonant undone, an "e" or a "y" put back).
 * Postgres' English stemmer already joins plurals and "-ing" forms; these keys also catch what it
 * keeps apart, such as "delivery" (deliveri) and "deliver" (deliv).
 */
export function familyKeys(word: string): Set<string> {
  const keys = new Set([word]);
  if (scriptOf(word) !== 'latin' || word.length < 4 || isNumeric(word)) return keys;
  for (const suffix of SUFFIXES) {
    if (!word.endsWith(suffix)) continue;
    const rest = word.slice(0, -suffix.length);
    if (rest.length < 3) continue;
    keys.add(rest);
    // Both forms: "modelling" → "model", but "falling" → "fall".
    if (DOUBLED.test(rest)) keys.add(rest.slice(0, -1));
    if (ADD_E.has(suffix)) keys.add(`${rest}e`);
    if (ADD_Y.has(suffix)) keys.add(`${rest}y`);
  }
  return keys;
}

/**
 * Whether two words are forms of one word. They share a key that is one of the two words, a key of
 * 5 letters or more, or a real word of 4 (`isWord`): so "shipping" and "shipment" join through
 * "ship", but "gener" can't join "general" and "generation".
 */
export function sameFamily(a: string, b: string, keysA: Set<string> = familyKeys(a), isWord: (word: string) => boolean = () => false): boolean {
  if (a === b) return true;
  for (const key of familyKeys(b)) {
    if (keysA.has(key) && (key.length >= 5 || key === a || key === b || (key.length === 4 && isWord(key)))) return true;
  }
  return false;
}
