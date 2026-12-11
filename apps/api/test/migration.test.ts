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
    // Every rule but the ones later migrations add (011: course_exam.passed; 014: chapter_quiz.passed).
    expect((await rows<{ code: string }>('SELECT code FROM xp_rules ORDER BY id')).map((r) => r.code)).toEqual(
      XP_RULE_CODES.filter((code) => code !== 'course_exam.passed' && code !== 'chapter_quiz.passed'),
    );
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

describe('migration 011', () => {
  it('adds course exams, pass marks and deadlines, judges finished runs, and rolls back', { timeout: 60_000 }, async () => {
    await downToBefore(11);
    await client.query(`
      INSERT INTO courses (title, status) VALUES ('Migration 11 course', 'published');
      INSERT INTO quizzes (title, status) VALUES ('Migration 11 quiz', 'published');
      INSERT INTO quiz_attempts (user_id, quiz_id, finished_at, question_count, answered_count, correct_count)
        SELECT 1, id, now(), 3, 3, 2 FROM quizzes WHERE title = 'Migration 11 quiz';
      INSERT INTO quiz_attempts (user_id, quiz_id, finished_at, question_count, answered_count, correct_count)
        SELECT 1, id, now(), 3, 3, 3 FROM quizzes WHERE title = 'Migration 11 quiz';
      INSERT INTO quiz_attempts (user_id, quiz_id) SELECT 1, id FROM quizzes WHERE title = 'Migration 11 quiz';
    `);
    await migrate('up', 1);

    // Finished runs are judged against the default 70%; the open one stays undecided.
    expect(
      await rows(`SELECT a.correct_count, a.passed FROM quiz_attempts a JOIN quizzes q ON q.id = a.quiz_id
        WHERE q.title = 'Migration 11 quiz' ORDER BY a.id`),
    ).toEqual([
      { correct_count: 2, passed: false },
      { correct_count: 3, passed: true },
      { correct_count: null, passed: null },
    ]);
    expect(await rows(`SELECT course_id, pass_percent, time_limit_seconds FROM quizzes WHERE title = 'Migration 11 quiz'`)).toEqual([
      { course_id: null, pass_percent: 70, time_limit_seconds: null },
    ]);
    expect(await rows(`SELECT xp FROM xp_rules WHERE code = 'course_exam.passed'`)).toEqual([{ xp: 40 }]);

    // One live exam per course; an archived one doesn't count.
    const exam = (title: string) => `INSERT INTO quizzes (title, course_id, status, time_limit_seconds)
      SELECT '${title}', id, 'published', 600 FROM courses WHERE title = 'Migration 11 course'`;
    await client.query(exam('Migration 11 exam'));
    await expect(client.query(exam('Second exam'))).rejects.toThrow(/quizzes_one_exam_per_course/);
    await client.query(`UPDATE quizzes SET status = 'archived' WHERE title = 'Migration 11 exam'`);
    await client.query(exam('Migration 11 exam, again'));

    // Pass marks and limits stay in range; a result needs its verdict; a deadline comes after the start.
    await expect(client.query(`UPDATE quizzes SET pass_percent = 0 WHERE title = 'Migration 11 quiz'`)).rejects.toThrow(/quizzes_pass_percent_range/);
    await expect(client.query(`UPDATE quizzes SET time_limit_seconds = 30 WHERE title = 'Migration 11 quiz'`)).rejects.toThrow(/quizzes_time_limit_range/);
    await expect(
      client.query(`UPDATE quiz_attempts SET finished_at = now(), question_count = 3, answered_count = 0, correct_count = 0 WHERE passed IS NULL`),
    ).rejects.toThrow(/quiz_attempts_passed_set/);
    await expect(client.query(`UPDATE quiz_attempts SET deadline_at = created_at - interval '1 minute' WHERE passed IS NULL`)).rejects.toThrow(
      /quiz_attempts_deadline_after_start/,
    );

    // XP paid for a pass, to be taken back on the way down.
    await client.query(`
      INSERT INTO user_xp (user_id, total_xp) VALUES (1, 100) ON CONFLICT (user_id) DO UPDATE SET total_xp = 100;
      INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key)
        SELECT 1, id, 40, 'quiz:999' FROM xp_rules WHERE code = 'course_exam.passed';
    `);

    // Only 011 is applied past 010 here (later migrations were stepped down above), so undo just it.
    await migrate('down', 1);
    expect(await rows(`SELECT title FROM quizzes WHERE title LIKE 'Migration 11 %' ORDER BY title`)).toEqual([{ title: 'Migration 11 quiz' }]);
    expect(await rows(`SELECT count(*)::int AS n FROM quiz_attempts`)).toEqual([{ n: 3 }]);
    expect(await rows(`SELECT code FROM xp_rules WHERE code = 'course_exam.passed'`)).toEqual([]);
    expect(await rows(`SELECT total_xp FROM user_xp WHERE user_id = 1`)).toEqual([{ total_xp: 60 }]);
    expect(
      await rows(`SELECT column_name FROM information_schema.columns
        WHERE (table_name = 'quizzes' AND column_name IN ('course_id', 'pass_percent', 'time_limit_seconds'))
           OR (table_name = 'quiz_attempts' AND column_name IN ('deadline_at', 'passed'))`),
    ).toEqual([]);
    await migrate('up');
  });
});

