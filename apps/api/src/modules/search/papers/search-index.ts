import { sql } from 'kysely';
import { env } from '../../../config/env';
import { db } from '../../../db';
import { providers } from '../../../providers';
import { allText, loadDocuments, phraseSources, type PaperDocument, type PaperPart } from './documents';
import { SpellChecker } from './spell';
import { isContentWord, isNumeric, isStopword, scriptOf, tokenize } from './text';

// The API's in-memory view of the published collection, for what Postgres can't do quickly:
// spelling correction against the collection's words, completions, and nearest-neighbour search
// over the paper and word vectors the worker stores (migration 015).
//
// Brute force over a contiguous Float32Array: 1,000 papers × 7 parts × 384 numbers is 10 MB and
// under a millisecond per query. Past roughly 20,000 papers this belongs in an approximate index
// (pgvector HNSW or Elasticsearch, docs/prototype-2-implementation-notes.md §3.4); the rest of
// search would not change.
//
// Rebuilt when a cheap fingerprint of the papers, their cards and their vectors changes, checked
// at most every SEARCH_INDEX_CHECK_MS. Requests keep using the previous build while a new one loads.

export interface IndexedPaper {
  id: number;
  publicId: string;
  fieldId: number;
  fieldSlug: string;
  fieldName: string;
  title: string;
  /** The title's words, normalised. */
  titleWords: string[];
  trendRank: number | null;
}

export interface Phrase {
  words: string[];
  text: string;
  score: number;
}

interface VectorTable {
  dim: number;
  data: Float32Array;
}

export interface SearchIndex {
  /** Changes with every rebuild: part of result cache keys. */
  version: number;
  papers: Map<number, IndexedPaper>;
  fieldIds: Map<string, number>;
  /** Each word the collection uses, with the number of papers using it. */
  words: Map<string, number>;
  /** Latin collection words of 3+ letters by their first three, for finding a word's family. */
  byPrefix: Map<string, string[]>;
  spell: SpellChecker;
  /** Completion phrases by the first character of their first word. */
  phrases: Map<string, Phrase[]>;
  /** Model the vectors below came from, or null when there are none. */
  model: string | null;
  parts: (VectorTable & { paperIds: Int32Array; parts: PaperPart[] }) | null;
  terms: (VectorTable & { words: string[] }) | null;
}

/** Score handicap of each part against the head (title, question, key idea), which says best what a paper is about. */
const PART_PENALTY: Record<PaperPart, number> = { head: 0, abstract: 0.008, problem: 0.015, approach: 0.015, results: 0.015, body: 0.015 };

let current: SearchIndex | null = null;
let building: Promise<SearchIndex> | null = null;
let fingerprint = '';
let checkedAt = 0;
let version = 0;

/**
 * What the index was built from: counts and latest change times of papers, cards and vectors, the
 * last outside sync (it fills titles and abstracts without touching `updated_at`), and the trend
 * order (re-ranked by maintenance; it orders ties and suggested papers).
 */
async function readFingerprint(): Promise<string> {
  const { rows } = await sql<{ fp: string }>`SELECT concat_ws('|',
      (SELECT count(*) || '/' || coalesce(max(updated_at)::text, '') FROM papers WHERE status = 'published'),
      (SELECT count(*) || '/' || coalesce(max(updated_at)::text, '') FROM paper_cards),
      (SELECT count(*) FROM paper_card_entries),
      (SELECT coalesce(max(synced_at)::text, '') FROM paper_sync),
      (SELECT md5(coalesce(string_agg(paper_id || ':' || trend_rank, ',' ORDER BY paper_id), '')) FROM paper_metrics WHERE trend_rank IS NOT NULL),
      (SELECT count(*) || '/' || coalesce(max(embedded_at)::text, '') FROM paper_search_docs),
      (SELECT count(*) || '/' || coalesce(max(created_at)::text, '') FROM search_terms)) AS fp`.execute(db);
  return rows[0]!.fp;
}

/** The index, rebuilt first if the collection changed since the last check. */
export async function getSearchIndex(): Promise<SearchIndex> {
  if (current && Date.now() - checkedAt < env.SEARCH_INDEX_CHECK_MS) return current;
  checkedAt = Date.now();
  const latest = await readFingerprint();
  if (current && latest === fingerprint) return current;
  const rebuild = (building ??= build(latest).finally(() => (building = null)));
  // The first build is awaited; later ones swap in when ready (in tests, with no check interval, always awaited).
  if (!current || env.SEARCH_INDEX_CHECK_MS === 0) return rebuild;
  rebuild.catch(() => undefined);
  return current;
}

