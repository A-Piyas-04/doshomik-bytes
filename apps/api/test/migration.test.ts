import { XP_RULE_CODES } from '@doshomik/shared';
import { readdirSync } from 'node:fs';
import { runner } from 'node-pg-migrate';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_ENV } from './env';

// Migration 006 on a database of its own: migrated to 005, filled with data in the old shape,
// then moved forward and back. The other test files use doshomik_test, migrated by global-setup.

const url = new URL(TEST_ENV.DATABASE_URL);
const databaseName = `${url.pathname.slice(1)}_migration`;
const databaseUrl = Object.assign(new URL(url), { pathname: `/${databaseName}` }).toString();
const adminUrl = Object.assign(new URL(url), { pathname: '/postgres' }).toString();
const client = new pg.Client({ connectionString: databaseUrl });

const MIGRATIONS_BEFORE_006 = 6;
const migrate = (direction: 'up' | 'down', count?: number) =>
  runner({ databaseUrl, dir: 'migrations', direction, count, migrationsTable: 'pgmigrations', log: () => {} });
/** Every migration file. `downToBefore(8)` undoes `…008` and everything after it, however many follow. */
const MIGRATION_COUNT = readdirSync('migrations').filter((file) => file.endsWith('.sql')).length;
const downToBefore = (index: number) => migrate('down', MIGRATION_COUNT - index);
const rows = async <T = Record<string, unknown>>(query: string) => (await client.query(query)).rows as T[];

async function recreateDatabase(drop: boolean) {
  const admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    if (!drop) await admin.query(`CREATE DATABASE "${databaseName}"`);
  } finally {
    await admin.end();
  }
}

beforeAll(async () => {
  await recreateDatabase(false);
  await migrate('up', MIGRATIONS_BEFORE_006);
  await client.connect();
  // Paper 1: card nobody edited (migration 005's copy) while the summary moved on → the summary wins.
  // Paper 2: card a staff member edited → the card wins; the summary's extra questions are kept.
  // Paper 3: summary and a Bangla card only → an English card is made, the Bangla one is untouched.
  // Paper 4: no summary, only ids and sync state.
  await client.query(`
    INSERT INTO users (email, username) VALUES ('a@example.com', 'ann'), ('b@example.com', 'ben');
    INSERT INTO fields (name, slug) VALUES ('ML', 'ml');
    INSERT INTO papers (field_id, title, paper_url, status, research_questions, main_idea, data_source, method_steps, results,
                        figures, limitations, evaluation, doi, arxiv_id, citation_count, hf_upvotes, trend_rank, synced_at, tldr)
    VALUES (1, 'Paper one', 'https://e.com/1', 'published', '{"First question","Second question"}', 'New idea', 'ImageNet', '{"a","b"}',
            'Good results', '[{"url":"https://e.com/f.png","caption":"Figure 1"}]', 'Small data', 'Top-1 error',
            '10.1000/one', '1111.00001', 10, 3, 2, now(), 'Short');
    INSERT INTO paper_cards (paper_id, lang, question, key_idea, method_steps, findings, limitations)
    VALUES (1, 'en', 'First question', 'Old idea', '{"a","b"}', 'Good results', 'Small data');
    INSERT INTO papers (field_id, title, paper_url, status, research_questions, main_idea, method_steps, arxiv_id, citation_count, trend_rank)
    VALUES (1, 'Paper two', 'https://e.com/2', 'published', '{"Q1","Q2","Q3"}', 'Summary idea', '{"old"}', '2222.00002', 99, 1);
    INSERT INTO paper_cards (paper_id, lang, question, key_idea, method_steps, findings, updated_by)
    VALUES (2, 'en', 'Edited question', 'Card idea', '{"new 1","new 2"}', 'Card findings', 1);
    INSERT INTO paper_cards (paper_id, lang, question, key_idea) VALUES (2, 'bn', 'প্রশ্ন', 'ধারণা');
    INSERT INTO papers (field_id, title, paper_url, research_questions, main_idea, evaluation)
    VALUES (1, 'Paper three', 'https://e.com/3', '{"Only question"}', 'Third idea', 'Third evaluation');
    INSERT INTO paper_cards (paper_id, lang, question) VALUES (3, 'bn', 'বাংলা প্রশ্ন');
    INSERT INTO papers (field_id, title, paper_url, status, s2_id, openalex_id, sync_error, synced_at)
    VALUES (1, 'Paper four', 'https://e.com/4', 'published', 's2-four', 'W4', 'Timed out', now());
    SELECT refresh_paper_search(id) FROM papers;
    INSERT INTO blocks (blocker_id, blocked_id) VALUES (1, 2);
  `);
}, 60_000);