describe('migration 012', () => {
  it('adds board learn items with their page, and rolls them back into diagrams', { timeout: 60_000 }, async () => {
    await downToBefore(12);
    // A media link passes the other two checks, so the kind is what refuses it.
    await expect(client.query(`INSERT INTO learn_items (title, kind, media_url) VALUES ('Too early', 'board', 'https://example.com/x.mp4')`)).rejects.toThrow(
      /learn_items_kind_check/,
    );
    await migrate('up', 1);

    await client.query(`INSERT INTO learn_items (title, kind, html) VALUES ('Migration 12 board', 'board', '<p>worked</p>')`);
    await expect(client.query(`INSERT INTO learn_items (title, kind) VALUES ('No sheet', 'board')`)).rejects.toThrow(/learn_items_html_check/);
    // A note becomes a board in place: kind and page change together.
    await client.query(`INSERT INTO learn_items (title, kind, body) VALUES ('Migration 12 note', 'text', 'plain words')`);
    await expect(client.query(`UPDATE learn_items SET kind = 'board' WHERE title = 'Migration 12 note'`)).rejects.toThrow(/learn_items_html_check/);
    await client.query(`UPDATE learn_items SET kind = 'board', html = '<p>sheet</p>' WHERE title = 'Migration 12 note'`);

    // Only 012 is applied past 011 here, so undo just it: boards keep their page as diagrams.
    await migrate('down', 1);
    expect(await rows(`SELECT title, kind, html FROM learn_items WHERE title LIKE 'Migration 12 %' ORDER BY title`)).toEqual([
      { title: 'Migration 12 board', kind: 'diagram', html: '<p>worked</p>' },
      { title: 'Migration 12 note', kind: 'diagram', html: '<p>sheet</p>' },
    ]);
    await expect(client.query(`INSERT INTO learn_items (title, kind, media_url) VALUES ('Gone again', 'board', 'https://example.com/x.mp4')`)).rejects.toThrow(
      /learn_items_kind_check/,
    );
    await migrate('up');
  });
});

