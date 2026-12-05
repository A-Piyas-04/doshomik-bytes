import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { call, createUser, useTestApp, type TestUser } from './helpers';

// The Practice tab's ways in (4 Dec 2026): mistakes and recently studied topics, a course's
// questions, a given list of questions, answer formats, the modes summary, the week in stats,
// concepts with counts, filtered history and the best run on the quiz list.

const ctx = useTestApp();

async function ok(user: TestUser, method: string, url: string, payload?: object) {
  const result = await call(ctx.app, user, method, url, payload);
  expect(result.status, `${method} ${url}: ${JSON.stringify(result.body)}`).toBeLessThan(300);
  return result.body;
}
const publish = (admin: TestUser, path: string) => ok(admin, 'PUT', `${path}/status`, { status: 'published' });

type Item = { id: string; prompt: string; topic: { slug: string } };
const ids = (body: { items: { id: string }[] }) => body.items.map((item) => item.id);
const slugs = (topics: { slug: string }[]) => topics.map((topic) => topic.slug);

/** Two learn areas and five topics; `unfiled` has no area and `empty` has no questions. */
async function setup() {
  const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
  const ali = await createUser(ctx.app, 'ali');
  const bob = await createUser(ctx.app, 'bob');
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Transformers' });
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Computer vision' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Attention', field: 'transformers' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Tokens', field: 'transformers' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Convolutions', field: 'computer-vision' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Unfiled' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Empty', field: 'transformers' });
  return { admin, ali, bob };
}

/** A question (short, answer "yes", published unless `draft`). */
async function question(admin: TestUser, topic: string, prompt: string, options: { answer?: string; mcq?: string[]; draft?: boolean } = {}) {
  const created = await ok(admin, 'POST', '/v1/admin/questions', {
    topic,
    kind: options.mcq ? 'mcq' : 'short',
    prompt,
    answer: options.answer ?? 'yes',
    explanation: `Because of ${topic}`,
    ...(options.mcq ? { options: options.mcq } : {}),
  });
  if (!options.draft) await publish(admin, `/v1/admin/questions/${created.id}`);
  return created.id as string;
}

async function lesson(admin: TestUser, topic: string, options: { draft?: boolean } = {}) {
  const item = await ok(admin, 'POST', '/v1/admin/learn-items', { topic, title: `Lesson on ${topic}`, kind: 'text', body: 'Body' });
  if (!options.draft) await publish(admin, `/v1/admin/learn-items/${item.id}`);
  return item.id as string;
}

async function course(admin: TestUser, itemIds: string[], options: { draft?: boolean } = {}) {
  const created = await ok(admin, 'POST', '/v1/admin/courses', { title: `Course ${itemIds.length}` });
  await ok(admin, 'PUT', `/v1/admin/courses/${created.id}/items`, { item_ids: itemIds });
  if (!options.draft) await publish(admin, `/v1/admin/courses/${created.id}`);
  return created.id as string;
}

const answer = (user: TestUser, questionId: string, text: string) => ok(user, 'POST', `/v1/practice/questions/${questionId}/answer`, { answer: text });

/** Moves all of the user's rows in `table` (completions, course progress or answers) `days` into the past. */
async function backdate(table: 'learn_item_completions' | 'course_progress' | 'question_attempts', username: string, days: number) {
  const column = table === 'learn_item_completions' ? 'completed_at' : table === 'course_progress' ? 'updated_at' : 'created_at';
  await sql`UPDATE ${sql.table(table)} SET ${sql.ref(column)} = ${sql.ref(column)} - make_interval(days => ${days})
    WHERE user_id = (SELECT id FROM users WHERE username = ${username})`.execute(db);
}

/** GET /me/practice/modes and the question lists it counts must agree. */
async function expectModesMatchQuestions(user: TestUser, field?: string) {
  const query = field ? `field=${field}` : '';
  const modes = await ok(user, 'GET', `/v1/me/practice/modes?${query}`);
  const recent = await ok(user, 'GET', `/v1/practice/questions?mode=recent&limit=50&${query}`);
  const mistakes = await ok(user, 'GET', `/v1/practice/questions?mode=mistakes&limit=50&${query}`);
  expect(modes.recent.question_count).toBe(recent.items.length);
  expect(modes.mistakes.question_count).toBe(mistakes.items.length);
  const recentTopics = new Set(slugs(modes.recent.topics));
  for (const item of recent.items as Item[]) expect(recentTopics.has(item.topic.slug)).toBe(true);
  return modes;
}