/** Drops the built index (tests, or after a bulk change that should show at once). */
export function resetSearchIndex(): void {
  current = null;
  fingerprint = '';
  checkedAt = 0;
}

async function build(latest: string): Promise<SearchIndex> {
  const docs = await loadDocuments();
  const model = providers.embedder?.model ?? null;
  const [parts, terms] = model ? await Promise.all([loadPartVectors(model), loadTermVectors(model)]) : [null, null];
  const words = collectionWords(docs);
  const index: SearchIndex = {
    version: ++version,
    papers: new Map(docs.map((doc) => [doc.id, indexedPaper(doc)])),
    fieldIds: new Map(docs.map((doc) => [doc.fieldSlug, doc.fieldId])),
    words,
    byPrefix: groupByPrefix(words),
    spell: new SpellChecker(words),
    phrases: collectPhrases(docs),
    model: parts || terms ? model : null,
    parts,
    terms: terms && filterTerms(terms, words),
  };
  current = index;
  fingerprint = latest;
  return index;
}

function indexedPaper(doc: PaperDocument): IndexedPaper {
  return {
    id: doc.id,
    publicId: doc.publicId,
    fieldId: doc.fieldId,
    fieldSlug: doc.fieldSlug,
    fieldName: doc.fieldName,
    title: doc.title,
    titleWords: tokenize(doc.title),
    trendRank: doc.trendRank,
  };
}

/** Words of the collection that make sense to embed or suggest: content words, not bare numbers. */
export function collectionWords(docs: PaperDocument[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const doc of docs) {
    for (const word of new Set(allText(doc).flatMap(tokenize))) {
      if (!isContentWord(word) || isNumeric(word) || [...word].length > 40) continue;
      df.set(word, (df.get(word) ?? 0) + 1);
    }
  }
  return df;
}

export const prefixOf = (word: string) => (scriptOf(word) === 'latin' && word.length >= 3 ? word.slice(0, 3) : null);

function groupByPrefix(words: Map<string, number>): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const word of words.keys()) {
    const prefix = prefixOf(word);
    if (!prefix) continue;
    const list = groups.get(prefix) ?? [];
    list.push(word);
    groups.set(prefix, list);
  }
  return groups;
}

/** Phrases of up to four words from titles, areas, concepts and questions; none starts or ends on a stopword. */
function collectPhrases(docs: PaperDocument[]): Map<string, Phrase[]> {
  const phrases = new Map<string, Phrase>();
  for (const doc of docs) {
    const seen = new Set<string>();
    for (const { text, weight } of phraseSources(doc)) {
      const words = tokenize(text);
      const add = (slice: string[], bonus = 0) => {
        if (slice.length === 0 || isStopword(slice[0]!) || isStopword(slice.at(-1)!)) return;
        const key = slice.join(' ');
        if (seen.has(key)) return;
        seen.add(key);
        const phrase = phrases.get(key) ?? { words: slice, text: key, score: 0 };
        phrase.score += weight + bonus;
        phrases.set(key, phrase);
      };
      // A short title or concept is offered whole.
      if (words.length <= 8 && weight >= 2) add(words, 1);
      for (let n = 1; n <= 4; n++) for (let i = 0; i + n <= words.length; i++) add(words.slice(i, i + n));
    }
  }
  // Key-idea phrases (weight 0.5) count only when two papers share them.
  const byStart = new Map<string, Phrase[]>();
  for (const phrase of phrases.values()) {
    if (phrase.score < 1) continue;
    const start = [...phrase.text][0]!;
    const list = byStart.get(start) ?? [];
    list.push(phrase);
    byStart.set(start, list);
  }
  for (const list of byStart.values()) list.sort((a, b) => b.score - a.score || a.words.length - b.words.length);
  return byStart;
}

