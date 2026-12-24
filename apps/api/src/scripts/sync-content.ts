// Brings the content that lives in the repo (the paper library and its videos and, outside
// production, the demo Learn content and paper figures) into the database, and reports what changed.
// Safe to repeat. `pnpm db:seed` and `pnpm db:seed-demo` both run it, so a new kind of content is
// added here once.

import { db } from '../db';
import { seedDemoContent } from './demo-content';
import { seedDemoFigures } from './demo-figures';
import { seedPaperExplainers } from './paper-explainers';
import { syncPaperLibrary } from './paper-library';

/** "Paper library: 2 cards, 1 edges." from the counts that aren't zero; nothing when all are. */
function report(what: string, counts: Record<string, number>): boolean {
  const changes = Object.entries(counts).filter(([, count]) => count > 0);
  if (changes.length) console.log(`${what}: ${changes.map(([name, count]) => `${count} ${name}`).join(', ')}.`);
  return changes.length > 0;
}

export async function syncContent(adminId: number, options: { demo: boolean }): Promise<void> {
  // Same ids as the app, cards as the library has them. Roadmaps are replaced only outside production.
  const library = await db.transaction().execute((trx) => syncPaperLibrary(trx, adminId, { roadmaps: options.demo }));
  let changed = report('Paper library', { ...library });

  // Our own explainer videos for paper pages: not demo material, so production gets them too.
  const { videos, removed, skipped } = await db.transaction().execute((trx) => seedPaperExplainers(trx, adminId));
  changed = report('Paper videos', { 'added or refreshed': videos, 'removed (no longer in the manifest)': removed }) || changed;
  if (skipped.length) console.warn(`Paper videos skipped: ${skipped.join('; ')}.`);

  if (options.demo) {
    const { chapterQuizzes, ...demo } = await db.transaction().execute((trx) => seedDemoContent(trx, adminId));
    changed = report('Demo content', { ...demo, 'chapter quizzes': chapterQuizzes }) || changed;
    const figures = await db.transaction().execute((trx) => seedDemoFigures(trx, adminId));
    changed = report('Demo paper figures', { ...figures }) || changed;
  }
  if (!changed) console.log('Content is already up to date.');
}
