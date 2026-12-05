import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { call, createUser, useTestApp, type TestUser } from './helpers';

// Course exams, pass marks and timed runs (migration 011, 5 Dec 2026): staff make one exam per
// course; the app lists exams and concept quizzes apart, shows a course's exam on the course, runs
// a timed exam to its deadline, judges each run against the pass mark and pays for passing an exam.

const ctx = useTestApp();

async function ok(user: TestUser, method: string, url: string, payload?: object) {
  const result = await call(ctx.app, user, method, url, payload);
  expect(result.status, `${method} ${url}: ${JSON.stringify(result.body)}`).toBeLessThan(300);
  return result.body;
}
const status = (admin: TestUser, path: string, to: 'published' | 'archived' | 'draft') => call(ctx.app, admin, 'PUT', `${path}/status`, { status: to });
const publish = (admin: TestUser, path: string) => ok(admin, 'PUT', `${path}/status`, { status: 'published' });

async function setup() {
  const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
  const ali = await createUser(ctx.app, 'ali');
  const bob = await createUser(ctx.app, 'bob');
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Transformers' });
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Computer vision' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Attention', field: 'transformers' });
  await ok(admin, 'POST', '/v1/admin/topics', { name: 'Convolutions', field: 'computer-vision' });
  return { admin, ali, bob };
}

/** A published short question on `topic` whose answer is "yes". */
async function question(admin: TestUser, topic: string, prompt: string): Promise<string> {
  const created = await ok(admin, 'POST', '/v1/admin/questions', { topic, kind: 'short', prompt, answer: 'yes' });
  await publish(admin, `/v1/admin/questions/${created.id}`);
  return created.id;
}

/** A published course of two lessons on `topic`, in `field`. */
async function course(admin: TestUser, topic: string, field: string, title: string): Promise<string> {
  const items: string[] = [];
  for (const step of [1, 2]) {
    const item = await ok(admin, 'POST', '/v1/admin/learn-items', { topic, title: `${title}, step ${step}`, kind: 'text', body: 'Body' });
    await publish(admin, `/v1/admin/learn-items/${item.id}`);
    items.push(item.id);
  }
  const created = await ok(admin, 'POST', '/v1/admin/courses', { title, field });
  await ok(admin, 'PUT', `/v1/admin/courses/${created.id}/items`, { item_ids: items });
  await publish(admin, `/v1/admin/courses/${created.id}`);
  return created.id;
}

/** A published quiz with these questions: a course exam with `course`, else a concept quiz. */
async function quiz(admin: TestUser, body: Record<string, unknown>, questionIds: string[]): Promise<string> {
  const created = await ok(admin, 'POST', '/v1/admin/quizzes', body);
  await ok(admin, 'PUT', `/v1/admin/quizzes/${created.id}/questions`, { question_ids: questionIds });
  await publish(admin, `/v1/admin/quizzes/${created.id}`);
  return created.id;
}

/** Starts a run, answers the questions given ("yes" is right), and finishes it. */
async function takeRun(user: TestUser, quizId: string, answers: [string, string][]) {
  const run = await ok(user, 'POST', `/v1/quizzes/${quizId}/attempts`);
  for (const [questionId, text] of answers) {
    await ok(user, 'POST', `/v1/practice/questions/${questionId}/answer`, { answer: text, quiz_attempt: run.id });
  }
  return ok(user, 'POST', `/v1/quiz-attempts/${run.id}/finish`);
}

