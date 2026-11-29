import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { backfillXp } from '../src/modules/xp/xp.backfill';
import { call, createUser, runWorker, sent, useTestApp, type TestUser } from './helpers';

// XP, levels and aliases (migration 008): what Learn and Practice pay (each once, with daily caps),
// quiz runs scored on the server, level-ups and their notification, the alias a user shows, the
// staff tools, and the backfill.

const ctx = useTestApp();

async function ok(user: TestUser, method: string, url: string, payload?: object) {
  const result = await call(ctx.app, user, method, url, payload);
  expect(result.status, `${method} ${url}: ${JSON.stringify(result.body)}`).toBeLessThan(300);
  return result.body;
}
const publish = (admin: TestUser, path: string) => ok(admin, 'PUT', `${path}/status`, { status: 'published' });

async function setup() {
  const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
  const ali = await createUser(ctx.app, 'ali');
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Attention' });
  return { admin, ali };
}

async function lesson(admin: TestUser, title: string): Promise<string> {
  const item = await ok(admin, 'POST', '/v1/admin/learn-items', { topic: 'attention', title, kind: 'text', body: 'Body' });
  await publish(admin, `/v1/admin/learn-items/${item.id}`);
  return item.id;
}

async function course(admin: TestUser, steps: number): Promise<string> {
  const items = [];
  for (let step = 1; step <= steps; step++) items.push(await lesson(admin, `Step ${step}`));
  const created = await ok(admin, 'POST', '/v1/admin/courses', { title: `Course of ${steps}` });
  await ok(admin, 'PUT', `/v1/admin/courses/${created.id}/items`, { item_ids: items });
  await publish(admin, `/v1/admin/courses/${created.id}`);
  return created.id;
}

async function externalCourse(admin: TestUser): Promise<string> {
  const created = await ok(admin, 'POST', '/v1/admin/courses', { title: 'Outside course', external_url: 'https://example.com/course' });
  await publish(admin, `/v1/admin/courses/${created.id}`);
  return created.id;
}

/** A published question whose answer is "yes". */
async function question(admin: TestUser, prompt: string): Promise<string> {
  const created = await ok(admin, 'POST', '/v1/admin/questions', { topic: 'attention', kind: 'short', prompt, answer: 'yes' });
  await publish(admin, `/v1/admin/questions/${created.id}`);
  return created.id;
}

async function quiz(admin: TestUser, title: string, questionIds: string[]): Promise<string> {
  const created = await ok(admin, 'POST', '/v1/admin/quizzes', { title, topic: 'attention' });
  await ok(admin, 'PUT', `/v1/admin/quizzes/${created.id}/questions`, { question_ids: questionIds });
  await publish(admin, `/v1/admin/quizzes/${created.id}`);
  return created.id;
}

const answer = (user: TestUser, questionId: string, text: string, quizAttempt?: string) =>
  call(ctx.app, user, 'POST', `/v1/practice/questions/${questionId}/answer`, { answer: text, ...(quizAttempt ? { quiz_attempt: quizAttempt } : {}) });

