import { buildApp } from './app';
import { env } from './config/env';
import { db } from './db';
import { warmUpPaperSearch } from './modules/search/papers/paper-search';

const app = await buildApp();

async function shutdown(signal: string) {
  app.log.info(`${signal} received, shutting down`);
  await app.close();
  await db.destroy();
  process.exit(0);
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

try {
  await app.listen({ host: env.HOST, port: env.PORT });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}

/** Errors meaning the database isn't up yet (starting, recovering, or not listening), not that something is broken. */
const DB_NOT_READY = new Set(['57P03', 'ECONNREFUSED', 'ECONNRESET']);
const WARM_UP_RETRY_MS = 5_000;
const WARM_UP_ATTEMPTS = 60;

// Paper search: load the embedding model and the index now, so the first search doesn't wait.
// Search works without them (full text alone) if this fails. If the database is still starting
// (API booted alongside it, or it is recovering from a crash), wait for it rather than give up.
async function warmUp(attempt = 1): Promise<void> {
  try {
    await warmUpPaperSearch();
  } catch (error) {
    const code = (error as { code?: string }).code;
    if (code && DB_NOT_READY.has(code) && attempt < WARM_UP_ATTEMPTS) {
      if (attempt === 1) app.log.info('Database not ready yet; paper search warm-up will retry');
      await new Promise((resolve) => setTimeout(resolve, WARM_UP_RETRY_MS).unref());
      return warmUp(attempt + 1);
    }
    app.log.warn({ err: error }, 'Paper search warm-up failed; searching on full text until the model loads');
  }
}

void warmUp();
