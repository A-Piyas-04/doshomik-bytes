import { PRACTICE_IDS_MAX, PRACTICE_MODES, PRACTICE_RESULTS, QUIZ_KINDS } from '@doshomik/shared';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { pageQuery } from '../../lib/pagination';
import { perUser } from '../../lib/rate-limits';
import { idParams, publicId, slug, text } from '../../lib/validation';
import * as practice from './practice.service';

/**
 * `ids=a,b,c`: 1 to PRACTICE_IDS_MAX different question ids. A repeated id is dropped, keeping its
 * first place, and empty items (a trailing comma) are ignored.
 */
const questionIds = z
  .string()
  .max(2000)
  .transform((value) => value.split(',').map((id) => id.trim().toLowerCase()).filter(Boolean))
  .pipe(z.array(publicId))
  .transform((ids) => [...new Set(ids)])
  .pipe(z.array(z.string()).min(1, 'Give at least one question id').max(PRACTICE_IDS_MAX, `At most ${PRACTICE_IDS_MAX} question ids`));

// Every filter is optional and they combine (AND). Without any, Random.
const QuestionsQuery = z.object({
  topic: slug.optional(),
  field: slug.optional(), // a learn area: questions from all of its topics
  course: publicId.optional(), // questions on the topics of the course's lessons
  mode: z.enum(PRACTICE_MODES).optional(),
  ids: questionIds.optional(), // exactly these, in this order; `limit` doesn't apply
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const FieldQuery = z.object({ field: slug.optional() });

export const practiceRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/practice/questions', { schema: { querystring: QuestionsQuery } }, async (request) => {
    const { limit, ...filter } = request.query;
    return { items: await practice.listQuestions(request.auth.userId, filter, limit) };
  });

  app.get('/practice/topics', { schema: { querystring: FieldQuery } }, async (request) => ({
    items: await practice.listPracticeTopics(request.auth.userId, request.query),
  }));

  app.get('/me/practice/modes', { schema: { querystring: FieldQuery } }, async (request) =>
    practice.getModes(request.auth.userId, request.query),
  );

  app.post(
    '/practice/questions/:id/answer',
    {
      schema: {
        params: idParams,
        // quiz_attempt: the run this answer belongs to, when taking a quiz (POST /quizzes/:id/attempts).
        body: z.object({ answer: text(1000), quiz_attempt: publicId.optional() }),
      },
    },
    async (request) => practice.checkAnswer(request.auth.userId, request.params.id, request.body.answer, request.body.quiz_attempt),
  );

  app.get(
    '/me/practice/history',
    { schema: { querystring: pageQuery.extend({ result: z.enum(PRACTICE_RESULTS).optional() }) } },
    async (request) => {
      const { result, ...page } = request.query;
      return practice.listHistory(request.auth.userId, { result }, page);
    },
  );

  app.get('/me/practice/stats', async (request) => practice.getStats(request.auth.userId));

  // Concept quizzes and course exams. kind: one of the two; course: that course's exam.
  app.get(
    '/quizzes',
    {
      schema: {
        querystring: pageQuery.extend({ kind: z.enum(QUIZ_KINDS).optional(), topic: slug.optional(), field: slug.optional(), course: publicId.optional() }),
      },
    },
    async (request) => {
      const { kind, topic, field, course, ...page } = request.query;
      return practice.listQuizzes(request.auth.userId, { kind, topic, field, course }, page);
    },
  );

  app.get('/quizzes/:id', { schema: { params: idParams } }, async (request) => practice.getQuiz(request.auth.userId, request.params.id));

  // ----- Quiz runs, scored on the server -----
  app.post('/quizzes/:id/attempts', { config: perUser(20), schema: { params: idParams } }, async (request, reply) =>
    reply.status(201).send(await practice.startQuizAttempt(request.auth.userId, request.params.id)),
  );

  app.post('/quiz-attempts/:id/finish', { schema: { params: idParams } }, async (request) =>
    practice.finishQuizAttempt(request.auth.userId, request.params.id),
  );

  app.get('/me/quiz-attempts', { schema: { querystring: pageQuery.extend({ quiz: publicId.optional() }) } }, async (request) => {
    const { quiz, ...page } = request.query;
    return practice.listMyQuizAttempts(request.auth.userId, { quiz }, page);
  });
};
