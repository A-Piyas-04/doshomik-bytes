import { sql } from 'kysely';
import { db } from '../../../db';
import { fullText, paperRank } from '../../../db/search';
import { isPublished } from '../../../db/visibility';
import { decrypt, encrypt } from '../../../lib/crypto';
import { badRequest } from '../../../lib/errors';
import type { Page, PageQuery } from '../../../lib/pagination';
import { providers } from '../../../providers';
import { selectPaperCards } from '../../research/research.service';
import { getSearchIndex, nearestTerms, paperScores, prefixOf, type SearchIndex } from './search-index';
import { generalWords } from './spell';
import { familyKeys, isContentWord, sameFamily, spellingVariants, tokenize } from './text';
import { lexicallyLinked, loadLexicalLinks } from './links';
import { ACRONYMS, PHRASE_ACRONYM, SYNONYMS } from './vocabulary';

// Research paper search: what people mean, not only the words they typed.
//
// 1. Understand the query: split it into words; correct words neither the collection nor common
//    English knows (auto-applied only when the query as typed finds nothing, otherwise offered as
//    "Did you mean"); then widen each word with its family ("delivery" → deliver, deliveries),
//    field acronyms (CNN ↔ convolutional neural network), hand-kept synonyms between readers'
//    words and papers' ("delivery" → shipping, shipment, courier) and the collection's words
//    nearest in meaning by the embedding model ("pictures" → images; across languages too:
//    "অনুবাদ" → translation). A neighbour the model is less sure of is kept only when WordNet also
//    relates the two words. Only words the collection uses are added, so each can match something.
// 2. Retrieve four ranked lists: the title containing the query; Postgres full text on the query
//    as typed (papers.search_vector, English and Bangla); full text on the corrected and widened
//    words; and the embedding model's nearest papers (any part: head, problem, method, results).
// 3. Fuse them with reciprocal rank fusion (an item high in any list rises; one in several rises
//    most), ties broken by the collection's trend order, and keep the ranking for a minute so
//    "load more" pages through the same list.
//
// The model is optional: without it (or while it loads) search still corrects and widens, on
// full text alone. Every result goes through selectPaperCards, which keeps unpublished papers out.

export type MatchKind = 'exact' | 'related' | 'meaning';

export interface RelatedTerm {
  /** A word or phrase also searched for. */
  term: string;
  /** The query word it came from. */
  from: string;
  source: 'family' | 'acronym' | 'synonym' | 'meaning';
}

export interface QueryInfo {
  /** What the results are for: the query as typed, or as corrected. */
  text: string;
  original: string;
  /** Set when the results are for a corrected spelling ("Showing results for …"). */
  corrected: string | null;
  /** A likelier spelling, when the query as typed still found papers ("Did you mean …"). */
  did_you_mean: string | null;
  related: RelatedTerm[];
  /** Whether the embedding model ranked these results. */
  semantic: boolean;
}

export interface PaperSearchFilter {
  q: string;
  field?: string;
  /** Search exactly what was typed: no automatic correction ("Search instead for …"). */
  exact?: boolean;
}

interface Ranked {
  ids: number[];
  kinds: Map<number, MatchKind>;
  /** Words to mark in each result's title. */
  marks: Set<string>;
  lastPrefix: string | null;
  info: QueryInfo;
  /** The index version it was ranked on; the cursor carries it, so every page comes from this ranking. */
  version: number;
  /** Ranked by words alone while the model was expected (still loading, or too slow): kept for paging, never reused for a fresh search. */
  degraded: boolean;
}

// ---------- Tuning (checked against the seeded collection: scripts/search-calibrate.ts) ----------

/** Reciprocal rank fusion constant: small, because each list is short. */
const RRF_K = 20;
const WEIGHT = { title: 2, strict: 1, broad: 0.7, meaning: 1 } as const;
/** Candidates per list. */
const DEPTH = 100;
/**
 * The model's scores sit in a narrow band (unrelated text still scores about 0.76), so a paper is a
 * meaning match only above an absolute floor, close to the best paper for the query, and above the
 * query's average over the collection by `lift`. Seeded evidence: "অনুবাদ" puts Attention 0.032
 * above the average and Adam 0.011; "sheep" (no such word in the collection) word2vec 0.024.
 */
