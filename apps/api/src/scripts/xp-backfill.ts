import { sql } from 'kysely';
import { db } from '../db';
import { backfillXp } from '../modules/xp/xp.backfill';

// pnpm db:xp-backfill: pays the XP that activity from before migration 008 would have earned (see
// backfillXp). Safe to run again; it never pays twice and sends no notifications.

try {
  await db.transaction().execute((trx) => backfillXp(trx));
  const { users, total } = await db
    .selectFrom('user_xp')
    .select([sql<number>`count(*)::int`.as('users'), sql<number>`coalesce(sum(total_xp), 0)::int`.as('total')])
    .executeTakeFirstOrThrow();
  console.log(`XP backfilled: ${users} users hold ${total} XP in all.`);
} finally {
  await db.destroy();
}
