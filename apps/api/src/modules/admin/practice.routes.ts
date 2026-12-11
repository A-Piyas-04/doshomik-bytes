import { QUESTION_KINDS, QUIZ_KINDS, QUIZ_TIME_LIMIT_MAX_SECONDS, QUIZ_TIME_LIMIT_MIN_SECONDS, type QuizKind } from '@doshomik/shared';
import { sql } from 'kysely';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, type Db } from '../../db';
import { audit } from '../../lib/audit';
import { badRequest, found } from '../../lib/errors';
import { fetchPage } from '../../lib/pagination';
import { idParams, optionalText, publicId, slug, text, uniqueIds, updateOf } from '../../lib/validation';
import { topicRef } from '../learn/learn.service';
import { adminListQuery, contentId, idsInOrder, lifecycleRoutes, slugToId } from './content';

const QuestionFields = z.object({
  topic: slug,
  kind: z.enum(QUESTION_KINDS),
  prompt: text(2000),
  options: z.array(text(500)).max(10).nullish(), // MCQ choices
  answer: text(1000), // MCQ: the correct option's text
  explanation: optionalText(5000),
});

/** MCQs need two or more options, and the answer must be one of them. Short questions have no options. */
const Question = QuestionFields.superRefine((question, ctx) => {
  if (question.kind !== 'mcq') return;
  if (!question.options || question.options.length < 2) {
    ctx.addIssue({ code: 'custom', path: ['options'], message: 'MCQs need at least two options' });
  } else if (!question.options.includes(question.answer)) {
    ctx.addIssue({ code: 'custom', path: ['answer'], message: 'The answer must be one of the options' });
  }
}).transform((question) => ({ ...question, options: question.kind === 'mcq' ? question.options! : null }));

/**
 * A quiz of one kind (fixed once created):
 *   concept  `topic` optional, no course
 *   chapter  `course` and `topic`, a concept of the course's lessons (one live quiz per chapter)
 *   course   `course`, no topic: the course's exam (one live exam per course)
 * Without `kind`, a quiz with a course is its exam and any other a concept quiz, as before
 * migration 014. Archive a chapter's quiz or a course's exam before making another.
 * `pass_percent` defaults to 70; `time_limit_seconds` null means untimed.
 */
const QuizBody = z.object({
  title: text(200),
  kind: z.enum(QUIZ_KINDS).optional(),
  topic: slug.nullish(),
  course: publicId.nullish(),
  pass_percent: z.number().int().min(1).max(100).optional(),
  time_limit_seconds: z.number().int().min(QUIZ_TIME_LIMIT_MIN_SECONDS).max(QUIZ_TIME_LIMIT_MAX_SECONDS).nullish(),
});

/**
 * Refuses targets that don't fit the kind: a course on a concept quiz, a topic on an exam, a
 * chapter quiz without both, or one whose concept isn't taught in its course. Draft lessons count,
 * so staff can build a course and its quizzes before publishing.
 */
async function checkTargets(trx: Db, kind: QuizKind, topicId: number | null, courseId: number | null): Promise<void> {
  if (kind === 'concept' && courseId !== null) {
    throw badRequest('A concept quiz has no course: use kind "chapter" for a chapter quiz', 'CONCEPT_WITH_COURSE');
  }
  if (kind === 'course' && courseId === null) throw badRequest('A course exam needs its course', 'EXAM_WITHOUT_COURSE');
  if (kind === 'course' && topicId !== null) {
    throw badRequest('A course exam has no topic: give either topic or course, or kind "chapter" for a chapter quiz', 'EXAM_WITH_TOPIC');
  }
  if (kind !== 'chapter') return;
  if (courseId === null || topicId === null) throw badRequest('A chapter quiz needs its course and its chapter\'s topic', 'CHAPTER_TARGETS');
  const lesson = await trx
    .selectFrom('course_items as ci')
    .innerJoin('learn_items as li', 'li.id', 'ci.item_id')
    .select('ci.item_id')
    .where('ci.course_id', '=', courseId)
    .where('li.topic_id', '=', topicId)
    .executeTakeFirst();
  if (!lesson) throw badRequest('No lesson of this course is on that topic, so it has no such chapter', 'TOPIC_NOT_IN_COURSE');
}