afterAll(async () => {
  await client.end();
  await recreateDatabase(true);
}, 60_000);

describe('migration 006', () => {
  it('moves paper data to the companions and the cards, keeping ids and losing nothing', { timeout: 60_000 }, async () => {
    const before = await rows('SELECT id, public_id FROM papers ORDER BY id');
    await migrate('up', 1); // 006 only; later migrations have their own tests below

    expect(await rows('SELECT id, public_id FROM papers ORDER BY id')).toEqual(before);
    const tables = await rows<{ n: number }>(`SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'pgmigrations'`);
    expect(tables[0]!.n).toBe(42);
    const paperColumns = await rows<{ column_name: string }>(`SELECT column_name FROM information_schema.columns WHERE table_name = 'papers' ORDER BY column_name`);
    expect(paperColumns.map((c) => c.column_name)).toEqual(
      ['abstract', 'authors', 'code_url', 'created_at', 'created_by', 'field_id', 'id', 'paper_url', 'pdf_url', 'public_id', 'published_at',
        'published_on', 'search_vector', 'status', 'title', 'updated_at', 'updated_by', 'venue', 'year'],
    );

    expect(await rows('SELECT paper_id, doi, arxiv_id, openalex_id, s2_id, tldr FROM paper_metadata ORDER BY paper_id')).toEqual([
      { paper_id: '1', doi: '10.1000/one', arxiv_id: '1111.00001', openalex_id: null, s2_id: null, tldr: 'Short' },
      { paper_id: '2', doi: null, arxiv_id: '2222.00002', openalex_id: null, s2_id: null, tldr: null },
      { paper_id: '3', doi: null, arxiv_id: null, openalex_id: null, s2_id: null, tldr: null },
      { paper_id: '4', doi: null, arxiv_id: null, openalex_id: 'W4', s2_id: 's2-four', tldr: null },
    ]);
    expect(await rows('SELECT paper_id, citation_count, hf_upvotes, trend_rank FROM paper_metrics ORDER BY paper_id')).toEqual([
      { paper_id: '1', citation_count: 10, hf_upvotes: 3, trend_rank: 2 },
      { paper_id: '2', citation_count: 99, hf_upvotes: null, trend_rank: 1 },
      { paper_id: '3', citation_count: null, hf_upvotes: null, trend_rank: null },
      { paper_id: '4', citation_count: null, hf_upvotes: null, trend_rank: null },
    ]);
    expect(await rows('SELECT paper_id, synced_at IS NOT NULL AS synced, sync_error FROM paper_sync ORDER BY paper_id')).toEqual([
      { paper_id: '1', synced: true, sync_error: null },
      { paper_id: '2', synced: false, sync_error: null },
      { paper_id: '3', synced: false, sync_error: null },
      { paper_id: '4', synced: true, sync_error: 'Timed out' },
    ]);

    const cards = await rows(`SELECT paper_id, lang, question, extra_questions, key_idea, data_source, method_steps, findings,
                                     figures, limitations, evaluation FROM paper_cards ORDER BY paper_id, lang`);
    expect(cards).toEqual([
      {
        paper_id: '1', lang: 'en', question: 'First question', extra_questions: ['Second question'], key_idea: 'New idea',
        data_source: 'ImageNet', method_steps: ['a', 'b'], findings: 'Good results',
        figures: [{ url: 'https://e.com/f.png', caption: 'Figure 1' }], limitations: 'Small data', evaluation: 'Top-1 error',
      },
      {
        paper_id: '2', lang: 'bn', question: 'প্রশ্ন', extra_questions: [], key_idea: 'ধারণা', data_source: null,
        method_steps: [], findings: null, figures: [], limitations: null, evaluation: null,
      },
      {
        paper_id: '2', lang: 'en', question: 'Edited question', extra_questions: ['Q2', 'Q3'], key_idea: 'Card idea', data_source: null,
        method_steps: ['new 1', 'new 2'], findings: 'Card findings', figures: [], limitations: null, evaluation: null,
      },
      {
        paper_id: '3', lang: 'bn', question: 'বাংলা প্রশ্ন', extra_questions: [], key_idea: null, data_source: null,
        method_steps: [], findings: null, figures: [], limitations: null, evaluation: null,
      },
      {
        paper_id: '3', lang: 'en', question: 'Only question', extra_questions: [], key_idea: 'Third idea', data_source: null,
        method_steps: [], findings: null, figures: [], limitations: null, evaluation: 'Third evaluation',
      },
    ]);

    // The text that lost a conflict is archived, never dropped.
    expect(await rows(`SELECT entity_id, changes FROM audit_log WHERE action = 'paper.summary_migration' ORDER BY entity_id`)).toEqual([
      { entity_id: '1', changes: { kept: 'summary', replaced: { key_idea: 'Old idea' } } },
      {
        entity_id: '2',
        changes: { kept: 'card', replaced: { question: 'Q1', research_questions: ['Q1', 'Q2', 'Q3'], key_idea: 'Summary idea', method_steps: ['old'] } },
      },
    ]);

    // Search documents were rebuilt from the cards, in both languages.
    const search = async (q: string) =>
      (await rows<{ id: string }>(`SELECT id FROM papers WHERE search_vector @@ (websearch_to_tsquery('english', '${q}') || websearch_to_tsquery('bangla', '${q}')) ORDER BY id`)).map((r) => r.id);
    expect(await search('Second')).toEqual(['1']); // an extra question
    expect(await search('Third idea')).toEqual(['3']);
    expect(await search('ধারণা')).toEqual(['2']);

    expect(await rows('SELECT is_active, updated_at = created_at AS same FROM blocks')).toEqual([{ is_active: true, same: true }]);
  });

  it('rolls back to the old shape', { timeout: 60_000 }, async () => {
    await client.query('UPDATE blocks SET is_active = false');
    await migrate('down', 1);

    expect(await rows('SELECT id, research_questions, main_idea, evaluation, doi, trend_rank, sync_error FROM papers ORDER BY id')).toEqual([
      { id: '1', research_questions: ['First question', 'Second question'], main_idea: 'New idea', evaluation: 'Top-1 error', doi: '10.1000/one', trend_rank: 2, sync_error: null },
      { id: '2', research_questions: ['Edited question', 'Q2', 'Q3'], main_idea: 'Card idea', evaluation: null, doi: null, trend_rank: 1, sync_error: null },
      { id: '3', research_questions: ['Only question'], main_idea: 'Third idea', evaluation: 'Third evaluation', doi: null, trend_rank: null, sync_error: null },
      { id: '4', research_questions: [], main_idea: null, evaluation: null, doi: null, trend_rank: null, sync_error: 'Timed out' },
    ]);
    expect(await rows(`SELECT to_regclass('paper_metadata') AS t`)).toEqual([{ t: null }]);
    expect(await rows('SELECT count(*)::int AS n FROM blocks')).toEqual([{ n: 0 }]); // inactive blocks did not exist before

    await migrate('up', 1);
    expect(await rows('SELECT count(*)::int AS n FROM paper_metadata')).toEqual([{ n: 4 }]);
  });
});

