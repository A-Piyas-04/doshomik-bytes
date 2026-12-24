// Brings an existing development database up to date with the content in the repo (sync-content.ts):
// the demo Learn content after `pnpm demo:generate` or an edit in demo/artifacts, the paper library
// and its videos, and the demo paper figures after `pnpm demo:figures`. `pnpm db:seed` does the same,
// and also sets up a fresh database.
// Usage: pnpm db:seed-demo   (after pnpm db:seed; never in production)

import { db } from '../db';
import { syncContent } from './sync-content';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Demo content is for development only.');
  const admin = await db.selectFrom('users').select('id').where('role', '=', 'admin').orderBy('id').executeTakeFirst();
  if (!admin) throw new Error('No admin account yet. Run "pnpm db:seed" first.');
  await syncContent(admin.id, { demo: true });
}

try {
  await main();
} finally {
  await db.destroy();
}