describe('staff: course exams', () => {
  it('makes one exam per course of ours, never with a topic', async () => {
    const { admin } = await setup();
    const courseId = await course(admin, 'attention', 'transformers', 'Attention course');
    const outside = await ok(admin, 'POST', '/v1/admin/courses', { title: 'Outside', external_url: 'https://example.com/c' });

    const exam = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Final exam', course: courseId, pass_percent: 80, time_limit_seconds: 600 });
    expect(exam).toMatchObject({
      kind: 'course',
      topic: null,
      course: { id: courseId, title: 'Attention course' },
      pass_percent: 80,
      time_limit_seconds: 600,
      status: 'draft',
    });
    const concept = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Attention check', topic: 'attention' });
    expect(concept).toMatchObject({ kind: 'concept', course: null, pass_percent: 70, time_limit_seconds: null });

    const refused = async (body: object, code: string, httpStatus = 400) =>
      expect(await call(ctx.app, admin, 'POST', '/v1/admin/quizzes', body)).toMatchObject({ status: httpStatus, body: { error: { code } } });
    await refused({ title: 'Both', topic: 'attention', course: courseId }, 'EXAM_WITH_TOPIC');
    await refused({ title: 'Outside exam', course: outside.id }, 'EXTERNAL_COURSE');
    await refused({ title: 'Nowhere', course: '00000000-0000-4000-8000-000000000000' }, 'UNKNOWN_REFERENCE');
    await refused({ title: 'Second', course: courseId }, 'COURSE_HAS_EXAM', 409);
    await refused({ title: 'Too strict', course: courseId, pass_percent: 101 }, 'VALIDATION_ERROR');
    await refused({ title: 'Too short', course: courseId, time_limit_seconds: 30 }, 'VALIDATION_ERROR');

    // A topic on an exam, or a course on a concept quiz, is refused on edit too.
    expect(await call(ctx.app, admin, 'PATCH', `/v1/admin/quizzes/${exam.id}`, { topic: 'attention' })).toMatchObject({
      status: 400,
      body: { error: { code: 'EXAM_WITH_TOPIC' } },
    });
    expect(await call(ctx.app, admin, 'PATCH', `/v1/admin/quizzes/${concept.id}`, { course: courseId })).toMatchObject({ status: 400 });
    expect(await ok(admin, 'PATCH', `/v1/admin/quizzes/${exam.id}`, { time_limit_seconds: null, pass_percent: 60 })).toMatchObject({
      time_limit_seconds: null,
      pass_percent: 60,
      course: { id: courseId },
    });

    // Archive the exam to replace it; the archived one can't come back while the new one lives.
    expect((await status(admin, `/v1/admin/quizzes/${exam.id}`, 'archived')).status).toBe(204);
    const replacement = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'New exam', course: courseId });
    expect(await status(admin, `/v1/admin/quizzes/${exam.id}`, 'draft')).toMatchObject({ status: 409, body: { error: { code: 'COURSE_HAS_EXAM' } } });
    expect(replacement.kind).toBe('course');
  });
});

