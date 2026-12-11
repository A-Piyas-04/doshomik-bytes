import { runner } from 'node-pg-migrate';
import pg from 'pg';
import { TEST_ENV } from './env';

/**
 * Tables whose rows the migrations seed and the app needs (the level ladder, aliases and XP rules,
 * migration 008; the summary sections, migration 013), in insert order. Each test empties every table, so these are copied to the
 * `test_fixtures` schema once and put back before each test (helpers.ts).
 */
export const FIXTURE_TABLES = ['titles', 'levels', 'xp_rules', 'summary_sections'] as const;
/** Fixture tables keyed by something other than an identity column, so no sequence to reset. */
export const FIXTURES_WITHOUT_ID: readonly string[] = ['levels', 'summary_sections'];

/** Creates the test database if needed, wipes it, runs every migration and keeps the seeded rows aside. */
export default async function setup() {
  const url = new URL(TEST_ENV.DATABASE_URL);
  const databaseName = url.pathname.slice(1);

  const admin = new pg.Client({ connectionString: Object.assign(new URL(url), { pathname: '/postgres' }).toString() });
  await admin.connect();
  try {
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [databaseName]);
    if (!rowCount) await admin.query(`CREATE DATABASE "${databaseName}"`);
  } finally {
    await admin.end();
  }

  const client = new pg.Client({ connectionString: TEST_ENV.DATABASE_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS test_fixtures CASCADE;');
    await runner({
      databaseUrl: TEST_ENV.DATABASE_URL,
      dir: 'migrations',
      direction: 'up',
      migrationsTable: 'pgmigrations',
      log: () => {},
    });
    await client.query(
      ['CREATE SCHEMA test_fixtures', ...FIXTURE_TABLES.map((table) => `CREATE TABLE test_fixtures.${table} AS TABLE public.${table}`)].join(';'),
    );
  } finally {
    await client.end();
  }
}
