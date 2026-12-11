import { sql } from 'kysely';
import { describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { chaptersOf, withChapterQuizzes } from '../src/modules/learn/chapters';
import { call, createUser, useTestApp, type TestUser } from './helpers';

// Chapter quizzes (migration 014, 12 Dec 2026): a small quiz after each chapter of a course, as
// well as the course's exam after the whole course. A chapter is a run of steps on one concept, so
// a chapter quiz is a quiz of kind 'chapter' with the course and the chapter's concept.

const ctx = useTestApp();

async function ok(user: TestUser, method: string, url: string, payload?: object) {
  const result = await call(ctx.app, user, method, url, payload);
  expect(result.status, `${method} ${url}: ${JSON.stringify(result.body)}`).toBeLessThan(300);
  return result.body;
}
const publish = (admin: TestUser, path: string) => ok(admin, 'PUT', `${path}/status`, { status: 'published' });
const status = (admin: TestUser, path: string, to: 'published' | 'archived' | 'draft') => call(ctx.app, admin, 'PUT', `${path}/status`, { status: to });

async function setup() {
  const admin = await createUser(ctx.app, 'boss', { role: 'admin' });
  const ali = await createUser(ctx.app, 'ali');
  await ok(admin, 'POST', '/v1/admin/fields', { name: 'Transformers' });
  for (const name of ['Attention', 'Convolutions', 'Softmax']) await ok(admin, 'POST', '/v1/admin/topics', { name, field: 'transformers' });
  return { admin, ali };
}

/** A published short question on `topic` whose answer is "yes". */
async function question(admin: TestUser, topic: string, prompt: string): Promise<string> {
  const created = await ok(admin, 'POST', '/v1/admin/questions', { topic, kind: 'short', prompt, answer: 'yes' });
  await publish(admin, `/v1/admin/questions/${created.id}`);
  return created.id;
}

/** A published course with one published lesson per entry of `topics`, in that order. */
async function course(admin: TestUser, title: string, topics: (string | null)[]): Promise<string> {
  const items: string[] = [];
  for (const [index, topic] of topics.entries()) {
    const item = await ok(admin, 'POST', '/v1/admin/learn-items', { topic, title: `${title}, step ${index + 1}`, kind: 'text', body: 'Body' });
    await publish(admin, `/v1/admin/learn-items/${item.id}`);
    items.push(item.id);
  }
  const created = await ok(admin, 'POST', '/v1/admin/courses', { title, field: 'transformers' });
  await ok(admin, 'PUT', `/v1/admin/courses/${created.id}/items`, { item_ids: items });
  await publish(admin, `/v1/admin/courses/${created.id}`);
  return created.id;
}

/** A published quiz with these questions. */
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

describe('chapters of a course', () => {
  const topic = (slug: string) => ({ slug });

  it('are runs of steps on one concept; steps with no concept join the run they follow', () => {
    const chapters = chaptersOf([
      { step: 1, topic: null },
      { step: 2, topic: topic('a') },
      { step: 3, topic: topic('a') },
      { step: 4, topic: null },
      { step: 5, topic: topic('b') },
      { step: 6, topic: topic('a') },
    ]);
    expect(chapters).toEqual([
      { n: 1, topic: { slug: 'a' }, first_step: 1, last_step: 4 },
      { n: 2, topic: { slug: 'b' }, first_step: 5, last_step: 5 },
      { n: 3, topic: { slug: 'a' }, first_step: 6, last_step: 6 },
    ]);
    // A concept that fills two chapters has its quiz after the later one.
    const placed = withChapterQuizzes(chapters, [{ id: 'qa', topic: topic('a') }, { id: 'qb', topic: topic('b') }]);
    expect(placed.map((chapter) => chapter.quiz?.id ?? null)).toEqual([null, 'qb', 'qa']);
    expect(chaptersOf([])).toEqual([]);
    expect(chaptersOf([{ step: 1, topic: null }])).toEqual([{ n: 1, topic: null, first_step: 1, last_step: 1 }]);
  });
});

describe('staff: chapter quizzes', () => {
  it('makes one live quiz per chapter, on a concept the course teaches, and keeps each quiz\'s kind', async () => {
    const { admin } = await setup();
    const courseId = await course(admin, 'Course', ['attention', 'convolutions']);
    const outside = await ok(admin, 'POST', '/v1/admin/courses', { title: 'Outside', external_url: 'https://example.com/c' });

    const created = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Attention quiz', kind: 'chapter', course: courseId, topic: 'attention' });
    expect(created).toMatchObject({ kind: 'chapter', topic: { slug: 'attention' }, course: { id: courseId }, pass_percent: 70, status: 'draft' });

    const refused = async (body: object, code: string, httpStatus = 400) =>
      expect(await call(ctx.app, admin, 'POST', '/v1/admin/quizzes', body)).toMatchObject({ status: httpStatus, body: { error: { code } } });
    await refused({ title: 'No topic', kind: 'chapter', course: courseId }, 'CHAPTER_TARGETS');
    await refused({ title: 'No course', kind: 'chapter', topic: 'attention' }, 'CHAPTER_TARGETS');
    await refused({ title: 'Not taught', kind: 'chapter', course: courseId, topic: 'softmax' }, 'TOPIC_NOT_IN_COURSE');
    await refused({ title: 'Outside', kind: 'chapter', course: outside.id, topic: 'attention' }, 'EXTERNAL_COURSE');
    await refused({ title: 'Second', kind: 'chapter', course: courseId, topic: 'attention' }, 'CHAPTER_HAS_QUIZ', 409);
    // Without a kind, a course and a topic together still mean an exam with a topic, as before 014.
    await refused({ title: 'Both', course: courseId, topic: 'attention' }, 'EXAM_WITH_TOPIC');
    await refused({ title: 'Concept with course', kind: 'concept', course: courseId }, 'CONCEPT_WITH_COURSE');
    await refused({ title: 'Exam without course', kind: 'course' }, 'EXAM_WITHOUT_COURSE');

    // The exam and the chapter quizzes are counted apart.
    const exam = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Final', course: courseId });
    expect(exam.kind).toBe('course');
    const second = await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'Conv quiz', kind: 'chapter', course: courseId, topic: 'convolutions' });

    // Edits: the kind stays, the chapter's concept must stay one the course teaches.
    const patch = (id: string, body: object) => call(ctx.app, admin, 'PATCH', `/v1/admin/quizzes/${id}`, body);
    expect(await patch(created.id, { kind: 'course' })).toMatchObject({ status: 400, body: { error: { code: 'QUIZ_KIND_FIXED' } } });
    expect(await patch(created.id, { topic: null })).toMatchObject({ status: 400, body: { error: { code: 'CHAPTER_TARGETS' } } });
    expect(await patch(created.id, { topic: 'softmax' })).toMatchObject({ status: 400, body: { error: { code: 'TOPIC_NOT_IN_COURSE' } } });
    expect(await patch(second.id, { topic: 'attention' })).toMatchObject({ status: 409, body: { error: { code: 'CHAPTER_HAS_QUIZ' } } });
    expect(await ok(admin, 'PATCH', `/v1/admin/quizzes/${created.id}`, { title: 'Attention check', pass_percent: 60 })).toMatchObject({
      kind: 'chapter',
      title: 'Attention check',
      pass_percent: 60,
    });

    // Archive a chapter's quiz to replace it; the archived one can't come back while the new one lives.
    expect((await status(admin, `/v1/admin/quizzes/${created.id}`, 'archived')).status).toBe(204);
    await ok(admin, 'POST', '/v1/admin/quizzes', { title: 'New attention quiz', kind: 'chapter', course: courseId, topic: 'attention' });
    expect(await status(admin, `/v1/admin/quizzes/${created.id}`, 'draft')).toMatchObject({ status: 409, body: { error: { code: 'CHAPTER_HAS_QUIZ' } } });

    // A chapter quiz whose concept was deleted has no chapter, but staff can still edit it (or archive it).
    await sql`UPDATE quizzes SET topic_id = NULL WHERE public_id = ${second.id}`.execute(db);
    expect(await ok(admin, 'PATCH', `/v1/admin/quizzes/${second.id}`, { title: 'Conv quiz, unplaced' })).toMatchObject({ kind: 'chapter', topic: null });
    await ok(admin, 'PATCH', `/v1/admin/quizzes/${second.id}`, { title: 'Conv quiz' });

    // Staff list a course's quizzes, or one kind.
    const listed = async (query: string) => (await ok(admin, 'GET', `/v1/admin/quizzes?${query}`)).items.map((q: { title: string }) => q.title).sort();
    expect(await listed(`course=${courseId}&kind=chapter`)).toEqual(['Attention check', 'Conv quiz', 'New attention quiz']);
    expect(await listed(`course=${courseId}&kind=course`)).toEqual(['Final']);
  });
});