describe('migration 013', () => {
  const WIDE = `SELECT paper_id, lang, source, question, extra_questions, problem, key_idea, data_source, method_steps, findings,
                       evaluation, figures, takeaway, limitations, glossary FROM paper_cards ORDER BY paper_id, lang`;

  it('moves card text into section rows, archives what retired, and rolls back intact', { timeout: 60_000 }, async () => {
    await downToBefore(13);
    await client.query(`
      UPDATE paper_cards SET takeaway = 'Remember this', glossary = '[{"term":"Bias","definition":"Offset"}]', problem = '  Hard  ',
                             method_steps = '{"a","","b"}'
      WHERE paper_id = 1 AND lang = 'en';
    `);
    const before = await rows(WIDE);
    await migrate('up', 1);

    expect(await rows(`SELECT key, position, shape FROM summary_sections ORDER BY position`)).toHaveLength(11);
    expect(await rows(`SELECT section, position, body FROM paper_card_entries WHERE paper_id = 1 AND lang = 'en' ORDER BY section, position`)).toEqual([
      { section: 'data', position: 1, body: 'ImageNet' },
      { section: 'evaluation', position: 1, body: 'Top-1 error' },
      { section: 'findings', position: 1, body: 'Good results' },
      { section: 'key_idea', position: 1, body: 'New idea' },
      { section: 'limitations', position: 1, body: 'Small data' },
      { section: 'method', position: 1, body: 'a' },
      { section: 'method', position: 2, body: 'b' }, // blanks skipped, positions stay dense
      { section: 'problem', position: 1, body: 'Hard' },
      { section: 'questions', position: 1, body: 'First question' },
      { section: 'questions', position: 2, body: 'Second question' },
    ]);
    expect(await rows(`SELECT body FROM paper_card_entries WHERE paper_id = 2 AND lang = 'en' AND section = 'questions' ORDER BY position`)).toEqual([
      { body: 'Edited question' }, { body: 'Q2' }, { body: 'Q3' },
    ]);
    expect(await rows(`SELECT entity_id, changes FROM audit_log WHERE action = 'paper.card_migration' ORDER BY entity_id`)).toEqual([
      {
        entity_id: '1',
        changes: {
          lang: 'en', takeaway: 'Remember this', glossary: [{ term: 'Bias', definition: 'Offset' }],
          figures: [{ url: 'https://e.com/f.png', caption: 'Figure 1' }],
        },
      },
    ]);
    expect(await rows(`SELECT column_name FROM information_schema.columns WHERE table_name = 'paper_cards' ORDER BY column_name`)).toEqual(
      ['created_at', 'lang', 'paper_id', 'source', 'updated_at', 'updated_by'].map((column_name) => ({ column_name })),
    );

    // Search reads the section rows.
    const search = async (q: string) =>
      (await rows<{ id: string }>(`SELECT id FROM papers WHERE search_vector @@ (websearch_to_tsquery('english', '${q}') || websearch_to_tsquery('bangla', '${q}')) ORDER BY id`)).map((r) => r.id);
    expect(await search('Second')).toEqual(['1']);
    expect(await search('ধারণা')).toEqual(['2']);

    // The database refuses unknown sections, untrimmed text and gaps in the card key.
    await expect(client.query(`INSERT INTO paper_card_entries VALUES (1, 'en', 'takeaway', 1, 'x')`)).rejects.toThrow(/summary_sections|foreign key/);
    await expect(client.query(`INSERT INTO paper_card_entries VALUES (1, 'en', 'research_gap', 1, ' x')`)).rejects.toThrow(/check/);
    await expect(client.query(`INSERT INTO paper_card_entries VALUES (4, 'en', 'research_gap', 1, 'x')`)).rejects.toThrow(/foreign key/);

    // Down restores the wide card exactly (the problem text comes back trimmed, blanks in lists dropped).
    await migrate('down', 1);
    const expected = before.map((card) =>
      card.paper_id === '1' && card.lang === 'en' ? { ...card, problem: 'Hard', method_steps: ['a', 'b'] } : card,
    );
    expect(await rows(WIDE)).toEqual(expected);
    expect(await rows(`SELECT count(*)::int AS n FROM audit_log WHERE action = 'paper.card_migration'`)).toEqual([{ n: 0 }]);
    expect(await rows(`SELECT to_regclass('paper_card_entries') AS t`)).toEqual([{ t: null }]);
    await migrate('up');
  });
});

