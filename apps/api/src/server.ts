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

// Paper search: load the embedding model and the index now, so the first search doesn't wait.
// Search works without them (full text alone) if this fails.
warmUpPaperSearch().catch((error: unknown) => app.log.warn({ err: error }, 'Paper search warm-up failed; searching on full text until the model loads'));