async function loadPartVectors(model: string): Promise<SearchIndex['parts']> {
  const rows = await db
    .selectFrom('paper_embeddings as e')
    .innerJoin('paper_search_docs as d', 'd.paper_id', 'e.paper_id')
    .innerJoin('papers as p', 'p.id', 'e.paper_id')
    .select(['e.paper_id', 'e.part', 'e.embedding'])
    .where('d.model', '=', model)
    .where('p.status', '=', 'published')
    .orderBy('e.paper_id')
    .orderBy('e.chunk')
    .execute();
  const table = toTable(rows.map((r) => r.embedding));
  if (!table) return null;
  return { ...table, paperIds: Int32Array.from(rows, (r) => r.paper_id), parts: rows.map((r) => r.part as PaperPart) };
}

async function loadTermVectors(model: string): Promise<SearchIndex['terms']> {
  const rows = await db.selectFrom('search_terms').select(['term', 'embedding']).where('model', '=', model).orderBy('term').execute();
  const table = toTable(rows.map((r) => r.embedding));
  return table ? { ...table, words: rows.map((r) => r.term) } : null;
}

/** Only the words the collection still uses can be offered as related words. */
function filterTerms(terms: NonNullable<SearchIndex['terms']>, words: Map<string, number>): SearchIndex['terms'] {
  const keep = terms.words.map((word, i) => [word, i] as const).filter(([word]) => words.has(word));
  if (keep.length === terms.words.length) return terms;
  if (keep.length === 0) return null;
  const data = new Float32Array(keep.length * terms.dim);
  keep.forEach(([, i], row) => data.set(terms.data.subarray(i * terms.dim, (i + 1) * terms.dim), row * terms.dim));
  return { dim: terms.dim, data, words: keep.map(([word]) => word) };
}

function toTable(vectors: number[][]): VectorTable | null {
  const dim = vectors[0]?.length ?? 0;
  if (dim === 0) return null;
  const data = new Float32Array(vectors.length * dim);
  vectors.forEach((vector, row) => {
    if (vector.length === dim) data.set(vector, row * dim);
  });
  return { dim, data };
}

function dot(data: Float32Array, row: number, dim: number, vector: Float32Array): number {
  let sum = 0;
  const offset = row * dim;
  for (let i = 0; i < dim; i++) sum += data[offset + i]! * vector[i]!;
  return sum;
}

/** Each paper's best part score for a query vector: [paper id, score], best first. Papers outside `fieldId` are skipped. */
export function paperScores(index: SearchIndex, vector: Float32Array, fieldId?: number): { paperId: number; score: number }[] {
  const parts = index.parts;
  if (!parts || parts.dim !== vector.length) return [];
  const best = new Map<number, number>();
  const rows = parts.paperIds.length;
  for (let row = 0; row < rows; row++) {
    const paperId = parts.paperIds[row]!;
    const paper = index.papers.get(paperId);
    if (!paper || (fieldId !== undefined && paper.fieldId !== fieldId)) continue;
    const score = dot(parts.data, row, parts.dim, vector) - PART_PENALTY[parts.parts[row]!];
    if (score > (best.get(paperId) ?? -Infinity)) best.set(paperId, score);
  }
  return [...best.entries()].map(([paperId, score]) => ({ paperId, score })).sort((a, b) => b.score - a.score);
}

/**
 * The collection's words nearest in meaning to a word's vector. The model scores every pair of
 * words fairly high, so a word counts only when it stands out from the rest of the vocabulary:
 * above an absolute floor and `z` standard deviations above the average (`z` on each result says
 * by how much).
 */
export function nearestTerms(index: SearchIndex, vector: Float32Array, options: { floor: number; z: number; limit: number }): { word: string; score: number; z: number }[] {
  const terms = index.terms;
  if (!terms || terms.dim !== vector.length || terms.words.length < 20) return [];
  const count = terms.words.length;
  const scores = new Float32Array(count);
  let sum = 0;
  let squares = 0;
  for (let row = 0; row < count; row++) {
    const score = dot(terms.data, row, terms.dim, vector);
    scores[row] = score;
    sum += score;
    squares += score * score;
  }
  const mean = sum / count;
  const sd = Math.sqrt(Math.max(squares / count - mean * mean, 1e-9));
  const cut = Math.max(options.floor, mean + options.z * sd);
  const out: { word: string; score: number; z: number }[] = [];
  for (let row = 0; row < count; row++) if (scores[row]! >= cut) out.push({ word: terms.words[row]!, score: scores[row]!, z: (scores[row]! - mean) / sd });
  return out.sort((a, b) => b.score - a.score).slice(0, options.limit);
}
