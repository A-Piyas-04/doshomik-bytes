// Adds the demo Learn content (videos, interactive and diagram lessons, the courses that use
// them, and the practice question bank with course and concept exams) to an existing development database, or refreshes it after `pnpm demo:generate` or an
// edit in demo/artifacts. `pnpm db:seed` does the same on a fresh database.
// Usage: pnpm db:seed-demo   (after pnpm db:seed; never in production)

import { db } from '../db';
import { seedDemoContent } from './demo-content';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo content is for development only.');
  const admin = await db.selectFrom('users').select('id').where('role', '=', 'admin').orderBy('id').executeTakeFirst();
  if (!admin) throw new Error('No admin account yet. Run "pnpm db:seed" first.');

  const result = await db.transaction().execute((trx) => seedDemoContent(trx, admin.id));
  if (result.videos + result.lessons + result.courses + result.reels + result.questions + result.exams === 0) console.log('Demo content is already up to date.');
  else {
    console.log(
      `Demo content: ${result.videos} videos, ${result.lessons} lessons and topics, ${result.courses} courses, ${result.reels} reels, ${result.questions} questions and ${result.exams} exams added or refreshed.`,
    );
  }
}

try {
  await main();
} finally {
  await db.destroy();
}