describe('chapter quizzes in the app', () => {
  it('places each quiz after its chapter on the course, apart from the exam and from Practice\'s lists', async () => {
    const { admin, ali } = await setup();
    // Chapters: attention (1-2), convolutions (3), attention again (4).
    const courseId = await course(admin, 'Course', ['attention', 'attention', 'convolutions', 'attention']);
    const a1 = await question(admin, 'attention', 'A1?');
    const c1 = await question(admin, 'convolutions', 'C1?');
    const attentionQuiz = await quiz(admin, { title: 'Attention quiz', kind: 'chapter', course: courseId, topic: 'attention' }, [a1]);
    const convQuiz = await quiz(admin, { title: 'Conv quiz', kind: 'chapter', course: courseId, topic: 'convolutions' }, [c1]);
    const exam = await quiz(admin, { title: 'Final', course: courseId }, [a1, c1]);
    const concept = await quiz(admin, { title: 'Attention check', topic: 'attention' }, [a1]);

    const page = await ok(ali, 'GET', `/v1/courses/${courseId}`);
    expect(page.exam).toMatchObject({ id: exam, kind: 'course' });
    expect(
      page.chapters.map((c: { n: number; topic: { slug: string }; first_step: number; last_step: number; quiz: { id: string } | null }) => ({
        n: c.n,
        topic: c.topic.slug,
        steps: [c.first_step, c.last_step],
        quiz: c.quiz?.id ?? null,
      })),
    ).toEqual([
      { n: 1, topic: 'attention', steps: [1, 2], quiz: null },
      { n: 2, topic: 'convolutions', steps: [3, 3], quiz: convQuiz },
      { n: 3, topic: 'attention', steps: [4, 4], quiz: attentionQuiz },
    ]);
    expect(page.chapters[1].quiz).toMatchObject({
      kind: 'chapter',
      title: 'Conv quiz',
      topic: { slug: 'convolutions' },
      course: { id: courseId, completed_by_me: false },
      question_count: 1,
      my_best: null,
    });

    // Lists by kind keep the three apart; a course lists its exam and its chapter quizzes.
    const list = async (query: string) => (await ok(ali, 'GET', `/v1/quizzes?${query}`)).items.map((q: { id: string }) => q.id).sort();
    expect(await list('kind=chapter')).toEqual([attentionQuiz, convQuiz].sort());
    expect(await list('kind=course')).toEqual([exam]);
    expect(await list('kind=concept')).toEqual([concept]);
    expect(await list(`course=${courseId}`)).toEqual([attentionQuiz, convQuiz, exam].sort());
    expect(await ok(ali, 'GET', `/v1/quizzes/${convQuiz}`)).toMatchObject({ kind: 'chapter', questions: [{ id: c1 }] });

    // A chapter quiz whose questions are all drafts stays off the course.
    await ok(admin, 'PUT', `/v1/admin/questions/${c1}/status`, { status: 'draft' });
    expect((await ok(ali, 'GET', `/v1/courses/${courseId}`)).chapters[1].quiz).toBeNull();
    await publish(admin, `/v1/admin/questions/${c1}`);

    // A draft course hides its chapter quizzes with it.
    await ok(admin, 'PUT', `/v1/admin/courses/${courseId}/status`, { status: 'draft' });
    expect(await list('kind=chapter')).toEqual([]);
    expect((await call(ctx.app, ali, 'POST', `/v1/quizzes/${convQuiz}/attempts`)).status).toBe(404);
  });

  it('pays for passing a chapter quiz once, and never as an exam pass', async () => {
    const { admin, ali } = await setup();
    const courseId = await course(admin, 'Course', ['attention', 'convolutions']);
    const q = [await question(admin, 'attention', 'Q1?'), await question(admin, 'attention', 'Q2?'), await question(admin, 'attention', 'Q3?')];
    const chapterQuiz = await quiz(admin, { title: 'Attention quiz', kind: 'chapter', course: courseId, topic: 'attention', pass_percent: 60 }, q);

    // 1 of 3: not passed; finishing with every question answered pays quiz.completed (15).
    expect(await takeRun(ali, chapterQuiz, [[q[0]!, 'yes'], [q[1]!, 'no'], [q[2]!, 'no']])).toMatchObject({ passed: false, xp: { awarded: 15 } });
    // 2 of 3 clears 60%: the pass pays 10.
    expect(await takeRun(ali, chapterQuiz, [[q[0]!, 'yes'], [q[1]!, 'yes'], [q[2]!, 'no']])).toMatchObject({ passed: true, xp: { awarded: 10 } });
    // Passing again pays only the perfect bonus.
    expect(await takeRun(ali, chapterQuiz, [[q[0]!, 'yes'], [q[1]!, 'yes'], [q[2]!, 'yes']])).toMatchObject({ passed: true, xp: { awarded: 25 } });

    const paid = await db
      .selectFrom('xp_events as e')
      .innerJoin('xp_rules as r', 'r.id', 'e.rule_id')
      .innerJoin('users as u', 'u.id', 'e.user_id')
      .where('u.public_id', '=', ali.id)
      .groupBy('r.code')
      .select(['r.code', sql<number>`count(*)::int`.as('n')])
      .where('r.code', 'in', ['chapter_quiz.passed', 'course_exam.passed'])
      .execute();
    expect(paid).toEqual([{ code: 'chapter_quiz.passed', n: 1 }]);

    // The course page shows the record on the chapter's quiz.
    const chapters = (await ok(ali, 'GET', `/v1/courses/${courseId}`)).chapters;
    expect(chapters[0].quiz.my_best).toMatchObject({ correct: 3, total: 3, passed: true });
    expect(chapters[1].quiz).toBeNull();
  });
});
