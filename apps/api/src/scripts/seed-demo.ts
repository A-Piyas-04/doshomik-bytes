// Adds the demo Learn content (videos, interactive and diagram lessons, the courses that use
// them, and the practice question bank with course and concept exams) to an existing development database, or refreshes it after `pnpm demo:generate` or an
// edit in demo/artifacts, the paper library (paper-library.ts), and the demo paper figures (demo/figures) after `pnpm demo:figures`. `pnpm db:seed` does the same on a fresh database.
// Usage: pnpm db:seed-demo   (after pnpm db:seed; never in production)

import { db } from '../db';
import { seedDemoContent } from './demo-content';
import { seedDemoFigures } from './demo-figures';
import { seedPaperExplainers } from './paper-explainers';
import { syncPaperLibrary } from './paper-library';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo content is for development only.');
  const admin = await db.selectFrom('users').select('id').where('role', '=', 'admin').orderBy('id').executeTakeFirst();
  if (!admin) throw new Error('No admin account yet. Run "pnpm db:seed" first.');

  const result = await db.transaction().execute((trx) => seedDemoContent(trx, admin.id));
  if (result.videos + result.lessons + result.courses + result.reels + result.questions + result.exams + result.chapterQuizzes === 0) console.log('Demo content is already up to date.');
  else {
    console.log(
      `Demo content: ${result.videos} videos, ${result.lessons} lessons and topics, ${result.courses} courses, ${result.reels} reels, ${result.questions} questions, ${result.exams} exams and ${result.chapterQuizzes} chapter quizzes added or refreshed.`,
    );
  }
  const library = await db.transaction().execute((trx) => syncPaperLibrary(trx, admin.id, { roadmaps: true }));
  const libraryChanges = Object.entries(library).filter(([, count]) => count > 0);
  console.log(libraryChanges.length ? `Paper library: ${libraryChanges.map(([what, count]) => `${count} ${what}`).join(', ')}.` : 'The paper library is already up to date.');
  const figures = await db.transaction().execute((trx) => seedDemoFigures(trx, admin.id));
  console.log(figures.figures === 0 ? 'Demo paper figures are already up to date.' : `Demo papers: ${figures.figures} figures added or refreshed.`);
  const explainers = await db.transaction().execute((trx) => seedPaperExplainers(trx, admin.id));
  console.log(explainers.videos === 0 ? 'Paper explainer videos are already up to date.' : `Paper explainers: ${explainers.videos} added or refreshed.`);
  if (explainers.removed) console.log(`Paper section videos no longer in the manifest: ${explainers.removed} removed.`);
  if (explainers.skipped.length) console.warn(`Paper videos skipped: ${explainers.skipped.join('; ')}.`);
}

try {
  await main();
} finally {
  await db.destroy();
}