describe('migration 014', () => {
  it('stores each quiz\'s kind, adds chapter quizzes one per chapter, and rolls back without them', { timeout: 60_000 }, async () => {
    await downToBefore(14);
    await client.query(`
      INSERT INTO courses (title, status) VALUES ('Migration 14 course', 'published');
      INSERT INTO topics (name, slug) VALUES ('Migration 14 topic', 'migration-14-topic'), ('Migration 14 other', 'migration-14-other');
      INSERT INTO quizzes (title, status) VALUES ('Migration 14 concept', 'published');
      INSERT INTO quizzes (title, course_id, status) SELECT 'Migration 14 exam', id, 'published' FROM courses WHERE title = 'Migration 14 course';
    `);
    await migrate('up', 1);

    // Existing quizzes get their kind from their course.
    expect(await rows(`SELECT title, kind FROM quizzes WHERE title LIKE 'Migration 14 %' ORDER BY title`)).toEqual([
      { title: 'Migration 14 concept', kind: 'concept' },
      { title: 'Migration 14 exam', kind: 'course' },
    ]);
    expect(await rows(`SELECT xp FROM xp_rules WHERE code = 'chapter_quiz.passed'`)).toEqual([{ xp: 10 }]);

    const chapter = (title: string, topic: string) => `INSERT INTO quizzes (title, kind, course_id, topic_id, status)
      SELECT '${title}', 'chapter', c.id, t.id, 'published' FROM courses c, topics t
      WHERE c.title = 'Migration 14 course' AND t.slug = '${topic}'`;
    await client.query(chapter('Migration 14 chapter', 'migration-14-topic'));
    await client.query(chapter('Migration 14 chapter 2', 'migration-14-other'));
    // One live quiz per chapter, an archived one not counting; the exam is still one per course.
    await expect(client.query(chapter('Second chapter quiz', 'migration-14-topic'))).rejects.toThrow(/quizzes_one_quiz_per_chapter/);
    await client.query(`UPDATE quizzes SET status = 'archived' WHERE title = 'Migration 14 chapter'`);
    await client.query(chapter('Migration 14 chapter, again', 'migration-14-topic'));
    await expect(
      client.query(`INSERT INTO quizzes (title, kind, course_id, status) SELECT 'Second exam', 'course', id, 'published' FROM courses WHERE title = 'Migration 14 course'`),
    ).rejects.toThrow(/quizzes_one_exam_per_course/);

    // The kind must fit the targets: a concept quiz has no course, an exam no topic, a chapter quiz a course.
    await expect(client.query(`UPDATE quizzes SET kind = 'mock' WHERE title = 'Migration 14 concept'`)).rejects.toThrow(/quizzes_kind_check/);
    await expect(
      client.query(`UPDATE quizzes SET course_id = (SELECT id FROM courses WHERE title = 'Migration 14 course') WHERE title = 'Migration 14 concept'`),
    ).rejects.toThrow(/quizzes_kind_course/);
    await expect(
      client.query(`UPDATE quizzes SET topic_id = (SELECT id FROM topics WHERE slug = 'migration-14-topic') WHERE title = 'Migration 14 exam'`),
    ).rejects.toThrow(/quizzes_exam_no_topic/);
    await expect(client.query(`UPDATE quizzes SET course_id = NULL WHERE title = 'Migration 14 chapter 2'`)).rejects.toThrow(/quizzes_kind_course/);

    // Deleting a chapter's concept leaves its quiz a chapter quiz (without a chapter), never a second exam.
    await client.query(`DELETE FROM topics WHERE slug = 'migration-14-other'`);
    expect(await rows(`SELECT kind, topic_id FROM quizzes WHERE title = 'Migration 14 chapter 2'`)).toEqual([{ kind: 'chapter', topic_id: null }]);

    // XP paid for a pass, to be taken back on the way down.
    await client.query(`
      INSERT INTO user_xp (user_id, total_xp) VALUES (1, 100) ON CONFLICT (user_id) DO UPDATE SET total_xp = 100;
      INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key)
        SELECT 1, id, 10, 'quiz:999' FROM xp_rules WHERE code = 'chapter_quiz.passed';
    `);

    await migrate('down', 1);
    expect(await rows(`SELECT title FROM quizzes WHERE title LIKE 'Migration 14 %' ORDER BY title`)).toEqual([
      { title: 'Migration 14 concept' },
      { title: 'Migration 14 exam' },
    ]);
    expect(await rows(`SELECT code FROM xp_rules WHERE code = 'chapter_quiz.passed'`)).toEqual([]);
    expect(await rows(`SELECT total_xp FROM user_xp WHERE user_id = 1`)).toEqual([{ total_xp: 90 }]);
    expect(await rows(`SELECT column_name FROM information_schema.columns WHERE table_name = 'quizzes' AND column_name = 'kind'`)).toEqual([]);
    // The exam index is back to its 011 shape.
    await expect(
      client.query(`INSERT INTO quizzes (title, course_id, status) SELECT 'Second exam', id, 'published' FROM courses WHERE title = 'Migration 14 course'`),
    ).rejects.toThrow(/quizzes_one_exam_per_course/);
    await migrate('up');
  });
});