describe('earning XP in Learn', () => {
  it('pays for a lesson once, and keeps it when the lesson is undone', async () => {
    const { admin, ali } = await setup();
    const item = await lesson(admin, 'Self-attention');

    expect((await ok(ali, 'PUT', `/v1/learn-items/${item}/complete`)).xp).toEqual({ awarded: 10, total: 10, level: 0, level_up: null });
    expect((await ok(ali, 'PUT', `/v1/learn-items/${item}/complete`)).xp).toMatchObject({ awarded: 0, total: 10 });
    await ok(ali, 'DELETE', `/v1/learn-items/${item}/complete`);
    expect((await ok(ali, 'PUT', `/v1/learn-items/${item}/complete`)).xp).toMatchObject({ awarded: 0, total: 10 });

    const mine = await ok(ali, 'GET', '/v1/me/xp');
    expect(mine).toMatchObject({
      total: 10,
      today: 10,
      level: { level: 0, min_xp: 0, title: { slug: 'newcomer', name: 'Newcomer', name_bn: 'নবাগত' } },
      next_level: { level: 1, min_xp: 50, xp_to_go: 40, title: { slug: 'curious' } },
      progress: 0.2,
      title: { slug: 'newcomer' },
      title_is_automatic: true,
    });

    const history = await ok(ali, 'GET', '/v1/me/xp/events');
    expect(history.items).toHaveLength(1);
    expect(history.items[0]).toMatchObject({
      rule: 'learn_item.completed',
      amount: 10,
      note: null,
      target: { type: 'learn_item', id: item, title: 'Self-attention' },
    });
    expect(Object.keys(history.items[0])).not.toContain('dedupe_key');
  });

  it('pays for each step reached, halfway and the finish, once, and levels up', async () => {
    const { admin, ali } = await setup();
    await call(ctx.app, ali, 'PUT', '/v1/sessions/current/push-token', { push_token: 'fcm-token-ali' });
    const id = await course(admin, 4);

    expect((await ok(ali, 'PUT', `/v1/courses/${id}/progress`, { last_position: 1 })).xp).toMatchObject({ awarded: 10, total: 10 });
    expect((await ok(ali, 'PUT', `/v1/courses/${id}/progress`, { last_position: 2 })).xp).toMatchObject({ awarded: 30, total: 40 }); // step + halfway
    const finished = await ok(ali, 'PUT', `/v1/courses/${id}/progress`, { last_position: 4 });
    expect(finished.completed_at).not.toBeNull();
    expect(finished.xp).toEqual({
      awarded: 70, // two steps + the finish
      total: 110,
      level: 1,
      level_up: { level: 1, title: { slug: 'curious', name: 'Curious', name_bn: 'কৌতূহলী' } },
    });
    expect((await ok(ali, 'PUT', `/v1/courses/${id}/progress`, { last_position: 4 })).xp).toMatchObject({ awarded: 0, level_up: null });

    await runWorker();
    const notifications = await ok(ali, 'GET', '/v1/notifications');
    expect(notifications.items).toHaveLength(1);
    expect(notifications.items[0]).toMatchObject({
      type: 'title_unlocked',
      title: { slug: 'curious', name: 'Curious', level: 1 },
      actor: { username: 'ali' },
    });
    expect(sent.pushes).toHaveLength(1);
    expect(sent.pushes[0]!.message).toMatchObject({ title: 'Level 1 reached', body: 'New alias unlocked: Curious' });
  });

  it('marks a free outside course finished by hand, paying once', async () => {
    const { admin, ali } = await setup();
    const outside = await externalCourse(admin);
    const ours = await course(admin, 1);

    const done = await ok(ali, 'PUT', `/v1/courses/${outside}/complete`);
    expect(done).toMatchObject({ id: outside, xp: { awarded: 40, total: 40 } });
    expect(done.completed_at).not.toBeNull();
    const mine = await ok(ali, 'GET', '/v1/me/courses');
    expect(mine.items).toHaveLength(1);
    expect(mine.items[0]).toMatchObject({ id: outside, my_progress: { last_position: 0 } });
    expect(Date.parse(mine.items[0].my_progress.completed_at)).toBe(Date.parse(done.completed_at));

    expect((await ok(ali, 'PUT', `/v1/courses/${outside}/complete`)).xp).toMatchObject({ awarded: 0 });
    expect((await call(ctx.app, ali, 'DELETE', `/v1/courses/${outside}/complete`)).status).toBe(204);
    expect((await ok(ali, 'GET', '/v1/me/courses')).items).toHaveLength(0);
    expect((await ok(ali, 'PUT', `/v1/courses/${outside}/complete`)).xp).toMatchObject({ awarded: 0, total: 40 });

    const notOutside = await call(ctx.app, ali, 'PUT', `/v1/courses/${ours}/complete`);
    expect(notOutside).toMatchObject({ status: 400, body: { error: { code: 'NOT_EXTERNAL' } } });
    expect((await call(ctx.app, ali, 'PUT', `/v1/courses/${outside}/progress`, { last_position: 0 })).body.error.code).toBe('EXTERNAL_COURSE');
  });

  it('pays nothing while a rule is paused, and the action still works', async () => {
    const { admin, ali } = await setup();
    const item = await lesson(admin, 'Paused lesson');
    await ok(admin, 'PATCH', '/v1/admin/xp/rules/learn_item.completed', { is_active: false });
    expect((await ok(ali, 'GET', '/v1/xp/rules')).items.map((r: { code: string }) => r.code)).not.toContain('learn_item.completed');

    const done = await ok(ali, 'PUT', `/v1/learn-items/${item}/complete`);
    expect(done.completed_at).not.toBeNull();
    expect(done.xp).toMatchObject({ awarded: 0, total: 0 });

    // Nothing was recorded while paused, so the lesson pays once the rule is back on.
    await ok(admin, 'PATCH', '/v1/admin/xp/rules/learn_item.completed', { is_active: true });
    expect((await ok(ali, 'PUT', `/v1/learn-items/${item}/complete`)).xp).toMatchObject({ awarded: 10 });
  });
});