describe('migration 007', () => {
  it('files topics and courses under a learn area, and rolls back cleanly', { timeout: 60_000 }, async () => {
    await client.query(`INSERT INTO topics (name, slug) VALUES ('Migration 7 topic', 'migration-7-topic')`);
    await migrate('up', 1);

    const field = await rows<{ id: string }>(`INSERT INTO fields (name, slug) VALUES ('Migration 7 area', 'migration-7-area') RETURNING id`);
    await client.query(`UPDATE topics SET field_id = ${field[0]!.id} WHERE slug = 'migration-7-topic'`);
    await client.query(`INSERT INTO courses (title, field_id) VALUES ('Migration 7 course', ${field[0]!.id})`);
    // Deleting an area leaves its topics and courses in place, unfiled.
    await client.query(`DELETE FROM fields WHERE id = ${field[0]!.id}`);
    expect(await rows(`SELECT slug, field_id FROM topics WHERE slug = 'migration-7-topic'`)).toEqual([{ slug: 'migration-7-topic', field_id: null }]);
    expect(await rows(`SELECT title, field_id FROM courses WHERE title = 'Migration 7 course'`)).toEqual([{ title: 'Migration 7 course', field_id: null }]);

    await migrate('down', 1);
    expect(await rows(`SELECT column_name FROM information_schema.columns WHERE table_name IN ('topics', 'courses') AND column_name = 'field_id'`)).toEqual([]);
    expect(await rows(`SELECT slug FROM topics WHERE slug = 'migration-7-topic'`)).toEqual([{ slug: 'migration-7-topic' }]);
    await migrate('up');
  });
});