/** The internal id of one of our courses (an outside course has no steps to quiz on); undefined and null pass through. */
async function examCourseId<T extends string | null | undefined>(trx: Db, coursePublicId: T): Promise<T extends string ? number : T> {
  if (coursePublicId === undefined || coursePublicId === null) return coursePublicId as never;
  const course = await trx.selectFrom('courses').select(['id', 'external_url']).where('public_id', '=', coursePublicId).executeTakeFirst();
  if (!course) throw badRequest(`Unknown course: ${coursePublicId}`, 'UNKNOWN_REFERENCE');
  if (course.external_url) throw badRequest('An outside course has no exam or chapter quizzes', 'EXTERNAL_COURSE');
  return course.id as never;
}

/** Staff view of questions: includes answers, explanations and status. */
const selectQuestions = () =>
  db
    .selectFrom('questions as q')
    .innerJoin('topics as t', 't.id', 'q.topic_id')
    .select(['q.public_id as id', 'q.status', 't.slug as topic', 'q.kind', 'q.prompt', 'q.options', 'q.answer', 'q.explanation', 'q.published_at', 'q.updated_at']);

const selectQuizzes = () =>
  db
    .selectFrom('quizzes as qz')
    .leftJoin('topics as t', 't.id', 'qz.topic_id')
    .leftJoin('courses as c', 'c.id', 'qz.course_id')
    .select([
      'qz.public_id as id',
      'qz.status',
      'qz.title',
      sql<QuizKind>`qz.kind`.as('kind'),
      topicRef('t').as('topic'),
      sql<{ id: string; title: string } | null>`CASE WHEN c.id IS NULL THEN NULL ELSE json_build_object('id', c.public_id, 'title', c.title) END`.as('course'),
      'qz.pass_percent',
      'qz.time_limit_seconds',
      'qz.created_at',
      'qz.updated_at',
    ]);