describe('earning XP in Practice', () => {
  it('pays for answers up to the daily cap, and for each first right answer', async () => {
    const { admin, ali } = await setup();
    const tuned = await ok(admin, 'PATCH', '/v1/admin/xp/rules/practice.answered', { daily_cap: 5 });
    expect(tuned).toMatchObject({ code: 'practice.answered', xp: 2, daily_cap: 5 });
    const q1 = await question(admin, 'Is attention all you need?');
    const q2 = await question(admin, 'Do transformers use attention?');

    const wrong = await answer(ali, q1, 'no');
    expect(wrong.body).toMatchObject({ correct: false, xp: { awarded: 2 } });
    expect((await answer(ali, q1, 'Yes ')).body).toMatchObject({ correct: true, xp: { awarded: 7 } }); // 2 + first right answer
    expect((await answer(ali, q1, 'yes')).body.xp).toMatchObject({ awarded: 1 }); // the rest of the cap
    expect((await answer(ali, q2, 'yes')).body.xp).toMatchObject({ awarded: 5, total: 15 }); // cap reached; first right answer only

    const audit = await db.selectFrom('audit_log').select(['action', 'changes']).where('action', '=', 'xp_rule.update').execute();
    expect(audit).toEqual([{ action: 'xp_rule.update', changes: { daily_cap: 5 } }]);
  });

  it('scores a quiz run on the server, once per question, and pays once per quiz', async () => {
    const { admin, ali } = await setup();
    const bob = await createUser(ctx.app, 'bob');
    const q1 = await question(admin, 'First?');
    const q2 = await question(admin, 'Second?');
    const q3 = await question(admin, 'Elsewhere?');
    const id = await quiz(admin, 'Attention basics', [q1, q2]);
    const other = await quiz(admin, 'Other quiz', [q3]);

    const started = await call(ctx.app, ali, 'POST', `/v1/quizzes/${id}/attempts`);
    expect(started.status).toBe(201);
    expect(started.body).toMatchObject({ quiz_id: id, question_count: 2 });
    const run = started.body.id as string;

    expect((await answer(ali, q1, 'yes', run)).body).toMatchObject({ correct: true });
    expect(await answer(ali, q1, 'no', run)).toMatchObject({ status: 409, body: { error: { code: 'ALREADY_ANSWERED' } } });
    expect(await answer(ali, q3, 'yes', run)).toMatchObject({ status: 400, body: { error: { code: 'NOT_IN_QUIZ' } } });
    expect((await answer(bob, q2, 'yes', run)).status).toBe(404); // someone else's run
    await answer(ali, q2, 'yes', run);

    expect((await call(ctx.app, bob, 'POST', `/v1/quiz-attempts/${run}/finish`)).status).toBe(404);
    const finished = await ok(ali, 'POST', `/v1/quiz-attempts/${run}/finish`);
    expect(finished).toMatchObject({ id: run, quiz_id: id, question_count: 2, answered_count: 2, correct_count: 2, xp: { awarded: 40 } });
    expect(finished.finished_at).not.toBeNull();
    const again = await ok(ali, 'POST', `/v1/quiz-attempts/${run}/finish`);
    expect(again).toMatchObject({ finished_at: finished.finished_at, correct_count: 2, xp: { awarded: 0 } });
    expect(await answer(ali, q1, 'yes', run)).toMatchObject({ status: 409, body: { error: { code: 'QUIZ_ATTEMPT_FINISHED' } } });

    // A second, worse run: scored, but the quiz has already paid.
    const second = (await ok(ali, 'POST', `/v1/quizzes/${id}/attempts`)).id;
    await answer(ali, q1, 'no', second);
    expect(await ok(ali, 'POST', `/v1/quiz-attempts/${second}/finish`)).toMatchObject({
      question_count: 2,
      answered_count: 1,
      correct_count: 0,
      xp: { awarded: 0, total: 56 }, // 7 + 7 for the first run's answers, 40 for the quiz, 2 for this answer
    });

    expect((await ok(ali, 'GET', `/v1/quizzes/${id}`)).my_best).toMatchObject({ correct: 2, total: 2 });
    expect((await ok(bob, 'GET', `/v1/quizzes/${id}`)).my_best).toBeNull();
    const runs = await ok(ali, 'GET', '/v1/me/quiz-attempts');
    expect(runs.items.map((r: { id: string }) => r.id)).toEqual([second, run]);
    expect(runs.items[1]).toMatchObject({ quiz: { id, title: 'Attention basics' }, correct_count: 2 });
    expect((await ok(ali, 'GET', `/v1/me/quiz-attempts?quiz=${other}`)).items).toHaveLength(0);

    // Answers given in a run are practice history too.
    expect((await ok(ali, 'GET', '/v1/me/practice/history')).items).toHaveLength(3);
  });

  it('refuses to start a quiz with no published questions', async () => {
    const { admin, ali } = await setup();
    const empty = await quiz(admin, 'Empty', []);
    expect(await call(ctx.app, ali, 'POST', `/v1/quizzes/${empty}/attempts`)).toMatchObject({ status: 400, body: { error: { code: 'EMPTY_QUIZ' } } });
  });
});