describe('mistakes mode', () => {
  it('serves the questions last answered wrong, newest wrong answer first, until put right', async () => {
    const { admin, ali, bob } = await setup();
    const q1 = await question(admin, 'attention', 'First?');
    const q2 = await question(admin, 'attention', 'Second?');
    const q3 = await question(admin, 'tokens', 'Third?');
    const q4 = await question(admin, 'convolutions', 'Fourth?');

    await answer(ali, q1, 'no');
    await answer(ali, q2, 'no');
    await answer(ali, q3, 'no');
    await answer(ali, q4, 'yes'); // right: never a mistake
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes'))).toEqual([q3, q2, q1]);

    await answer(ali, q3, 'yes'); // put right: drops out
    await answer(ali, q1, 'still no'); // wrong again: now the newest
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes'))).toEqual([q1, q2]);
    await answer(ali, q3, 'no'); // wrong after right: back in
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes'))).toEqual([q3, q1, q2]);

    // Combines with the other filters, and `limit` keeps the newest.
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes&topic=attention'))).toEqual([q1, q2]);
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes&field=computer-vision'))).toEqual([]);
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes&limit=1'))).toEqual([q3]);

    // An unpublished question leaves the list; another user's mistakes are their own.
    await ok(admin, 'PUT', `/v1/admin/questions/${q2}/status`, { status: 'archived' });
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=mistakes'))).toEqual([q3, q1]);
    expect(ids(await ok(bob, 'GET', '/v1/practice/questions?mode=mistakes'))).toEqual([]);

    expect((await expectModesMatchQuestions(ali)).mistakes.question_count).toBe(2);
    expect((await expectModesMatchQuestions(ali, 'transformers')).mistakes.question_count).toBe(2);
    expect((await expectModesMatchQuestions(ali, 'computer-vision')).mistakes.question_count).toBe(0);
    expect(await ok(bob, 'GET', '/v1/me/practice/modes')).toEqual({ recent: { topics: [], question_count: 0 }, mistakes: { question_count: 0 } });
  });

  it('rejects an unknown mode', async () => {
    const { ali } = await setup();
    expect((await call(ctx.app, ali, 'GET', '/v1/practice/questions?mode=hard')).status).toBe(400);
  });
});

describe('recent mode', () => {
  it('serves questions from topics studied in lessons and courses, most recent first', async () => {
    const { admin, ali, bob } = await setup();
    const attentionQs = [await question(admin, 'attention', 'A1?'), await question(admin, 'attention', 'A2?')];
    const tokensQ = await question(admin, 'tokens', 'T1?');
    const convQ = await question(admin, 'convolutions', 'C1?');
    await question(admin, 'unfiled', 'Never studied?');
    await question(admin, 'attention', 'Draft?', { draft: true });

    const convLesson = await lesson(admin, 'convolutions');
    const steps = [await lesson(admin, 'attention'), await lesson(admin, 'empty'), await lesson(admin, 'tokens')];
    const id = await course(admin, steps);

    // Nothing studied yet.
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=recent'))).toEqual([]);

    await ok(ali, 'PUT', `/v1/learn-items/${convLesson}/complete`);
    await ok(ali, 'PUT', `/v1/courses/${id}/progress`, { last_position: 1 }); // attention
    let modes = await expectModesMatchQuestions(ali);
    expect(slugs(modes.recent.topics)).toEqual(['attention', 'convolutions']);
    expect(modes.recent.topics[0]).toEqual({ slug: 'attention', name: 'Attention', field: 'transformers' });
    expect(modes.recent.question_count).toBe(3);

    // Step 3 (tokens) is later in the course than step 1, so more recent. Empty has no questions.
    await ok(ali, 'PUT', `/v1/courses/${id}/progress`, { last_position: 3 });
    modes = await expectModesMatchQuestions(ali);
    expect(slugs(modes.recent.topics)).toEqual(['tokens', 'attention', 'convolutions']);
    const served = await ok(ali, 'GET', '/v1/practice/questions?mode=recent');
    expect(ids(served).sort()).toEqual([...attentionQs, tokensQ, convQ].sort());

    // `field` narrows the topics, the count and the questions alike.
    modes = await expectModesMatchQuestions(ali, 'transformers');
    expect(slugs(modes.recent.topics)).toEqual(['tokens', 'attention']);
    expect(modes.recent.question_count).toBe(3);
    expect(ids(await ok(ali, 'GET', '/v1/practice/questions?mode=recent&topic=tokens'))).toEqual([tokensQ]);

    // Course progress alone counts: the lessons it marked done are older than the window.
    await backdate('learn_item_completions', 'ali', 20);
    expect(slugs((await expectModesMatchQuestions(ali)).recent.topics)).toEqual(['tokens', 'attention']);

    // Outside the 14 days, nothing is recent.
    await backdate('course_progress', 'ali', 15);
    modes = await expectModesMatchQuestions(ali);
    expect(modes.recent).toEqual({ topics: [], question_count: 0 });

    // A lesson done again inside the window counts again; other users are unaffected.
    await ok(ali, 'DELETE', `/v1/learn-items/${convLesson}/complete`);
    await ok(ali, 'PUT', `/v1/learn-items/${convLesson}/complete`);
    expect(slugs((await expectModesMatchQuestions(ali)).recent.topics)).toEqual(['convolutions']);
    expect((await ok(bob, 'GET', '/v1/me/practice/modes')).recent.topics).toEqual([]);
  });

  it('keeps at most five topics, dropping the oldest', async () => {
    const { admin, ali } = await setup();
    const names = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta'];
    for (const name of names) {
      const topic = name.toLowerCase();
      await ok(admin, 'POST', '/v1/admin/topics', { name });
      await question(admin, topic, `${name}?`);
      await ok(ali, 'PUT', `/v1/learn-items/${await lesson(admin, topic)}/complete`);
    }
    const modes = await expectModesMatchQuestions(ali);
    expect(slugs(modes.recent.topics)).toEqual(['zeta', 'epsilon', 'delta', 'gamma', 'beta']);
    expect(modes.recent.question_count).toBe(5);
  });
});

