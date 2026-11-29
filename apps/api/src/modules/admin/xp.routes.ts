import { XP_GRANT_MAX, XP_NOTE_MAX_LENGTH, XP_RULE_CODES } from '@doshomik/shared';
import { randomUUID } from 'node:crypto';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { db, type Db } from '../../db';
import { audit } from '../../lib/audit';
import { badRequest, found } from '../../lib/errors';
import { idParams, optionalText, slug, slugify, slugParams, text, updateOf } from '../../lib/validation';
import { awardXp, grantTitle, insertTitle, revokeTitle } from '../xp/xp.service';

// Admin-only: XP rules, aliases, and XP or aliases given to one user by hand. Every write is audited.
// Level thresholds change only by migration (re-levelling everyone), so they are read-only here.

const RuleBody = z.object({
  name: text(120),
  name_bn: text(120),
  xp: z.number().int().min(0).max(1000),
  daily_cap: z.number().int().min(1).max(100_000).nullable(), // null: no daily cap
  is_active: z.boolean(), // false pauses the rule: actions still work, they pay nothing
});

/**
 * An alias staff can grant. Aliases are journey or character words, never real roles or
 * credentials ("Researcher", "Expert", "Scholar"…): real researchers use the app, and an alias
 * must not read like a real title.
 */
const TitleBody = z.object({
  slug: slug.optional(), // defaults to one made from the English name
  name: text(60),
  name_bn: text(60),
  description: optionalText(280),
  description_bn: optionalText(280),
});

const GrantBody = z.object({
  amount: z
    .number()
    .int()
    .min(-XP_GRANT_MAX)
    .max(XP_GRANT_MAX)
    .refine((n) => n !== 0, 'Give an amount other than 0'),
  note: text(XP_NOTE_MAX_LENGTH), // why; shown in the user's XP history
});

const selectRules = (trx: Db = db) =>
  trx.selectFrom('xp_rules').select(['code', 'name', 'name_bn', 'xp', 'daily_cap', 'is_active', 'updated_at']).orderBy('id');

const selectTitles = (trx: Db = db) =>
  trx
    .selectFrom('titles as t')
    .leftJoin('levels as l', 'l.title_id', 't.id')
    .select(['t.slug', 't.name', 't.name_bn', 't.description', 't.description_bn', 'l.level', 'l.min_xp', 't.updated_at'])
    .orderBy((eb) => eb.ref('l.level'), (ob) => ob.asc().nullsLast())
    .orderBy('t.id');

const userId = async (trx: Db, publicId: string) =>
  found(await trx.selectFrom('users').select('id').where('public_id', '=', publicId).where('status', '!=', 'deleted').executeTakeFirst(), 'User').id;

export const adminXpRoutes: FastifyPluginAsyncZod = async (app) => {
  // ----- Rules: what earns XP, and how much -----
  app.get('/xp/rules', async () => ({ items: await selectRules().execute() }));

  app.patch(
    '/xp/rules/:code',
    { schema: { params: z.object({ code: z.enum(XP_RULE_CODES) }), body: updateOf(RuleBody) } },
    async (request) => {
      if (request.params.code === 'staff.grant' && (request.body.xp !== undefined || request.body.daily_cap !== undefined)) {
        throw badRequest('Staff grants set their amount on each grant', 'STAFF_GRANT_AMOUNT');
      }
      return db.transaction().execute(async (trx) => {
        const rule = await trx
          .updateTable('xp_rules')
          .set({ ...request.body, updated_at: new Date(), updated_by: request.auth.userId })
          .where('code', '=', request.params.code)
          .returning('id')
          .executeTakeFirstOrThrow();
        await audit(trx, request, { action: 'xp_rule.update', entityType: 'xp_rule', entityId: rule.id, changes: request.body });
        return selectRules(trx).where('id', '=', rule.id).executeTakeFirstOrThrow();
      });
    },
  );

  // ----- Aliases -----
  app.get('/titles', async () => ({ items: await selectTitles().execute() }));

  /** An alias to grant by hand. Level aliases come from migrations. */
  app.post('/titles', { schema: { body: TitleBody } }, async (request, reply) => {
    const { slug: given, ...names } = request.body;
    const titleSlug = given ?? slugify(names.name);
    if (!titleSlug) throw badRequest('This name has no letters a–z: give the alias a slug', 'SLUG_REQUIRED');
    const title = await db.transaction().execute(async (trx) => {
      const row = await insertTitle(trx, {
        slug: titleSlug,
        name: names.name,
        name_bn: names.name_bn,
        description: names.description ?? null,
        description_bn: names.description_bn ?? null,
        updated_by: request.auth.userId,
      });
      await audit(trx, request, { action: 'title.create', entityType: 'title', entityId: row.id, changes: request.body });
      return selectTitles(trx).where('t.id', '=', row.id).executeTakeFirstOrThrow();
    });
    return reply.status(201).send(title);
  });

  /** Renames an alias (level ones too). The slug stays: the app and notifications refer to it. */
  app.patch('/titles/:slug', { schema: { params: slugParams, body: updateOf(TitleBody.omit({ slug: true })) } }, async (request) =>
    db.transaction().execute(async (trx) => {
      const row = found(
        await trx
          .updateTable('titles')
          .set({ ...request.body, updated_at: new Date(), updated_by: request.auth.userId })
          .where('slug', '=', request.params.slug)
          .returning('id')
          .executeTakeFirst(),
        'Title',
      );
      await audit(trx, request, { action: 'title.update', entityType: 'title', entityId: row.id, changes: request.body });
      return selectTitles(trx).where('t.id', '=', row.id).executeTakeFirstOrThrow();
    }),
  );

  // ----- One user -----
  /** Adds or takes away XP, with a reason the user sees in their history. The total never goes below 0. */
  app.post('/users/:id/xp', { schema: { params: idParams, body: GrantBody } }, async (request, reply) => {
    const xp = await db.transaction().execute(async (trx) => {
      const id = await userId(trx, request.params.id);
      const gain = await awardXp(trx, id, [
        { rule: 'staff.grant', key: `staff:${randomUUID()}`, amount: request.body.amount, note: request.body.note, grantedBy: request.auth.userId },
      ]);
      if (gain.awarded === 0) throw badRequest('Staff grants are switched off (xp_rules: staff.grant)', 'RULE_INACTIVE');
      await audit(trx, request, { action: 'user.xp_grant', entityType: 'user', entityId: id, changes: request.body });
      return gain;
    });
    return reply.status(201).send({ xp });
  });

  /** Grants an alias staff created. The user is notified. */
  app.put('/users/:id/titles/:slug', { schema: { params: idParams.extend(slugParams.shape) } }, async (request, reply) => {
    await db.transaction().execute(async (trx) => {
      const id = await userId(trx, request.params.id);
      const granted = await grantTitle(trx, id, request.params.slug, request.auth.userId);
      if (granted) await audit(trx, request, { action: 'user.title_grant', entityType: 'user', entityId: id, changes: { title: request.params.slug } });
    });
    return reply.status(204).send();
  });

  /** Takes back an alias staff granted. Level aliases are never taken away. */
  app.delete('/users/:id/titles/:slug', { schema: { params: idParams.extend(slugParams.shape) } }, async (request, reply) => {
    await db.transaction().execute(async (trx) => {
      const id = await userId(trx, request.params.id);
      await revokeTitle(trx, id, request.params.slug);
      await audit(trx, request, { action: 'user.title_revoke', entityType: 'user', entityId: id, changes: { title: request.params.slug } });
    });
    return reply.status(204).send();
  });
};
