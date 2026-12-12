import { sql } from 'kysely';
import type { Logger } from 'pino';
import { db } from '../db';
import { documentHash, loadDocuments, partsOf } from '../modules/search/papers/documents';
import { collectionWords } from '../modules/search/papers/search-index';
import { scriptOf } from '../modules/search/papers/text';
import { providers, type Embedder } from '../providers';

// Paper search's vectors (migration 015). The worker embeds every published paper whose text, or
// the model, changed since its vectors were made, then the words of the collection. Comparing
// hashes instead of listening for events means no write path (staff edits, imports, the seed, a
// migration) can leave a paper unembedded. Safe to repeat; a crash mid-round redoes that paper.

/** Papers embedded per round (about 7 parts each). */
const PAPER_BATCH = 8;
/** Words embedded per round. */
const TERM_BATCH = 256;
/** The word list is compared again at least this often, even when no paper changed. */
const TERM_CHECK_MS = 10 * 60_000;
/** A paper that failed to embed is tried again after this long; the papers after it go on meanwhile. */
const RETRY_FAILED_MS = 15 * 60_000;

let lastTermCheck = 0;
/** Papers whose last attempt failed, and when to try them again (this worker process only). */
const failedUntil = new Map<number, number>();

/** Tries every failed paper again on the next round (tests, where ids restart). */
export function forgetFailedPapers(): void {
  failedUntil.clear();
}

/**
 * One round of the worker's search loop. Returns true while papers or words are waiting, so the
 * loop goes again at once.
 */
export async function runSearchIndexing(log: Logger): Promise<boolean> {
  const embedder = providers.embedder;
  if (!embedder) return false;
  const papers = await embedDuePapers(embedder, log);
  let terms = 0;
  if (papers > 0 || Date.now() - lastTermCheck > TERM_CHECK_MS) {
    terms = await embedTerms(embedder, log);
    if (terms < TERM_BATCH) lastTermCheck = Date.now();
  }
  return papers === PAPER_BATCH || terms === TERM_BATCH;
}

/** Published papers with no vectors, or vectors from other text or another model; not those waiting to retry. */
async function duePaperIds(model: string, limit: number): Promise<number[]> {
  const now = Date.now();
  for (const [id, until] of failedUntil) if (until <= now) failedUntil.delete(id);
  const waiting = [...failedUntil.keys()];
  const rows = await db
    .selectFrom('papers as p')
    .innerJoin('fields as f', 'f.id', 'p.field_id')
    .innerJoin('paper_metadata as pmd', 'pmd.paper_id', 'p.id')
    .leftJoin('paper_search_docs as d', 'd.paper_id', 'p.id')
    .select('p.id')
    .where('p.status', '=', 'published')
    .where((eb) => eb.or([eb('d.paper_id', 'is', null), eb('d.model', '<>', model), eb('d.content_hash', '<>', documentHash)]))
    .$if(waiting.length > 0, (qb) => qb.where('p.id', 'not in', waiting))
    .orderBy('p.id')
    .limit(limit)
    .execute();
  return rows.map((r) => r.id);
}

/** Embeds a batch of due papers. Returns how many it tried, failures included, so the loop goes on. */
export async function embedDuePapers(embedder: Embedder, log: Logger, limit = PAPER_BATCH): Promise<number> {
  const ids = await duePaperIds(embedder.model, limit);
  if (ids.length === 0) return 0;
  const docs = await loadDocuments(ids);
  let embedded = 0;
  for (const doc of docs) {
    try {
      await embedPaper(embedder, doc);
      failedUntil.delete(doc.id);
      embedded += 1;
    } catch (error) {
      // One paper that cannot be embedded must not hold up the rest, or the word vectors after them.
      failedUntil.set(doc.id, Date.now() + RETRY_FAILED_MS);
      log.error({ err: error, paperId: doc.id }, 'Could not embed a paper for search; trying again later');
    }
  }
  log.info({ papers: embedded, failed: docs.length - embedded }, 'Embedded papers for search');
  return docs.length;
}

async function embedPaper(embedder: Embedder, doc: Awaited<ReturnType<typeof loadDocuments>>[number]): Promise<void> {
  const parts = partsOf(doc);
  const vectors = await embedder.embed(
    parts.map((p) => p.text),
    'passage',
  );
  await db.transaction().execute(async (trx) => {
    await trx
      .insertInto('paper_search_docs')
      .values({ paper_id: doc.id, model: embedder.model, content_hash: doc.hash, embedded_at: sql`now()` })
      .onConflict((oc) => oc.column('paper_id').doUpdateSet({ model: embedder.model, content_hash: doc.hash, embedded_at: sql`now()` }))
      .execute();
    await trx.deleteFrom('paper_embeddings').where('paper_id', '=', doc.id).execute();
    if (parts.length) {
      await trx
        .insertInto('paper_embeddings')
        .values(parts.map((part, chunk) => ({ paper_id: doc.id, chunk, lang: part.lang, part: part.part, embedding: Array.from(vectors[chunk]!) })))
        .execute();
    }
  });
}

/** Words worth a vector: 3+ letters in English (2+ in Bangla). */
const embeddable = (word: string) => [...word].length >= (scriptOf(word) === 'bn' ? 2 : 3) && word.length <= 64;

/** Embeds the collection's words that have no vector for this model yet, and forgets words it no longer uses. */
export async function embedTerms(embedder: Embedder, log: Logger, limit = TERM_BATCH): Promise<number> {
  const words = [...collectionWords(await loadDocuments()).entries()].filter(([word]) => embeddable(word));
  const wanted = new Set(words.map(([word]) => word));
  const stored = await db.selectFrom('search_terms').select(['term', 'model']).execute();
  const current = new Set(stored.filter((s) => s.model === embedder.model).map((s) => s.term));
  const gone = stored.filter((s) => !wanted.has(s.term)).map((s) => s.term);
  if (gone.length) await db.deleteFrom('search_terms').where('term', 'in', gone).execute();

  // Most used first, so the useful words are ready soonest.
  const missing = words
    .filter(([word]) => !current.has(word))
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
  if (missing.length === 0) return 0;
  const vectors = await embedder.embed(missing, 'query');
  await db
    .insertInto('search_terms')
    .values(missing.map((term, i) => ({ term, model: embedder.model, embedding: Array.from(vectors[i]!) })))
    .onConflict((oc) => oc.column('term').doUpdateSet((eb) => ({ model: eb.ref('excluded.model'), embedding: eb.ref('excluded.embedding'), created_at: sql`now()` })))
    .execute();
  log.info({ words: missing.length }, 'Embedded search words');
  return missing.length;
}