describe('migration 008', () => {
  it('adds XP, levels and aliases with their starting rows, and rolls back cleanly', { timeout: 60_000 }, async () => {
    await downToBefore(8);
    // The old shape: a notification and a practice answer.
    await client.query(`
      INSERT INTO notifications (user_id, actor_id, type) VALUES (1, 2, 'follow');
      INSERT INTO questions (topic_id, kind, prompt, answer, status)
        SELECT id, 'short', 'Two plus two?', '4', 'published' FROM topics WHERE slug = 'migration-7-topic';
      INSERT INTO question_attempts (user_id, question_id, answer, is_correct)
        SELECT 1, id, '4', true FROM questions WHERE prompt = 'Two plus two?';
    `);
    await migrate('up', 1);

    // The starting ladder and rules.
    expect(await rows('SELECT level FROM levels')).toHaveLength(13);
    expect(
      await rows('SELECT l.min_xp, t.name, t.name_bn FROM levels l JOIN titles t ON t.id = l.title_id WHERE l.level IN (0, 3) ORDER BY l.level'),
    ).toEqual([
      { min_xp: 0, name: 'Newcomer', name_bn: 'নবাগত' },
      { min_xp: 300, name: 'Explorer', name_bn: 'অন্বেষক' },
    ]);
    expect(await rows('SELECT count(*)::int AS n FROM levels a JOIN levels b ON b.level = a.level + 1 WHERE b.min_xp <= a.min_xp')).toEqual([{ n: 0 }]);
    expect((await rows<{ code: string }>('SELECT code FROM xp_rules ORDER BY id')).map((r) => r.code)).toEqual([...XP_RULE_CODES]);
    expect(await rows('SELECT quiz_attempt_id FROM question_attempts')).toEqual([{ quiz_attempt_id: null }]);

    // Each award happens once; a title_unlocked notification needs its alias.
    const award = `INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key)
      SELECT 1, id, 10, 'learn_item:1' FROM xp_rules WHERE code = 'learn_item.completed'`;
    await client.query(award);
    await expect(client.query(award)).rejects.toThrow(/xp_events_once/);
    await expect(client.query(`INSERT INTO notifications (user_id, actor_id, type) VALUES (1, 1, 'title_unlocked')`)).rejects.toThrow(
      /notifications_title_check/,
    );
    await client.query(`INSERT INTO notifications (user_id, actor_id, type, title_id) SELECT 1, 1, 'title_unlocked', id FROM titles WHERE slug = 'curious'`);

    // A quiz run takes each question once, and its result is all set or not at all.
    await client.query(`INSERT INTO quizzes (title, status) VALUES ('Migration 8 quiz', 'published')`);
    const [run] = await rows<{ id: string }>(`INSERT INTO quiz_attempts (user_id, quiz_id) SELECT 1, id FROM quizzes WHERE title = 'Migration 8 quiz' RETURNING id`);
    const answer = (correct: boolean) => `INSERT INTO question_attempts (user_id, question_id, is_correct, quiz_attempt_id)
      SELECT 1, id, ${correct}, ${run!.id} FROM questions WHERE prompt = 'Two plus two?'`;
    await client.query(answer(true));
    await expect(client.query(answer(false))).rejects.toThrow(/question_attempts_quiz_once/);
    await expect(client.query(`UPDATE quiz_attempts SET finished_at = now() WHERE id = ${run!.id}`)).rejects.toThrow(/quiz_attempts_result_set/);

    await migrate('down', 1);
    expect(await rows('SELECT type FROM notifications ORDER BY id')).toEqual([{ type: 'follow' }]);
    expect(await rows(`SELECT to_regclass('xp_events') AS a, to_regclass('titles') AS b, to_regclass('quiz_attempts') AS c`)).toEqual([
      { a: null, b: null, c: null },
    ]);
    expect(
      await rows(`SELECT column_name FROM information_schema.columns
        WHERE table_name IN ('question_attempts', 'notifications') AND column_name IN ('quiz_attempt_id', 'title_id')`),
    ).toEqual([]);
    expect(await rows('SELECT count(*)::int AS n FROM question_attempts')).toEqual([{ n: 2 }]); // answers outlive their run
    await migrate('up');
  });
});