describe('levels and aliases', () => {
  it('lists the ladder, none of it named like a real role', async () => {
    const { ali } = await setup();
    const ladder = (await ok(ali, 'GET', '/v1/levels')).items;
    expect(ladder).toHaveLength(13);
    expect(ladder[0]).toEqual({
      level: 0,
      min_xp: 0,
      title: { slug: 'newcomer', name: 'Newcomer', name_bn: 'নবাগত', description: null, description_bn: null },
    });
    expect(ladder.map((l: { min_xp: number }) => l.min_xp)).toEqual([0, 50, 150, 300, 500, 750, 1050, 1400, 1800, 2250, 2750, 3300, 3900]);
    const names = ladder.map((l: { title: { name: string } }) => l.title.name);
    for (const role of ['Researcher', 'Scholar', 'Expert', 'Mentor', 'Analyst', 'Practitioner']) expect(names).not.toContain(role);

    const rules = (await ok(ali, 'GET', '/v1/xp/rules')).items;
    expect(rules.map((r: { code: string }) => r.code)).not.toContain('staff.grant');
    expect(rules.find((r: { code: string }) => r.code === 'practice.answered')).toMatchObject({ xp: 2, daily_cap: 40 });
  });

  it('shows the starting alias, then the level ones, and the one the user picks', async () => {
    const { admin, ali } = await setup();
    const bob = await createUser(ctx.app, 'bob');
    expect((await ok(ali, 'GET', '/v1/me')).xp).toEqual({ total: 0, level: 0, title: { slug: 'newcomer', name: 'Newcomer', name_bn: 'নবাগত' } });
    expect(await ok(ali, 'GET', '/v1/me/titles')).toMatchObject({
      items: [{ slug: 'newcomer', level: 0, source: 'level' }],
      displayed: 'newcomer',
      automatic: true,
    });
    expect(await call(ctx.app, ali, 'PUT', '/v1/me/title', { title: 'explorer' })).toMatchObject({ status: 400, body: { error: { code: 'TITLE_LOCKED' } } });
    expect((await call(ctx.app, ali, 'PUT', '/v1/me/title', { title: 'no-such-alias' })).status).toBe(404);

    // Two levels at once: both aliases, one notification for the higher level.
    const grant = await call(ctx.app, admin, 'POST', `/v1/admin/users/${ali.id}/xp`, { amount: 160, note: 'Welcome gift' });
    expect(grant.status).toBe(201);
    expect(grant.body.xp).toMatchObject({ awarded: 160, total: 160, level: 2, level_up: { level: 2, title: { slug: 'learner' } } });
    await runWorker();
    const alerts = (await ok(ali, 'GET', '/v1/notifications')).items;
    expect(alerts.map((n: { type: string; title: { slug: string } }) => [n.type, n.title.slug])).toEqual([['title_unlocked', 'learner']]);

    const titles = await ok(ali, 'GET', '/v1/me/titles');
    expect(titles.items.map((t: { slug: string }) => t.slug)).toEqual(['newcomer', 'curious', 'learner']);
    expect(titles).toMatchObject({ displayed: 'learner', automatic: true });

    expect((await call(ctx.app, ali, 'PUT', '/v1/me/title', { title: 'curious' })).status).toBe(204);
    expect((await ok(ali, 'GET', '/v1/me')).xp).toMatchObject({ total: 160, level: 2, title: { slug: 'curious' } });
    expect((await ok(bob, 'GET', `/v1/users/${ali.id}`)).xp).toMatchObject({ total: 160, level: 2, title: { slug: 'curious' } });
    expect(await ok(ali, 'GET', '/v1/me/xp')).toMatchObject({ title: { slug: 'curious' }, title_is_automatic: false });
    expect((await ok(ali, 'GET', '/v1/me/xp/events')).items[0]).toMatchObject({ rule: 'staff.grant', amount: 160, note: 'Welcome gift', target: null });

    expect((await call(ctx.app, ali, 'PUT', '/v1/me/title', { title: null })).status).toBe(204);
    expect((await ok(ali, 'GET', '/v1/me')).xp.title.slug).toBe('learner');
  });
});