const MEANING = { floor: 0.8, spread: 0.035, lift: 0.012, unfamiliarLift: 0.035, limit: 30 } as const;
/**
 * Related words: above this score and this many standard deviations above the vocabulary's
 * average. Single words score high against look-alikes ("attention" ~ "towards" 0.906, "sheep" ~
 * "sep" 0.898); real neighbours clear 0.925 ("pictures" ~ "images" 0.958, "অনুবাদ" ~
 * "translation" 0.943).
 */
const NEIGHBOURS = { floor: 0.925, z: 2.6, limit: 4 } as const;
/**
 * Just under that line, a neighbour standing well clear of the vocabulary that WordNet also relates
 * to the word (links.ts): "forecast" ~ "prediction" 0.922 (z 3.7), "computers" ~ "machine" 0.912
 * (3.1) are kept; "recognise" ~ "generate" 0.914 (3.2) is not, nor is "delivery" ~ "transfer"
 * 0.904 (3.2), which WordNet does relate. Lower, the pairs WordNet relates are mostly noise (its
 * two steps join "weather" to "weight" and "stock" to "study"), so the model alone decides.
 */
const LINKED = { floor: 0.91, z: 3 } as const;
const MAX_RELATED = 10;
const MAX_FAMILY = 4;
/** How long a ranking stays cached after it was last read, for paging. */
const RANKING_TTL_MS = 5 * 60_000;
const QUERY_VECTOR_TIMEOUT_MS = 2500;

// ---------- Caches ----------

/** Least recently used first out; an entry expires `ttlMs` after it was last read or written. */
class Lru<V> {
  private readonly map = new Map<string, { value: V; at: number }>();
  constructor(
    private readonly size: number,
    private readonly ttlMs = Infinity,
  ) {}
  get(key: string): V | undefined {
    const hit = this.map.get(key);
    this.map.delete(key);
    if (!hit || Date.now() - hit.at > this.ttlMs) return undefined;
    this.map.set(key, { value: hit.value, at: Date.now() });
    return hit.value;
  }
  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, { value, at: Date.now() });
    if (this.map.size > this.size) this.map.delete(this.map.keys().next().value!);
  }
}

const rankings = new Lru<Ranked>(200, RANKING_TTL_MS);
const queryVectors = new Lru<Float32Array>(2000);

