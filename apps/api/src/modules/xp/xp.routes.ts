import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { pageQuery } from '../../lib/pagination';
import { slug } from '../../lib/validation';
import * as xp from './xp.service';

// XP, levels and aliases (migration 008). XP itself is earned through the Learn and Practice
// endpoints, which return what they paid as `xp`.

export const xpRoutes: FastifyPluginAsyncZod = async (app) => {
  /** Total, level, the next level and how far to it, today's XP, and the alias shown. */
  app.get('/me/xp', async (request) => xp.getMyXp(request.auth.userId));

  /** The XP history, newest first. */
  app.get('/me/xp/events', { schema: { querystring: pageQuery } }, async (request) => xp.listMyXpEvents(request.auth.userId, request.query));

  /** The aliases the user holds, and the one they show. */
  app.get('/me/titles', async (request) => xp.listMyTitles(request.auth.userId));

  /** Shows one of the user's aliases; null goes back to their current level's. */
  app.put('/me/title', { schema: { body: z.object({ title: slug.nullable() }) } }, async (request, reply) => {
    await xp.setDisplayedTitle(request.auth.userId, request.body.title);
    return reply.status(204).send();
  });

  /** The ladder: every level with the XP it starts at and its alias. */
  app.get('/levels', async () => ({ items: await xp.listLevels() }));

  /** Ways to earn XP and how much each pays. */
  app.get('/xp/rules', async () => ({ items: await xp.listRules() }));
};