describe('staff tools', () => {
  it('grants and revokes aliases, adjusts XP, renames, and audits every change', async () => {
    const { admin, ali } = await setup();
    await call(ctx.app, ali, 'PUT', '/v1/sessions/current/push-token', { push_token: 'fcm-token-ali' });
    expect((await call(ctx.app, ali, 'GET', '/v1/admin/xp/rules')).status).toBe(403);
    expect((await call(ctx.app, ali, 'POST', `/v1/admin/users/${ali.id}/xp`, { amount: 100, note: 'Me' })).status).toBe(403);

    const created = await call(ctx.app, admin, 'POST', '/v1/admin/titles', { name: 'Founding Member', name_bn: 'প্রতিষ্ঠাকালীন সদস্য' });
    expect(created).toMatchObject({ status: 201, body: { slug: 'founding-member', level: null } });
    expect(await call(ctx.app, admin, 'POST', '/v1/admin/titles', { name: 'Founding member', name_bn: 'x' })).toMatchObject({
      status: 409,
      body: { error: { code: 'SLUG_TAKEN' } },
    });

    expect((await call(ctx.app, admin, 'PUT', `/v1/admin/users/${ali.id}/titles/founding-member`)).status).toBe(204);
    expect((await call(ctx.app, admin, 'PUT', `/v1/admin/users/${ali.id}/titles/founding-member`)).status).toBe(204); // already held
    expect(await call(ctx.app, admin, 'PUT', `/v1/admin/users/${ali.id}/titles/explorer`)).toMatchObject({
      status: 400,
      body: { error: { code: 'LEVEL_TITLE' } },
    });
    await runWorker();
    expect((await ok(ali, 'GET', '/v1/notifications')).items).toMatchObject([
      { type: 'title_unlocked', title: { slug: 'founding-member', level: null } },
    ]);
    expect(sent.pushes.map((p) => p.message.title)).toEqual(['New alias']);

    expect((await call(ctx.app, ali, 'PUT', '/v1/me/title', { title: 'founding-member' })).status).toBe(204);
    expect((await ok(ali, 'GET', '/v1/me')).xp.title.slug).toBe('founding-member');
    expect((await call(ctx.app, admin, 'DELETE', `/v1/admin/users/${ali.id}/titles/founding-member`)).status).toBe(204);
    expect((await ok(ali, 'GET', '/v1/me')).xp.title.slug).toBe('newcomer'); // back to their level's
    expect((await call(ctx.app, admin, 'DELETE', `/v1/admin/users/${ali.id}/titles/founding-member`)).status).toBe(404);
    expect((await call(ctx.app, admin, 'DELETE', `/v1/admin/users/${ali.id}/titles/newcomer`)).body.error.code).toBe('LEVEL_TITLE');

    const renamed = await ok(admin, 'PATCH', '/v1/admin/titles/curious', { name: 'Curious Mind' });
    expect(renamed).toMatchObject({ slug: 'curious', name: 'Curious Mind', level: 1, min_xp: 50 });

    expect(await call(ctx.app, admin, 'POST', `/v1/admin/users/${ali.id}/xp`, { amount: -10, note: 'Too much' })).toMatchObject({
      status: 400,
      body: { error: { code: 'XP_BELOW_ZERO' } },
    });
    await ok(admin, 'POST', `/v1/admin/users/${ali.id}/xp`, { amount: 30, note: 'Event prize' });
    const deducted = await ok(admin, 'POST', `/v1/admin/users/${ali.id}/xp`, { amount: -10, note: 'Correction' });
    expect(deducted.xp).toMatchObject({ awarded: -10, total: 20, level: 0 });
    expect(await call(ctx.app, admin, 'PATCH', '/v1/admin/xp/rules/staff.grant', { xp: 5 })).toMatchObject({
      status: 400,
      body: { error: { code: 'STAFF_GRANT_AMOUNT' } },
    });
    expect((await call(ctx.app, admin, 'PATCH', '/v1/admin/xp/rules/not.a_rule', { xp: 5 })).status).toBe(400);

    const actions = (
      await db.selectFrom('audit_log').select('action').where('action', '!=', 'topic.create').orderBy('id').execute()
    ).map((a) => a.action);
    expect(actions).toEqual(['title.create', 'user.title_grant', 'user.title_revoke', 'title.update', 'user.xp_grant', 'user.xp_grant']);
  });
});