/** Query vectors for each text (cached), or null when the model is off, has no vectors to compare with, or is too slow. */
async function embedQueries(index: SearchIndex, texts: string[]): Promise<Float32Array[] | null> {
  const embedder = providers.embedder;
  if (!embedder || !index.model || embedder.model !== index.model || texts.length === 0) return null;
  const missing = [...new Set(texts.filter((text) => !queryVectors.get(`${embedder.model}|${text}`)))];
  if (missing.length) {
    let timer: NodeJS.Timeout | undefined;
    try {
      const vectors = await Promise.race([
        embedder.embed(missing, 'query'),
        new Promise<null>((resolve) => (timer = setTimeout(() => resolve(null), QUERY_VECTOR_TIMEOUT_MS))),
      ]);
      if (!vectors) return null;
      missing.forEach((text, i) => queryVectors.set(`${embedder.model}|${text}`, vectors[i]!));
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
  return texts.map((text) => queryVectors.get(`${embedder.model}|${text}`)!);
}

// ---------- Understanding the query ----------

/** `-word` exclusions in websearch syntax. */
const EXCLUSION = /(?:^|\s)-([\p{L}\p{M}\p{N}]+)/gu;

function parseQuery(q: string) {
  const excluded = new Set([...q.matchAll(EXCLUSION)].flatMap((m) => tokenize(m[1]!)));
  const words = tokenize(q.replace(EXCLUSION, ' ')).filter((w) => !excluded.has(w));
  // A last word still being typed is a prefix: no trailing space, at least 3 characters.
  const last = words.at(-1);
  const lastPrefix = last && /[\p{L}\p{M}\p{N}]$/u.test(q) && [...last].length >= 3 ? last : null;
  return { words, excluded: [...excluded], lastPrefix };
}

/** Corrections for the words that need one: a known split ("neuralnetwork") or the best spelling. */
function corrections(index: SearchIndex, words: string[], lastPrefix: string | null): Map<string, string[]> {
  const fixes = new Map<string, string[]>();
  for (const word of words) {
    if (!isContentWord(word) || fixes.has(word) || ACRONYMS[word] || index.spell.isKnown(word)) continue;
    // A half-typed last word that begins a collection word is not a typo ("transf").
    if (word === lastPrefix && index.spell.completions(word, 1).length) continue;
    const split = index.spell.split(word);
    if (split) {
      fixes.set(word, split);
      continue;
    }
    const best = index.spell.suggest(word, 1)[0];
    if (best) fixes.set(word, [best.word]);
  }
  return fixes;
}

/** Words and phrases also searched for, each found in the collection. */
function relatedTerms(index: SearchIndex, words: string[], vectors: Float32Array[] | null): RelatedTerm[] {
  const out = new Map<string, RelatedTerm>();
  const typed = new Set(words);
  /** Adds a term not yet there; says whether it did. */
  const add = (term: string, from: string, source: RelatedTerm['source']) => {
    if (typed.has(term) || out.has(term) || out.size >= MAX_RELATED * 2) return false;
    out.set(term, { term, from, source });
    return true;
  };
  const inCollection = (phrase: string) => tokenize(phrase).every((w) => index.words.has(w));
  /** The form of a word the collection uses: itself, its plural or its other spelling. */
  const usedForm = (word: string) => [word, `${word}s`, `${word}es`, ...spellingVariants(word)].find((form) => index.words.has(form)) ?? null;
  // A 4-letter stem joins words ("shipping", "shipment" → "ship") only from a real word: a typo
  // ("shiping") is corrected or searched as typed, never widened.
  const isWord = (w: string) => index.spell.isKnown(w);
  const bridge = (word: string) => (index.spell.isKnown(word) ? isWord : undefined);

  words.forEach((word) => {
    for (const phrase of ACRONYMS[word] ?? []) if (inCollection(phrase)) add(phrase, word, 'acronym');
  });
  // "convolutional neural network" in the query → also "cnn".
  for (let n = 2; n <= 6; n++) {
    for (let i = 0; i + n <= words.length; i++) {
      const phrase = words.slice(i, i + n).join(' ');
      const acronym = PHRASE_ACRONYM.get(phrase);
      if (acronym && index.words.has(acronym)) add(acronym, phrase, 'acronym');
    }
  }
  // Synonyms, for a word through its family ("deliveries" → delivery → shipping, shipment) and for
  // phrases of up to three words ("self driving" → autonomous driving).
  const synonymsOf = (phrase: string, n: number) =>
    n > 1 ? (SYNONYMS.get(phrase) ?? []) : [phrase, ...spellingVariants(phrase), ...familyKeys(phrase)].flatMap((form) => SYNONYMS.get(form) ?? []);
  for (let n = 1; n <= 3; n++) {
    for (let i = 0; i + n <= words.length; i++) {
      const phrase = words.slice(i, i + n).join(' ');
      for (const synonym of synonymsOf(phrase, n)) {
        const used = tokenize(synonym).map(usedForm);
        if (used.every(Boolean)) add(used.join(' '), phrase, 'synonym');
      }
    }
  }
  if (vectors) {
    // Across languages too: "অনুবাদ" brings in "translation", so a Bangla query matches English cards.
    words.forEach((word, i) => {
      const vector = vectors[i];
      if (!vector || [...word].length < 3) return;
      const keys = familyKeys(word);
      const sure = (n: { score: number; z: number }) => n.score >= NEIGHBOURS.floor && n.z >= NEIGHBOURS.z;
      let taken = 0;
      for (const near of nearestTerms(index, vector, { floor: LINKED.floor, z: NEIGHBOURS.z, limit: 24 })) {
        if (taken === NEIGHBOURS.limit) break;
        if (near.word === word || sameFamily(word, near.word, keys, isWord)) continue;
        if ((sure(near) || (near.z >= LINKED.z && lexicallyLinked(word, near.word))) && add(near.word, word, 'meaning')) taken++;
      }
    });
  }
  for (const word of words) {
    // "recognise" also searches "recognize", when the collection spells it that way.
    for (const variant of spellingVariants(word)) if (index.words.has(variant)) add(variant, word, 'family');
    const prefix = prefixOf(word);
    if (!prefix) continue;
    const keys = familyKeys(word);
    const family = (index.byPrefix.get(prefix) ?? [])
      .filter((other) => other !== word && sameFamily(word, other, keys, bridge(word)))
      .sort((a, b) => (index.words.get(b) ?? 0) - (index.words.get(a) ?? 0))
      .slice(0, MAX_FAMILY);
    for (const other of family) add(other, word, 'family');
  }
  // Shown in this order: acronyms, synonyms and words of related meaning (the interesting ones), then other forms of the same words.
  const order = { acronym: 0, synonym: 1, meaning: 2, family: 3 };
  return [...out.values()].sort((a, b) => order[a.source] - order[b.source]).slice(0, MAX_RELATED);
}

// ---------- Retrieval ----------

const fieldCondition = (fieldId: number | undefined) => (fieldId === undefined ? sql<boolean>`true` : sql<boolean>`p.field_id = ${fieldId}`);

/** Typographic punctuation the full-text parser may read as letters (migration 015's search_text()). */
const TYPOGRAPHIC = /[–—−‘’“”…•·×→   ।॥]/g;

/** Full text on the query as typed (websearch syntax, last word as a prefix), best first. */
async function strictMatches(typed: string, fieldId: number | undefined): Promise<number[]> {
  const q = typed.replace(TYPOGRAPHIC, ' ');
  if (!tokenize(q).length) return [];
  const rows = await db
    .selectFrom('papers as p')
    .select('p.id')
    .where(isPublished('p'))
    .where(fieldCondition(fieldId))
    .where(fullText.paper('p', q))
    .orderBy(paperRank('p', q), 'desc')
    .orderBy('p.id', 'desc')
    .limit(DEPTH)
    .execute();
  return rows.map((r) => r.id);
}

/** tsquery text: any of the terms, a multi-word term needing all its words. Words are letters, marks and digits only. */
function anyOf(terms: string[][], prefix: string | null): string | null {
  const groups = terms
    .map((words) => words.map((w) => (w === prefix ? `${w}:*` : w)))
    .filter((words) => words.length > 0)
    .map((words) => (words.length === 1 ? words[0]! : `(${words.join(' & ')})`));
  return groups.length ? groups.join(' | ') : null;
}

const bothLanguages = (text: string) => sql`(to_tsquery('english', ${text}) || to_tsquery('bangla', ${text}))`;

/** How many of a query's words a paper must match (each word or one of its related terms): half, rounded up, for 3+ words. */
export const minimumShouldMatch = (words: number) => (words <= 2 ? 1 : Math.ceil(words / 2));

/**
 * Full text on the corrected query words and their related terms (which count less), best first.
 * Each word with its related terms is one idea; a paper must match at least half of the ideas, so
 * one generic word ("computers") can't pull in every paper that mentions it.
 */
async function broadMatches(words: string[], related: RelatedTerm[], lastPrefix: string | null, fieldId: number | undefined): Promise<number[]> {
  const groupOf = (from: string) => {
    const first = tokenize(from)[0];
    return words.includes(from) ? from : first && words.includes(first) ? first : words[0];
  };
  const ideas = words
    .map((word) => {
      const terms = [[word], ...related.filter((r) => groupOf(r.from) === word).map((r) => tokenize(r.term).filter(isContentWord))];
      const text = anyOf(terms, lastPrefix);
      return text ? bothLanguages(text) : null;
    })
    .filter((q): q is NonNullable<typeof q> => q !== null);
  if (ideas.length === 0) return [];
  const main = anyOf(words.map((w) => [w]), lastPrefix);
  const extra = anyOf(related.map((r) => tokenize(r.term).filter(isContentWord)), null);
  const mainQ = main ? bothLanguages(main) : sql`''::tsquery`;
  const extraQ = extra ? bothLanguages(extra) : sql`''::tsquery`;
  const matched = sql.join(ideas.map((q) => sql`(p.search_vector @@ ${q})::int`), sql` + `);
  const { rows } = await sql<{ id: number }>`
    SELECT p.id FROM papers p
    WHERE p.status = 'published' AND ${fieldCondition(fieldId)} AND p.search_vector @@ (${mainQ} || ${extraQ})
      AND ${matched} >= ${minimumShouldMatch(ideas.length)}
    ORDER BY ts_rank(p.search_vector, ${mainQ}) + 0.6 * ts_rank(p.search_vector, ${extraQ}) DESC, p.id DESC
    LIMIT ${DEPTH}`.execute(db);
  return rows.map((r) => r.id);
}

/** Papers whose title holds the query's words in order (the last may be half typed), shortest title first. */
function titleMatches(index: SearchIndex, words: string[], lastPrefix: string | null, fieldId: number | undefined): number[] {
  if (words.length === 0 || words.join('').length < 4) return [];
  const out: { id: number; length: number }[] = [];
  for (const paper of index.papers.values()) {
    if (fieldId !== undefined && paper.fieldId !== fieldId) continue;
    const title = paper.titleWords;
    for (let start = 0; start + words.length <= title.length; start++) {
      const hit = words.every((w, i) => title[start + i] === w || (w === lastPrefix && i === words.length - 1 && title[start + i]!.startsWith(w)));
      if (hit) {
        out.push({ id: paper.id, length: title.length });
        break;
      }
    }
  }
  return out.sort((a, b) => a.length - b.length).map((x) => x.id);
}

/**
 * Papers the model puts close to the query: above the floor, near the best paper, and standing out
 * from the collection's average for this query (`lift`). A query none of whose words the
 * collection uses must stand out further: its scores are noise more often.
 */
function meaningMatches(index: SearchIndex, vector: Float32Array | undefined, fieldId: number | undefined, familiar: boolean): number[] {
  if (!vector) return [];
  const scores = paperScores(index, vector, fieldId);
  const top = scores[0]?.score ?? 0;
  if (top < MEANING.floor) return [];
  const cut = Math.max(MEANING.floor, top - MEANING.spread);
  // With a handful of papers the average says little: then only the floor and spread apply.
  const mean = scores.reduce((sum, s) => sum + s.score, 0) / scores.length;
  const lift = scores.length >= 4 ? (familiar ? MEANING.lift : MEANING.unfamiliarLift) : -Infinity;
  return scores
    .filter((s) => s.score >= cut && s.score - mean >= lift)
    .slice(0, MEANING.limit)
    .map((s) => s.paperId);
}

/** Papers matching an excluded word (`-word`), to take out of every list. */
async function excludedPapers(excluded: string[], ids: number[]): Promise<Set<number>> {
  const text = anyOf(excluded.map((w) => [w]), null);
  if (!text || ids.length === 0) return new Set();
  const rows = await db
    .selectFrom('papers as p')
    .select('p.id')
    .where('p.id', 'in', ids)
    .where(sql<boolean>`p.search_vector @@ ${bothLanguages(text)}`)
    .execute();
  return new Set(rows.map((r) => r.id));
}

// ---------- Ranking ----------

const rankingKey = (version: number, degraded: boolean, filter: PaperSearchFilter) =>
  [version, degraded ? 1 : 0, filter.field ?? '', filter.exact ? 1 : 0, filter.q].join('\u0001');

async function rank(index: SearchIndex, filter: PaperSearchFilter): Promise<Ranked> {
  const fieldId = filter.field === undefined ? undefined : (index.fieldIds.get(filter.field) ?? -1);
  // A ranking made without the model is never reused here: a fresh search tries the model again.
  const cached = rankings.get(rankingKey(index.version, false, filter));
  if (cached) return cached;

  const { words, excluded, lastPrefix } = parseQuery(filter.q);
  const fixes = filter.exact ? new Map<string, string[]>() : corrections(index, words, lastPrefix);
  const strictAsTyped = await strictMatches(filter.q, fieldId);

  let effective = words;
  let corrected: string | null = null;
  let didYouMean: string | null = null;
  if (fixes.size > 0) {
    const fixed = words.flatMap((w) => fixes.get(w) ?? [w]);
    // Correct automatically only when the query as typed finds nothing in full text.
    if (strictAsTyped.length === 0) {
      effective = fixed;
      corrected = fixed.join(' ');
    } else {
      didYouMean = fixed.join(' ');
    }
  }
  const prefix = corrected ? null : lastPrefix;
  const content = [...new Set(effective.filter(isContentWord))];
  const text = effective.join(' ');

  const [strict, vectors] = await Promise.all([
    corrected ? strictMatches(corrected, fieldId) : Promise.resolve(strictAsTyped),
    embedQueries(index, [text, ...content]),
  ]);
  const related = relatedTerms(index, content, vectors?.slice(1) ?? null);
  const broad = await broadMatches(content, related, prefix, fieldId);
  const title = titleMatches(index, effective, prefix, fieldId);
  const familiar = content.some((w) => index.words.has(w)) || related.length > 0;
  const meaning = content.length ? meaningMatches(index, vectors?.[0], fieldId, familiar) : [];

  const lists = [
    { ids: title, weight: WEIGHT.title, kind: 'exact' as const },
    { ids: strict, weight: WEIGHT.strict, kind: 'exact' as const },
    { ids: broad, weight: WEIGHT.broad, kind: 'related' as const },
    { ids: meaning, weight: WEIGHT.meaning, kind: 'meaning' as const },
  ];
  const scores = new Map<number, number>();
  const kinds = new Map<number, MatchKind>();
  const strength = { exact: 0, related: 1, meaning: 2 };
  for (const list of lists) {
    list.ids.forEach((id, position) => {
      scores.set(id, (scores.get(id) ?? 0) + list.weight / (RRF_K + position + 1));
      const kind = kinds.get(id);
      if (!kind || strength[list.kind] < strength[kind]) kinds.set(id, list.kind);
    });
  }
  const drop = await excludedPapers(excluded, [...scores.keys()]);
  const trend = (id: number) => index.papers.get(id)?.trendRank ?? Number.MAX_SAFE_INTEGER;
  const ids = [...scores.keys()]
    .filter((id) => !drop.has(id))
    .sort((a, b) => scores.get(b)! - scores.get(a)! || trend(a) - trend(b) || b - a);

  const marks = new Set([...content, ...related.filter((r) => r.source !== 'acronym' || !r.term.includes(' ')).flatMap((r) => tokenize(r.term))]);
  const ranked: Ranked = {
    ids,
    kinds,
    marks,
    lastPrefix: prefix,
    info: {
      text: corrected ?? words.join(' '),
      original: filter.q.trim(),
      corrected,
      did_you_mean: didYouMean,
      related,
      semantic: meaning.length > 0,
    },
    version: index.version,
    // The index has vectors from this model, yet the query got none: it was loading or too slow.
    degraded: vectors === null && providers.embedder !== null && providers.embedder.model === index.model,
  };
  rankings.set(rankingKey(ranked.version, ranked.degraded, filter), ranked);
  return ranked;
}

/** The title words a result should mark: query words, their relatives, and the half-typed last word's completions. */
function highlight(titleWords: string[], ranked: Ranked): string[] {
  const out = new Set<string>();
  for (const word of titleWords) {
    if (ranked.marks.has(word) || (ranked.lastPrefix && word.startsWith(ranked.lastPrefix))) out.add(word);
    else for (const mark of ranked.marks) if (sameFamily(mark, word)) out.add(word);
  }
  return [...out];
}

// ---------- Endpoints ----------

const CURSOR_KIND = 'paper-search';

/** Where the next page starts, in which ranking: [kind, offset, index version, degraded]. */
interface SearchCursor {
  offset: number;
  version: number;
  degraded: boolean;
}

const encodeCursor = (offset: number, ranked: Ranked) => encrypt('cursor', JSON.stringify([CURSOR_KIND, offset, ranked.version, ranked.degraded ? 1 : 0]));

function decodeCursor(cursor: string | undefined): SearchCursor | null {
  if (!cursor) return null;
  const json = decrypt('cursor', cursor);
  let parsed: unknown;
  try {
    parsed = json ? JSON.parse(json) : null;
  } catch {
    parsed = null;
  }
  if (Array.isArray(parsed) && parsed.length === 4) {
    const [kind, offset, version, degraded] = parsed as unknown[];
    if (kind === CURSOR_KIND && Number.isInteger(offset) && (offset as number) >= 0 && Number.isInteger(version) && (degraded === 0 || degraded === 1)) {
      return { offset: offset as number, version: version as number, degraded: degraded === 1 };
    }
  }
  throw badRequest('Invalid cursor', 'INVALID_CURSOR');
}

export type PaperSearchResult = Page<Awaited<ReturnType<typeof hydrate>>[number]> & { query: QueryInfo };

/** The published papers for a page of ranked ids, in that order, with how each matched. */
async function hydrate(viewerId: number, ids: number[], ranked: Ranked, index: SearchIndex) {
  if (ids.length === 0) return [];
  const rows = await selectPaperCards(viewerId).select('p.id as paper_id').where('p.id', 'in', ids).execute();
  const byId = new Map(rows.map(({ paper_id, ...card }) => [paper_id, card]));
  return ids.flatMap((id) => {
    const card = byId.get(id);
    if (!card) return [];
    const titleWords = index.papers.get(id)?.titleWords ?? tokenize(card.title);
    return [{ ...card, match: { kind: ranked.kinds.get(id) ?? 'related', highlight: highlight(titleWords, ranked) } }];
  });
}

/** One page of search results, with what was understood of the query. */
export async function searchPapers(viewerId: number, filter: PaperSearchFilter, page: PageQuery): Promise<PaperSearchResult> {
  const cursor = decodeCursor(page.cursor);
  const index = await getSearchIndex();
  // "Load more" continues the ranking its first page came from, even after the index was rebuilt, so
  // no paper repeats or goes missing. Only if that ranking has expired is the query ranked again.
  const ranked = (cursor && rankings.get(rankingKey(cursor.version, cursor.degraded, filter))) || (await rank(index, filter));
  const offset = cursor?.offset ?? 0;
  const slice = ranked.ids.slice(offset, offset + page.limit);
  const end = offset + slice.length;
  return {
    items: await hydrate(viewerId, slice, ranked, index),
    next_cursor: end < ranked.ids.length ? encodeCursor(end, ranked) : null,
    query: ranked.info,
  };
}

// ---------- Suggestions ----------

export interface PaperSuggestions {
  /** Whole queries to search for, best first. */
  completions: { text: string; kind: 'phrase' | 'word' | 'correction' }[];
  /** Papers whose title matches what was typed, to open directly. */
  papers: { id: string; title: string; field: { slug: string; name: string } }[];
  /** The query with its typos corrected, when it had any. */
  correction: string | null;
}

const MAX_COMPLETIONS = 6;
const MAX_PAPER_SUGGESTIONS = 3;

/**
 * As-you-type suggestions, from memory (no model, no full-text query): phrases from titles, areas,
 * concepts and questions that continue what was typed, typos corrected, then papers whose titles
 * match. Called about 150 ms after each keystroke.
 */
export async function suggestPapers(q: string, field?: string): Promise<PaperSuggestions> {
  const index = await getSearchIndex();
  const fieldId = field === undefined ? undefined : (index.fieldIds.get(field) ?? -1);
  const typed = tokenize(q);
  if (typed.length === 0) return { completions: [], papers: [], correction: null };
  const open = /[\p{L}\p{M}\p{N}]$/u.test(q);
  const partial = open ? typed.at(-1)! : null;
  const complete = open ? typed.slice(0, -1) : typed;

  // Typos among the finished words, and in the half-typed one when nothing starts with it.
  const fixes = corrections(index, complete, null);
  const head = complete.flatMap((w) => fixes.get(w) ?? [w]);
  let tails: string[] = partial ? [partial] : [];
  let tailFixed = false;
  // "trnasf": no word starts like that, so the collection words it was probably the start of.
  // "reci" is left alone: common words start with it ("recipe"), so it is being typed, not mistyped.
  if (partial && !index.words.has(partial) && !index.spell.isPrefix(partial)) {
    const fuzzy = index.spell.fuzzyCompletions(partial, 3);
    if (fuzzy.length) {
      tails = fuzzy;
      tailFixed = true;
    }
  }
  const fixed = fixes.size > 0 || tailFixed;

  const completions = new Map<string, PaperSuggestions['completions'][number]>();
  const typedText = typed.join(' ');
  const offer = (text: string, kind: PaperSuggestions['completions'][number]['kind']) => {
    if (text !== typedText && !completions.has(text) && completions.size < MAX_COMPLETIONS) completions.set(text, { text, kind });
  };

  // Every word finished ("frieght "): the corrected query is exactly the fixed words; phrases follow.
  if (fixed && partial === null) offer(head.join(' '), 'correction');
  // Phrases that start with the finished words and continue with the half-typed one. When typos
  // were fixed in a query still being typed, the first one is the corrected query: the phrase
  // knows the context ("atention is al" → "attention is all you need").
  const starts = (phrase: string[], tail: string | null) =>
    head.every((w, i) => phrase[i] === w) && (tail === null ? phrase.length > head.length : (phrase[head.length]?.startsWith(tail) ?? false));
  for (const tail of tails.length ? tails : [null]) {
    const first = head[0] ?? tail;
    if (!first) continue;
    for (const phrase of index.phrases.get([...first][0]!) ?? []) {
      if (completions.size >= MAX_COMPLETIONS) break;
      if (phrase.words.length >= head.length + 1 && starts(phrase.words, tail)) offer(phrase.text, fixed && completions.size === 0 ? 'correction' : 'phrase');
    }
  }
  // No phrase continues it: the corrected words, and the half-typed one finished with the collection's
  // most used word that starts like it ("frieght sch" → "freight scheduling").
  if (fixed && completions.size === 0) {
    const tail = tails[0];
    const finished = tail === undefined ? [] : [index.words.has(tail) ? tail : (index.spell.completions(tail, 1)[0] ?? tail)];
    offer([...head, ...finished].join(' '), 'correction');
  }
  // Single words for a short query ("tra" → "training"); after two or more words they make nonsense.
  if (head.length <= 1) {
    for (const tail of tails) for (const word of [tail, ...index.spell.completions(tail, MAX_COMPLETIONS)]) if (index.words.has(word)) offer([...head, word].join(' '), 'word');
  }
  const correction = fixed ? ([...completions.values()].find((c) => c.kind === 'correction')?.text ?? null) : null;

  // Papers: every finished word in the title (or a relative), and a title word starting with the half-typed one.
  const papers = [...index.papers.values()]
    .filter((paper) => fieldId === undefined || paper.fieldId === fieldId)
    .map((paper) => {
      const words = paper.titleWords;
      const hits = head.filter((w) => words.some((t) => t === w || sameFamily(w, t))).length;
      const tailHit = tails.length === 0 || tails.some((tail) => words.some((t) => t.startsWith(tail)));
      return { paper, ok: hits === head.length && tailHit && (head.length > 0 || tails.length > 0) };
    })
    .filter((x) => x.ok)
    .sort((a, b) => (a.paper.trendRank ?? Number.MAX_SAFE_INTEGER) - (b.paper.trendRank ?? Number.MAX_SAFE_INTEGER))
    .slice(0, MAX_PAPER_SUGGESTIONS)
    .map((x) => x.paper);

  // The index may be seconds behind: only papers still published are offered.
  const live = papers.length
    ? new Set((await db.selectFrom('papers').select('id').where('id', 'in', papers.map((p) => p.id)).where('status', '=', 'published').execute()).map((r) => r.id))
    : new Set<number>();

  return {
    completions: [...completions.values()],
    papers: papers.filter((p) => live.has(p.id)).map((p) => ({ id: p.publicId, title: p.title, field: { slug: p.fieldSlug, name: p.fieldName } })),
    correction,
  };
}

/** Loads the word lists, the index and the model, so the first search after a deploy doesn't wait for them. */
export async function warmUpPaperSearch(): Promise<void> {
  const embedder = providers.embedder;
  loadLexicalLinks();
  generalWords();
  await Promise.all([getSearchIndex(), embedder?.load?.()]);
  if (embedder) await embedder.embed(['warm up'], 'query');
}