describe('migration 009', () => {
  it('pays 1 XP for an outside course, and rolls back to 40', { timeout: 60_000 }, async () => {
    const xp = async () => (await rows<{ xp: number }>(`SELECT xp FROM xp_rules WHERE code = 'external_course.completed'`))[0]!.xp;
    expect(await xp()).toBe(1);
    await downToBefore(9);
    expect(await xp()).toBe(40);
    await migrate('up', 1);
    expect(await xp()).toBe(1);
    await migrate('up');
  });
});

describe('migration 010', () => {
  it('adds interactive and diagram learn items with their page, and rolls back without them', { timeout: 60_000 }, async () => {
    await client.query(`INSERT INTO learn_items (title, kind, html) VALUES ('Migration 10 playground', 'interactive', '<p>hi</p>')`);
    await client.query(`INSERT INTO learn_items (title, kind, html) VALUES ('Migration 10 flow', 'diagram', '<svg></svg>')`);
    await expect(client.query(`INSERT INTO learn_items (title, kind) VALUES ('No figure', 'diagram')`)).rejects.toThrow(/learn_items_html_check/);
    await expect(client.query(`INSERT INTO learn_items (title, kind) VALUES ('No page', 'interactive')`)).rejects.toThrow(/learn_items_html_check/);
    await expect(client.query(`INSERT INTO learn_items (title, kind, body, html) VALUES ('Page on a note', 'text', 'x', '<p>x</p>')`)).rejects.toThrow(
      /learn_items_html_check/,
    );

    await downToBefore(10);
    expect(await rows(`SELECT title FROM learn_items WHERE title LIKE 'Migration 10 %'`)).toEqual([]);
    expect(await rows(`SELECT column_name FROM information_schema.columns WHERE table_name = 'learn_items' AND column_name = 'html'`)).toEqual([]);
    await migrate('up');
  });
});