describe('backfill', () => {
  it('pays for activity from before XP, once, without notifying', async () => {
    const { admin, ali } = await setup();
    const id = await course(admin, 2);
    const q = await question(admin, 'Old question?');
    const aliId = (await db.selectFrom('users').select('id').where('username', '=', 'ali').executeTakeFirstOrThrow()).id;
    // Activity written straight to the tables, as before migration 008.
    const courseId = (await db.selectFrom('courses').select('id').where('public_id', '=', id).executeTakeFirstOrThrow()).id;
    const items = await db.selectFrom('course_items').select('item_id').where('course_id', '=', courseId).execute();
    await db.insertInto('learn_item_completions').values(items.map((i) => ({ user_id: aliId, learn_item_id: i.item_id }))).execute();
    await db.insertInto('course_progress').values({ user_id: aliId, course_id: courseId, last_position: 2, completed_at: new Date() }).execute();
    const questionId = (await db.selectFrom('questions').select('id').where('public_id', '=', q).executeTakeFirstOrThrow()).id;
    await db
      .insertInto('question_attempts')
      .values([
        { user_id: aliId, question_id: questionId, answer: 'yes', is_correct: true },
        { user_id: aliId, question_id: questionId, answer: 'yes', is_correct: true },
      ])
      .execute();

    await db.transaction().execute((trx) => backfillXp(trx));
    await db.transaction().execute((trx) => backfillXp(trx)); // again: nothing more
    // 2 lessons (20) + halfway (20) + finish (50) + one first right answer (5)
    expect(await ok(ali, 'GET', '/v1/me/xp')).toMatchObject({ total: 95, level: { level: 1 } });
    expect((await ok(ali, 'GET', '/v1/me/titles')).items.map((t: { slug: string }) => t.slug)).toEqual(['newcomer', 'curious']);
    await runWorker();
    expect((await ok(ali, 'GET', '/v1/notifications')).items).toHaveLength(0);
  });
});
