import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { pageQuery } from '../../lib/pagination';
import { idParams, slug, slugParams } from '../../lib/validation';
import * as practice from '../practice/practice.service';
import { chaptersOf, withChapterQuizzes } from './chapters';
import * as learn from './learn.service';

export const learnRoutes: FastifyPluginAsyncZod = async (app) => {
  app.get('/topics', { schema: { querystring: z.object({ field: slug.optional() }) } }, async (request) => ({
    items: await learn.listTopics({ field: request.query.field }),
  }));

  app.get('/topics/:slug', { schema: { params: slugParams } }, async (request) => learn.getTopic(request.params.slug));

  app.get('/learn-items', { schema: { querystring: pageQuery.extend({ topic: slug.optional(), field: slug.optional() }) } }, async (request) => {
    const { topic, field, ...page } = request.query;
    return learn.listLearnItems({ topic, field }, page);
  });

  app.get('/learn-items/:id', { schema: { params: idParams } }, async (request) =>
    learn.getLearnItem(request.auth.userId, request.params.id),
  );

  app.get('/courses', { schema: { querystring: pageQuery.extend({ field: slug.optional() }) } }, async (request) => {
    const { field, ...page } = request.query;
    return learn.listCourses(request.auth.userId, { field }, page);
  });

  // The course with its steps, its chapters (each with its quiz, or null) and its exam (null when it
  // has none), so the course page needs one call.
  app.get('/courses/:id', { schema: { params: idParams } }, async (request) => {
    const { userId } = request.auth;
    const course = await learn.getCourse(userId, request.params.id);
    const [exam, chapterQuizzes] = await Promise.all([
      practice.getCourseExam(userId, request.params.id),
      practice.listChapterQuizzes(userId, request.params.id),
    ]);
    return { ...course, chapters: withChapterQuizzes(chaptersOf(course.items), chapterQuizzes), exam };
  });

  app.put(
    '/courses/:id/progress',
    { schema: { params: idParams, body: z.object({ last_position: z.number().int().min(0).max(1000) }) } },
    async (request) => learn.saveProgress(request.auth.userId, request.params.id, request.body.last_position),
  );

  /** A free outside course (external_url, no steps): "I finished this". Pays XP once. */
  app.put('/courses/:id/complete', { schema: { params: idParams } }, async (request) =>
    learn.completeExternalCourse(request.auth.userId, request.params.id),
  );

  app.delete('/courses/:id/complete', { schema: { params: idParams } }, async (request, reply) => {
    await learn.uncompleteExternalCourse(request.auth.userId, request.params.id);
    return reply.status(204).send();
  });

  app.get('/me/courses', { schema: { querystring: pageQuery } }, async (request) =>
    learn.listMyCourses(request.auth.userId, request.query),
  );

  // ----- Learn before reading (A13) -----
  app.put('/topics/:slug/known', { schema: { params: slugParams } }, async (request, reply) => {
    await learn.markTopicKnown(request.auth.userId, request.params.slug);
    return reply.status(204).send();
  });

  app.delete('/topics/:slug/known', { schema: { params: slugParams } }, async (request, reply) => {
    await learn.unmarkTopicKnown(request.auth.userId, request.params.slug);
    return reply.status(204).send();
  });

  app.put('/learn-items/:id/complete', { schema: { params: idParams } }, async (request) =>
    learn.completeLearnItem(request.auth.userId, request.params.id),
  );

  app.delete('/learn-items/:id/complete', { schema: { params: idParams } }, async (request, reply) => {
    await learn.uncompleteLearnItem(request.auth.userId, request.params.id);
    return reply.status(204).send();
  });
};