describe('questions by course and by id', () => {
  it('serves the questions on the topics of a course’s published lessons', async () => {
    const { admin, ali } = await setup();
    const attentionQ = await question(admin, 'attention', 'A?');
    const convQ = await question(admin, 'convolutions', 'C?');
    await question(admin, 'tokens', 'T?');
    const id = await course(admin, [await lesson(admin, 'attention'), await lesson(admin, 'convolutions'), await lesson(admin, 'tokens', { draft: true })]);

    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?course=${id}`)).sort()).toEqual([attentionQ, convQ].sort());
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?course=${id}&field=computer-vision`))).toEqual([convQ]);

    // An unknown or unpublished course matches nothing; a malformed id is refused.
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?course=${crypto.randomUUID()}`))).toEqual([]);
    const draft = await course(admin, [await lesson(admin, 'attention')], { draft: true });
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?course=${draft}`))).toEqual([]);
    expect((await call(ctx.app, ali, 'GET', '/v1/practice/questions?course=nope')).status).toBe(400);
  });

  it('serves exactly the given published questions, in the given order', async () => {
    const { admin, ali } = await setup();
    const q1 = await question(admin, 'attention', 'One?');
    const q2 = await question(admin, 'tokens', 'Two?');
    const q3 = await question(admin, 'convolutions', 'Three?');
    const draft = await question(admin, 'attention', 'Draft?', { draft: true });

    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?ids=${q3},${q1},${draft},${q2}&limit=1`))).toEqual([q3, q1, q2]);
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?ids=${q2},${q1},${q2}`))).toEqual([q2, q1]); // a repeat keeps its first place
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?ids=${q2},${q1},`))).toEqual([q2, q1]); // a trailing comma is ignored
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?ids=${q2},${q1}&field=transformers`))).toEqual([q2, q1]);
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?ids=${q3},${q1}&topic=attention`))).toEqual([q1]);
    expect(ids(await ok(ali, 'GET', `/v1/practice/questions?ids=${crypto.randomUUID()}`))).toEqual([]);

    const tooMany = Array.from({ length: 21 }, () => crypto.randomUUID()).join(',');
    for (const bad of [`${q1},nope`, '', ',', tooMany]) {
      const result = await call(ctx.app, ali, 'GET', `/v1/practice/questions?ids=${bad}`);
      expect(result.status, bad).toBe(400);
    }
    const twenty = Array.from({ length: 20 }, () => crypto.randomUUID());
    expect((await call(ctx.app, ali, 'GET', `/v1/practice/questions?ids=${twenty.join(',')}`)).status).toBe(200);
    expect((await call(ctx.app, ali, 'GET', `/v1/practice/questions?ids=${[...twenty, twenty[0]].join(',')}`)).status).toBe(200); // 20 different
  });
});

describe('answer formats', () => {
  it('tells number and text answers apart without giving them away', async () => {
    const { admin, ali } = await setup();
    const expected: Record<string, 'number' | 'text' | null> = {
      [await question(admin, 'attention', 'Whole?', { answer: '42' })]: 'number',
      [await question(admin, 'attention', 'Negative decimal?', { answer: '-0.5' })]: 'number',
      [await question(admin, 'attention', 'Comma decimal?', { answer: '3,14' })]: 'number',
      [await question(admin, 'attention', 'Words?', { answer: 'Chain rule' })]: 'text',
      [await question(admin, 'attention', 'Number with a unit?', { answer: '42 ms' })]: 'text',
      [await question(admin, 'attention', 'Two numbers?', { answer: '1.2.3' })]: 'text',
      [await question(admin, 'attention', 'Choice?', { answer: '2', mcq: ['1', '2'] })]: null,
    };
    const items = (await ok(ali, 'GET', '/v1/practice/questions?limit=50')).items as (Item & { answer_format: string | null })[];
    expect(items).toHaveLength(7);
    for (const item of items) {
      expect(item.answer_format, item.prompt).toBe(expected[item.id]);
      expect(item).not.toHaveProperty('answer');
      expect(item).not.toHaveProperty('explanation');
    }

    // A plain-number answer matches with either decimal separator, still as text.
    const [whole, negative, comma, words, , , choice] = Object.keys(expected) as string[];
    const check = async (id: string, text: string) => (await answer(ali, id, text)).correct as boolean;
    expect(await check(comma!, '3.14')).toBe(true);
    expect(await check(negative!, '-0,5')).toBe(true);
    expect(await check(whole!, '42.0')).toBe(false);
    expect(await check(whole!, ' 42 ')).toBe(true);
    expect(await check(words!, 'chain  RULE')).toBe(true);
    const thousands = await question(admin, 'attention', 'Thousands?', { answer: '1,000' });
    expect(await check(thousands, '1')).toBe(false);
    expect(await check(thousands, '1.000')).toBe(true);
    const commaChoice = await question(admin, 'attention', 'Which?', { answer: '3.5', mcq: ['3.5', '3,5'] });
    expect(await check(commaChoice, '3,5')).toBe(false); // multiple choice compares the option text only
    expect(await check(choice!, '2')).toBe(true);

    // Quiz questions are the same shape.
    const quiz = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Formats', topic: 'attention' });
    await ok(admin, 'PUT', `/v1/admin/quizzes/${quiz.id}/questions`, { question_ids: Object.keys(expected).slice(0, 1) });
    await publish(admin, `/v1/admin/quizzes/${quiz.id}`);
    expect((await ok(ali, 'GET', `/v1/quizzes/${quiz.id}`)).questions[0]).toMatchObject({ answer_format: 'number' });
  });
});

describe('stats, concepts and history', () => {
  it('counts the last 7 days in stats', async () => {
    const { admin, ali } = await setup();
    const q = await question(admin, 'attention', 'Q?');
    await answer(ali, q, 'yes');
    await answer(ali, q, 'no');
    await answer(ali, q, 'yes');
    await backdate('question_attempts', 'ali', 8); // these three are now older than a week
    await answer(ali, q, 'yes');
    await answer(ali, q, 'no');

    expect(await ok(ali, 'GET', '/v1/me/practice/stats')).toMatchObject({ attempts: 5, correct: 3, week: { attempts: 2, correct: 1 } });
  });

  it('lists the concepts with published questions, with counts and the viewer’s answers', async () => {
    const { admin, ali, bob } = await setup();
    const a1 = await question(admin, 'attention', 'A1?');
    await question(admin, 'attention', 'A2?');
    await question(admin, 'attention', 'Draft?', { draft: true });
    const c1 = await question(admin, 'convolutions', 'C1?');
    await question(admin, 'unfiled', 'U1?');
    await question(admin, 'tokens', 'Only a draft?', { draft: true });
    await answer(ali, a1, 'yes');
    await answer(ali, a1, 'no');
    await answer(ali, a1, 'yes');
    await answer(bob, c1, 'yes');

    const all = await ok(ali, 'GET', '/v1/practice/topics');
    expect(all).toEqual({
      items: [
        { slug: 'attention', name: 'Attention', field: 'transformers', question_count: 2, attempts: 3, correct: 2 },
        { slug: 'convolutions', name: 'Convolutions', field: 'computer-vision', question_count: 1, attempts: 0, correct: 0 },
        { slug: 'unfiled', name: 'Unfiled', field: null, question_count: 1, attempts: 0, correct: 0 },
      ],
    });
    expect((await ok(bob, 'GET', '/v1/practice/topics?field=computer-vision')).items).toEqual([
      { slug: 'convolutions', name: 'Convolutions', field: 'computer-vision', question_count: 1, attempts: 1, correct: 1 },
    ]);
    expect((await ok(ali, 'GET', '/v1/practice/topics?field=nope')).items).toEqual([]);
  });

  it('filters history by result, with the right answer and explanation', async () => {
    const { admin, ali, bob } = await setup();
    const q1 = await question(admin, 'attention', 'First?');
    const q2 = await question(admin, 'tokens', 'Second?', { answer: '42' });
    await answer(ali, q1, 'no');
    await answer(ali, q2, '42');
    await answer(ali, q1, 'yes');
    await answer(bob, q1, 'no');

    const wrong = await ok(ali, 'GET', '/v1/me/practice/history?result=wrong');
    expect(wrong.items).toEqual([
      {
        question_id: q1,
        prompt: 'First?',
        topic: { slug: 'attention', name: 'Attention', field: 'transformers' },
        answer: 'no',
        is_correct: false,
        correct_answer: 'yes',
        explanation: 'Because of attention',
        created_at: expect.any(String),
      },
    ]);

    const right = await ok(ali, 'GET', '/v1/me/practice/history?result=right&limit=1');
    expect(right.items).toMatchObject([{ question_id: q1, is_correct: true, correct_answer: 'yes' }]);
    const next = await ok(ali, 'GET', `/v1/me/practice/history?result=right&limit=1&cursor=${encodeURIComponent(right.next_cursor)}`);
    expect(next).toMatchObject({ items: [{ question_id: q2, answer: '42', is_correct: true, correct_answer: '42' }], next_cursor: null });

    expect((await ok(ali, 'GET', '/v1/me/practice/history')).items).toHaveLength(3);
    expect((await call(ctx.app, ali, 'GET', '/v1/me/practice/history?result=maybe')).status).toBe(400);
  });
});

describe('quiz list', () => {
  it('shows the viewer’s best finished run on each quiz, or null', async () => {
    const { admin, ali, bob } = await setup();
    const q1 = await question(admin, 'attention', 'One?');
    const q2 = await question(admin, 'attention', 'Two?');
    const created = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Attention basics', topic: 'attention' });
    await ok(admin, 'PUT', `/v1/admin/quizzes/${created.id}/questions`, { question_ids: [q1, q2] });
    await publish(admin, `/v1/admin/quizzes/${created.id}`);

    const run = async (answers: [string, string]) => {
      const started = await ok(ali, 'POST', `/v1/quizzes/${created.id}/attempts`);
      await ok(ali, 'POST', `/v1/practice/questions/${q1}/answer`, { answer: answers[0], quiz_attempt: started.id });
      await ok(ali, 'POST', `/v1/practice/questions/${q2}/answer`, { answer: answers[1], quiz_attempt: started.id });
      await ok(ali, 'POST', `/v1/quiz-attempts/${started.id}/finish`);
    };

    expect((await ok(ali, 'GET', '/v1/quizzes')).items).toMatchObject([{ id: created.id, my_best: null }]);
    await ok(ali, 'POST', `/v1/quizzes/${created.id}/attempts`); // an unfinished run doesn't count
    expect((await ok(ali, 'GET', '/v1/quizzes')).items[0].my_best).toBeNull();

    await run(['yes', 'no']);
    expect((await ok(ali, 'GET', '/v1/quizzes')).items[0].my_best).toMatchObject({ correct: 1, total: 2, passed: false });
    await run(['yes', 'yes']);
    await run(['no', 'no']);
    expect((await ok(ali, 'GET', '/v1/quizzes')).items[0].my_best).toMatchObject({ correct: 2, total: 2, passed: true });
    expect((await ok(ali, 'GET', `/v1/quizzes/${created.id}`)).my_best).toMatchObject({ correct: 2, total: 2 });
    expect((await ok(bob, 'GET', '/v1/quizzes')).items[0].my_best).toBeNull();
  });
});
