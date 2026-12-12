/**
 * Paper search's model and vectors, by hand.
 *
 *   pnpm search:model   download the embedding model into SEARCH_MODEL_DIR (run at deploy time,
 *                       so production can set SEARCH_MODEL_DOWNLOAD=false)
 *   pnpm search:index   embed every paper and word that needs it now, instead of waiting for the
 *                       worker (after a seed, an import, or a model change)
 *
 * The worker does the same work continuously (`pnpm worker`); both are safe to run at any time.
 */
import pino from 'pino';
import { env } from '../config/env';
import { db } from '../db';
import { providers } from '../providers';
import { embedDuePapers, embedTerms } from '../worker/search';

const log = pino({ name: 'search-index' });
const command = process.argv[2] ?? 'index';
const embedder = providers.embedder;

if (!embedder) {
  log.error('SEARCH_SEMANTIC_ENABLED is off: nothing to do');
  process.exit(1);
}

const started = Date.now();
await embedder.load?.();
log.info({ model: embedder.model, dir: env.SEARCH_MODEL_DIR, ms: Date.now() - started }, 'Model ready');

if (command === 'index') {
  let papers = 0;
  for (let batch = await embedDuePapers(embedder, log, 32); batch > 0; batch = await embedDuePapers(embedder, log, 32)) papers += batch;
  let words = 0;
  for (let batch = await embedTerms(embedder, log, 512); batch > 0; batch = await embedTerms(embedder, log, 512)) words += batch;
  log.info({ papers, words, ms: Date.now() - started }, 'Search vectors up to date');
}

await db.destroy();