export const adminPracticeRoutes: FastifyPluginAsyncZod = async (app) => {
  // ----- Questions -----
  app.get(
    '/questions',
    { schema: { querystring: adminListQuery.omit({ cursor: true, limit: true }).extend({ topic: slug.optional() }) } },
    async (request) => ({
      items: await selectQuestions()
        .$if(request.query.topic !== undefined, (qb) => qb.where('t.slug', '=', request.query.topic!))
        .$if(request.query.status !== undefined, (qb) => qb.where('q.status', '=', request.query.status!))
        .orderBy('q.id')
        .execute(),
    }),
  );

  app.post('/questions', { schema: { body: Question } }, async (request, reply) => {
    const questionPublicId = await db.transaction().execute(async (trx) => {
      const { topic, ...fields } = request.body;
      const row = await trx
        .insertInto('questions')
        .values({ ...fields, topic_id: await slugToId(trx, 'topics', topic), created_by: request.auth.userId, updated_by: request.auth.userId })
        .returning(['id', 'public_id'])
        .executeTakeFirstOrThrow();
      await audit(trx, request, { action: 'question.create', entityType: 'question', entityId: row.id, changes: request.body });
      return row.public_id;
    });
    return reply.status(201).send(await selectQuestions().where('q.public_id', '=', questionPublicId).executeTakeFirstOrThrow());
  });

  // The update is merged with the stored question and checked as a whole.
  app.patch('/questions/:id', { schema: { params: idParams, body: updateOf(QuestionFields) } }, async (request) => {
    const { id: _, status: __, published_at: ___, updated_at: ____, ...current } = found(
      await selectQuestions().where('q.public_id', '=', request.params.id).executeTakeFirst(),
      'Question',
    );
    const { topic, ...question } = Question.parse({ ...current, ...request.body });
    await db.transaction().execute(async (trx) => {
      const id = await contentId(trx, 'questions', request.params.id);
      await trx
        .updateTable('questions')
        .set({ ...question, topic_id: await slugToId(trx, 'topics', topic), updated_by: request.auth.userId, updated_at: new Date() })
        .where('id', '=', id)
        .execute();
      await audit(trx, request, { action: 'question.update', entityType: 'question', entityId: id, changes: request.body });
    });
    return selectQuestions().where('q.public_id', '=', request.params.id).executeTakeFirstOrThrow();
  });

  await app.register(lifecycleRoutes('/questions', 'questions'));

  // ----- Quizzes -----
  // kind: one kind only; course: that course's exam and chapter quizzes (any status).
  app.get(
    '/quizzes',
    { schema: { querystring: adminListQuery.extend({ kind: z.enum(QUIZ_KINDS).optional(), course: publicId.optional() }) } },
    async (request) => {
      const { status, kind, course, ...page } = request.query;
      const query = selectQuizzes()
        .$if(status !== undefined, (qb) => qb.where('qz.status', '=', status!))
        .$if(kind !== undefined, (qb) => qb.where('qz.kind', '=', kind!))
        .$if(course !== undefined, (qb) => qb.where('c.public_id', '=', course!));
      return fetchPage(query, 'qz', page);
    },
  );

  app.get('/quizzes/:id', { schema: { params: idParams } }, async (request) => {
    const quiz = found(await selectQuizzes().where('qz.public_id', '=', request.params.id).executeTakeFirst(), 'Quiz');
    const questions = await selectQuestions()
      .innerJoin('quiz_questions as qq', 'qq.question_id', 'q.id')
      .innerJoin('quizzes as qz', 'qz.id', 'qq.quiz_id')
      .where('qz.public_id', '=', request.params.id)
      .orderBy('qq.position')
      .execute();
    return { ...quiz, questions };
  });

  app.post('/quizzes', { schema: { body: QuizBody } }, async (request, reply) => {
    const { title, kind = request.body.course ? 'course' : 'concept', topic, course, pass_percent, time_limit_seconds } = request.body;
    const quizPublicId = await db.transaction().execute(async (trx) => {
      const topicId = (await slugToId(trx, 'topics', topic)) ?? null;
      const courseId = (await examCourseId(trx, course)) ?? null;
      await checkTargets(trx, kind, topicId, courseId);
      const row = await trx
        .insertInto('quizzes')
        .values({
          title,
          kind,
          topic_id: topicId,
          course_id: courseId,
          pass_percent,
          time_limit_seconds,
          created_by: request.auth.userId,
        })
        .returning(['id', 'public_id'])
        .executeTakeFirstOrThrow();
      await audit(trx, request, { action: 'quiz.create', entityType: 'quiz', entityId: row.id, changes: request.body });
      return row.public_id;
    });
    return reply.status(201).send(await selectQuizzes().where('qz.public_id', '=', quizPublicId).executeTakeFirstOrThrow());
  });

  app.patch('/quizzes/:id', { schema: { params: idParams, body: updateOf(QuizBody) } }, async (request) => {
    await db.transaction().execute(async (trx) => {
      const id = await contentId(trx, 'quizzes', request.params.id);
      const { title, kind, topic, course, pass_percent, time_limit_seconds } = request.body;
      const topicId = await slugToId(trx, 'topics', topic);
      const courseId = await examCourseId(trx, course);
      // The kind is fixed; the targets after the change are checked against it as a whole.
      const current = await trx.selectFrom('quizzes').select(['kind', 'topic_id', 'course_id']).where('id', '=', id).executeTakeFirstOrThrow();
      if (kind !== undefined && kind !== current.kind) {
        throw badRequest('A quiz keeps its kind: archive it and create one of the other kind', 'QUIZ_KIND_FIXED');
      }
      const nextTopic = topicId === undefined ? current.topic_id : topicId;
      const nextCourse = courseId === undefined ? current.course_id : courseId;
      // Checked only when the topic or course changes, so a title or pass-mark edit still works
      // after the course's lessons moved on, or on a chapter quiz whose topic was deleted.
      if (topicId !== undefined || courseId !== undefined) await checkTargets(trx, current.kind as QuizKind, nextTopic, nextCourse);
      await trx
        .updateTable('quizzes')
        .set({ title, topic_id: topicId, course_id: courseId, pass_percent, time_limit_seconds, updated_at: new Date() })
        .where('id', '=', id)
        .execute();
      await audit(trx, request, { action: 'quiz.update', entityType: 'quiz', entityId: id, changes: request.body });
    });
    return selectQuizzes().where('qz.public_id', '=', request.params.id).executeTakeFirstOrThrow();
  });

  /** Replaces the quiz's questions with `question_ids`, in that order. */
  app.put(
    '/quizzes/:id/questions',
    { schema: { params: idParams, body: z.object({ question_ids: uniqueIds(100) }) } },
    async (request, reply) => {
      await db.transaction().execute(async (trx) => {
        const quizId = await contentId(trx, 'quizzes', request.params.id);
        const questionIds = await idsInOrder(trx, 'questions', request.body.question_ids);
        await trx.deleteFrom('quiz_questions').where('quiz_id', '=', quizId).execute();
        if (questionIds.length) {
          await trx
            .insertInto('quiz_questions')
            .values(questionIds.map((questionId, index) => ({ quiz_id: quizId, question_id: questionId, position: index + 1 })))
            .execute();
        }
        await audit(trx, request, { action: 'quiz.reorder', entityType: 'quiz', entityId: quizId, changes: request.body });
      });
      return reply.status(204).send();
    },
  );

  await app.register(lifecycleRoutes('/quizzes', 'quizzes'));
};