describe('exams in the app', () => {
  it('lists course exams and concept quizzes apart, by area and by course, and shows the exam on its course', async () => {
    const { admin, ali } = await setup();
    const attentionCourse = await course(admin, 'attention', 'transformers', 'Attention course');
    const visionCourse = await course(admin, 'convolutions', 'computer-vision', 'Vision course');
    const plainCourse = await course(admin, 'attention', 'transformers', 'Course without an exam');
    const a1 = await question(admin, 'attention', 'A1?');
    const c1 = await question(admin, 'convolutions', 'C1?');
    const attentionExam = await quiz(admin, { title: 'Attention final', course: attentionCourse, time_limit_seconds: 300 }, [a1]);
    const visionExam = await quiz(admin, { title: 'Vision final', course: visionCourse }, [c1]);
    const conceptQuiz = await quiz(admin, { title: 'Attention check', topic: 'attention' }, [a1]);

    const list = async (query: string) => (await ok(ali, 'GET', `/v1/quizzes?${query}`)).items.map((q: { id: string }) => q.id).sort();
    expect(await list('kind=course')).toEqual([attentionExam, visionExam].sort());
    expect(await list('kind=concept')).toEqual([conceptQuiz]);
    expect(await list('field=transformers')).toEqual([attentionExam, conceptQuiz].sort()); // the exam by its course's area
    expect(await list('kind=course&field=computer-vision')).toEqual([visionExam]);
    expect(await list(`course=${visionCourse}`)).toEqual([visionExam]);
    expect(await list('topic=attention')).toEqual([conceptQuiz]); // exams have no topic
    expect((await call(ctx.app, ali, 'GET', '/v1/quizzes?kind=mock')).status).toBe(400);

    const listed = (await ok(ali, 'GET', '/v1/quizzes?kind=course&field=transformers')).items[0];
    expect(listed).toMatchObject({
      id: attentionExam,
      kind: 'course',
      topic: null,
      course: { id: attentionCourse, title: 'Attention course', field: 'transformers', completed_by_me: false },
      pass_percent: 70,
      time_limit_seconds: 300,
      question_count: 1,
      my_best: null,
    });
    expect(await ok(ali, 'GET', `/v1/quizzes/${conceptQuiz}`)).toMatchObject({ kind: 'concept', course: null, topic: { slug: 'attention' } });

    // The course page gets its exam in the same call; a course without one gets null.
    expect((await ok(ali, 'GET', `/v1/courses/${attentionCourse}`)).exam).toMatchObject({ id: attentionExam, question_count: 1, my_best: null });
    expect((await ok(ali, 'GET', `/v1/courses/${plainCourse}`)).exam).toBeNull();

    // Finishing the course shows on its exam.
    await ok(ali, 'PUT', `/v1/courses/${attentionCourse}/progress`, { last_position: 2 });
    expect((await ok(ali, 'GET', `/v1/quizzes/${attentionExam}`)).course.completed_by_me).toBe(true);

    // An exam goes with its course: unpublishing the course hides it everywhere.
    await ok(admin, 'PUT', `/v1/admin/courses/${visionCourse}/status`, { status: 'draft' });
    expect(await list('kind=course')).toEqual([attentionExam]);
    expect((await call(ctx.app, ali, 'GET', `/v1/quizzes/${visionExam}`)).status).toBe(404);
    expect((await call(ctx.app, ali, 'POST', `/v1/quizzes/${visionExam}/attempts`)).status).toBe(404);

    // An exam whose questions are all drafts is a dead end: lists and the course leave it out, and
    // a direct link finds it with no questions (its run refuses to start).
    await status(admin, `/v1/admin/questions/${a1}`, 'draft');
    expect(await list('kind=course')).toEqual([]);
    expect(await list('kind=concept')).toEqual([]);
    expect((await ok(ali, 'GET', `/v1/courses/${attentionCourse}`)).exam).toBeNull();
    expect(await ok(ali, 'GET', `/v1/quizzes/${attentionExam}`)).toMatchObject({ question_count: 0, questions: [] });
    expect(await call(ctx.app, ali, 'POST', `/v1/quizzes/${attentionExam}/attempts`)).toMatchObject({ status: 400, body: { error: { code: 'EMPTY_QUIZ' } } });
  });

  it('judges each run against the pass mark, pays once for passing a course exam, and keeps the best run', async () => {
    const { admin, ali } = await setup();
    const courseId = await course(admin, 'attention', 'transformers', 'Attention course');
    const q = [await question(admin, 'attention', 'Q1?'), await question(admin, 'attention', 'Q2?'), await question(admin, 'attention', 'Q3?')];
    const exam = await quiz(admin, { title: 'Final', course: courseId, pass_percent: 60 }, q);
    const concept = await quiz(admin, { title: 'Check', topic: 'attention' }, q);

    // 1 of 3 (33%): not passed. Every question was answered, so finishing pays (15), the pass doesn't.
    const failed = await takeRun(ali, exam, [[q[0]!, 'yes'], [q[1]!, 'no'], [q[2]!, 'no']]);
    expect(failed).toMatchObject({ correct_count: 1, question_count: 3, passed: false, pass_percent: 60, xp: { awarded: 15 } });
    // 2 of 3 (67%) clears 60%: the pass pays 40 (finishing has already paid).
    const passed = await takeRun(ali, exam, [[q[0]!, 'yes'], [q[1]!, 'yes'], [q[2]!, 'no']]);
    expect(passed).toMatchObject({ correct_count: 2, passed: true, xp: { awarded: 40 } });
    // Passing again pays nothing more for the pass, even with every answer right (only the perfect bonus).
    const perfect = await takeRun(ali, exam, [[q[0]!, 'yes'], [q[1]!, 'yes'], [q[2]!, 'yes']]);
    expect(perfect).toMatchObject({ passed: true, xp: { awarded: 25 } });
    const events = await db
      .selectFrom('xp_events as e')
      .innerJoin('xp_rules as r', 'r.id', 'e.rule_id')
      .where('r.code', '=', 'course_exam.passed')
      .select(sql<number>`count(*)::int`.as('n'))
      .executeTakeFirstOrThrow();
    expect(events.n).toBe(1);

    // A concept quiz passes or fails too, but passing it isn't an exam pass.
    const conceptRun = await takeRun(ali, concept, [[q[0]!, 'yes'], [q[1]!, 'yes'], [q[2]!, 'yes']]);
    expect(conceptRun).toMatchObject({ passed: true, pass_percent: 70 });
    expect(conceptRun.xp.awarded).toBe(15 + 25);

    // The best run is a passed one, then the most right answers.
    expect((await ok(ali, 'GET', `/v1/quizzes/${exam}`)).my_best).toMatchObject({ correct: 3, total: 3, passed: true });
    const runs = (await ok(ali, 'GET', `/v1/me/quiz-attempts?quiz=${exam}`)).items;
    expect(runs.map((run: { passed: boolean }) => run.passed)).toEqual([true, true, false]);
  });

  it('gives a timed run a fixed deadline and refuses answers after it, but still scores it', async () => {
    const { admin, ali } = await setup();
    const courseId = await course(admin, 'attention', 'transformers', 'Attention course');
    const q1 = await question(admin, 'attention', 'Q1?');
    const q2 = await question(admin, 'attention', 'Q2?');
    const exam = await quiz(admin, { title: 'Timed final', course: courseId, time_limit_seconds: 120 }, [q1, q2]);
    const untimed = await quiz(admin, { title: 'Untimed check', topic: 'attention' }, [q1, q2]);

    const run = await ok(ali, 'POST', `/v1/quizzes/${exam}/attempts`);
    expect(run).toMatchObject({ time_limit_seconds: 120, pass_percent: 70, question_count: 2 });
    const limit = (new Date(run.deadline_at).getTime() - new Date(run.started_at).getTime()) / 1000;
    expect(limit).toBe(120);
    expect((await ok(ali, 'POST', `/v1/quizzes/${untimed}/attempts`)).deadline_at).toBeNull();

    // Staff changing the limit doesn't move a run already under way.
    await ok(admin, 'PATCH', `/v1/admin/quizzes/${exam}`, { time_limit_seconds: 3600 });
    await ok(ali, 'POST', `/v1/practice/questions/${q1}/answer`, { answer: 'yes', quiz_attempt: run.id });

    // Past the deadline and its grace: no more answers.
    await sql`UPDATE quiz_attempts SET created_at = created_at - interval '10 minutes', deadline_at = deadline_at - interval '10 minutes'
      WHERE public_id = ${run.id}`.execute(db);
    expect(await call(ctx.app, ali, 'POST', `/v1/practice/questions/${q2}/answer`, { answer: 'yes', quiz_attempt: run.id })).toMatchObject({
      status: 409,
      body: { error: { code: 'QUIZ_TIME_UP' } },
    });
    // Finishing still works: the unanswered question counts as wrong (1 of 2 is under 70%).
    expect(await ok(ali, 'POST', `/v1/quiz-attempts/${run.id}/finish`)).toMatchObject({
      answered_count: 1,
      correct_count: 1,
      question_count: 2,
      passed: false,
      deadline_at: expect.any(String),
    });
  });
});
