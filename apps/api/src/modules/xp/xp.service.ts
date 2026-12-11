import type { XpRuleCode } from '@doshomik/shared';
import { sql, type RawBuilder } from 'kysely';
import { env } from '../../config/env';
import { db, type Db } from '../../db';
import { isPgError, PgError } from '../../db/errors';
import { badRequest, conflict, found, notFound } from '../../lib/errors';
import { emit } from '../../lib/outbox';
import { fetchPage, type PageQuery } from '../../lib/pagination';

// XP, levels and aliases (migration 008).
//
// xp_rules says what pays and how much; xp_events records every award; user_xp keeps the total
// and the alias the user shows. A level is derived from the total, never stored. Every award goes
// through awardXp, in the same transaction as the action that earned it.

/** An alias as other responses carry it. */
export interface TitleRef {
  slug: string;
  name: string;
  name_bn: string;
}

/** What an action earned, returned by every endpoint that can pay XP. */
export interface XpGain {
  awarded: number;
  total: number;
  level: number;
  /** Set when this award reached a new level: the highest one, with the alias it unlocked. */
  level_up: { level: number; title: TitleRef } | null;
}

/** The XP line on a profile: the total, the level and the alias shown. */
export interface XpSummary {
  total: number;
  level: number;
  title: TitleRef;
}

/** What an award was for, shown in the history. At most one. */
export interface XpTarget {
  learnItemId?: number;
  courseId?: number;
  questionId?: number;
  quizId?: number;
}

export interface Award {
  rule: XpRuleCode;
  /** What is rewarded. The same user, rule and key pay only once, ever. */
  key: string;
  target?: XpTarget;
  /** Only for staff.grant; every other rule pays its own `xp`. */
  amount?: number;
  note?: string;
  grantedBy?: number;
}

/**
 * The awards each action earns. The keys are what makes XP farm-proof: undoing and redoing an
 * action, or answering the same question right again, can't pay twice. xp.backfill.ts uses the
 * same keys.
 */
export const xpFor = {
  learnItem: (id: number): Award => ({ rule: 'learn_item.completed', key: `learn_item:${id}`, target: { learnItemId: id } }),
  courseHalfway: (id: number): Award => ({ rule: 'course.halfway', key: `course:${id}`, target: { courseId: id } }),
  courseCompleted: (id: number): Award => ({ rule: 'course.completed', key: `course:${id}`, target: { courseId: id } }),
  externalCourse: (id: number): Award => ({ rule: 'external_course.completed', key: `course:${id}`, target: { courseId: id } }),
  /** Every practice answer, right or wrong; the rule's daily cap limits it. */
  answer: (attemptId: number, questionId: number): Award => ({
    rule: 'practice.answered',
    key: `question_attempt:${attemptId}`,
    target: { questionId },
  }),
  firstCorrect: (questionId: number): Award => ({ rule: 'practice.first_correct', key: `question:${questionId}`, target: { questionId } }),
  quizCompleted: (quizId: number): Award => ({ rule: 'quiz.completed', key: `quiz:${quizId}`, target: { quizId } }),
  quizPerfect: (quizId: number): Award => ({ rule: 'quiz.perfect', key: `quiz:${quizId}`, target: { quizId } }),
  /** Passing a course's exam, once per exam (a replaced exam can pay again). */
  courseExamPassed: (quizId: number): Award => ({ rule: 'course_exam.passed', key: `quiz:${quizId}`, target: { quizId } }),
  /** Passing a chapter quiz, once per quiz (a replaced quiz can pay again). */
  chapterQuizPassed: (quizId: number): Award => ({ rule: 'chapter_quiz.passed', key: `quiz:${quizId}`, target: { quizId } }),
};

/** The start of today in APP_TIMEZONE: daily caps count XP from here, as practice streaks count days. */
const startOfToday = sql<Date>`date_trunc('day', now() AT TIME ZONE ${env.APP_TIMEZONE}) AT TIME ZONE ${env.APP_TIMEZONE}`;

/** `{ slug, name, name_bn }` of the title aliased `t`. */
const titleRef = (t: string) =>
  sql<TitleRef>`json_build_object('slug', ${sql.ref(`${t}.slug`)}, 'name', ${sql.ref(`${t}.name`)}, 'name_bn', ${sql.ref(`${t}.name_bn`)})`;

/**
 * The XP line of the user whose id is `userIdColumn` (such as 'u.id'), for profiles: total, level
 * and the alias shown (their choice, or their level's). A user who never earned XP is level 0.
 */
export const xpSummary = (userIdColumn: string) => xpSummaryOf(sql.ref(userIdColumn));

const xpSummaryOf = (userId: RawBuilder<unknown> | ReturnType<typeof sql.ref>) => sql<XpSummary>`(
  SELECT json_build_object('total', s.total, 'level', l.level, 'title', ${titleRef('t')})
  FROM (SELECT coalesce(x.total_xp, 0) AS total, x.title_id AS chosen
        FROM (SELECT 1) AS one LEFT JOIN user_xp x ON x.user_id = ${userId}) AS s
  CROSS JOIN LATERAL (SELECT level, title_id FROM levels WHERE min_xp <= s.total ORDER BY min_xp DESC LIMIT 1) AS l
  JOIN titles t ON t.id = coalesce(s.chosen, l.title_id))`;

/**
 * Pays the awards that are due, in the caller's transaction, and returns what they earned.
 *
 * Each award pays its rule's `xp` once per user, rule and key (the ledger's unique key refuses a
 * second row), capped per day where the rule says so. A paused rule pays nothing; the action
 * itself still goes through. Reaching a level grants its alias and, unless `silent`, emits
 * xp.level_up so the worker notifies.
 */
export async function awardXp(trx: Db, userId: number, awards: Award[], options: { silent?: boolean } = {}): Promise<XpGain> {
  // The user's row, created with their first award and locked, so their awards (and the daily
  // caps) add up one at a time.
  await trx.insertInto('user_xp').values({ user_id: userId }).onConflict((oc) => oc.column('user_id').doNothing()).execute();
  const { total_xp: before } = await trx
    .selectFrom('user_xp')
    .select('total_xp')
    .where('user_id', '=', userId)
    .forUpdate()
    .executeTakeFirstOrThrow();

  const codes = [...new Set(awards.map((award) => award.rule))];
  const rules = codes.length
    ? await trx.selectFrom('xp_rules').select(['id', 'code', 'xp', 'daily_cap']).where('code', 'in', codes).where('is_active', '=', true).execute()
    : [];
  const ruleOf = new Map(rules.map((rule) => [rule.code, rule]));

  const row = (award: Award, ruleId: number, amount: number) => ({
    user_id: userId,
    rule_id: ruleId,
    amount,
    dedupe_key: award.key,
    learn_item_id: award.target?.learnItemId ?? null,
    course_id: award.target?.courseId ?? null,
    question_id: award.target?.questionId ?? null,
    quiz_id: award.target?.quizId ?? null,
    granted_by: award.grantedBy ?? null,
    note: award.note ?? null,
  });
  const insert = (rows: ReturnType<typeof row>[]) =>
    trx
      .insertInto('xp_events')
      .values(rows)
      .onConflict((oc) => oc.constraint('xp_events_once').doNothing())
      .returning('amount')
      .execute();

  let awarded = 0;
  const uncapped: ReturnType<typeof row>[] = [];
  const paidToday = new Map<number, number>();
  for (const award of awards) {
    const rule = ruleOf.get(award.rule);
    if (!rule) continue;
    const amount = award.amount ?? rule.xp;
    if (amount === 0) continue;
    if (rule.daily_cap === null) {
      uncapped.push(row(award, rule.id, amount));
      continue;
    }
    // Capped rules go one by one: each award sees what the ones before it paid today.
    if (!paidToday.has(rule.id)) paidToday.set(rule.id, await xpToday(trx, userId, rule.id));
    const paid = paidToday.get(rule.id)!;
    const capped = Math.min(amount, rule.daily_cap - paid);
    if (capped <= 0) continue;
    const [inserted] = await insert([row(award, rule.id, capped)]);
    if (!inserted) continue;
    awarded += inserted.amount;
    paidToday.set(rule.id, paid + inserted.amount);
  }
  if (uncapped.length) awarded += (await insert(uncapped)).reduce((sum, { amount }) => sum + amount, 0);

  const total = before + awarded;
  if (total < 0) throw badRequest('This would take the total below 0 XP', 'XP_BELOW_ZERO');
  if (awarded !== 0) {
    await trx.updateTable('user_xp').set({ total_xp: total, updated_at: new Date() }).where('user_id', '=', userId).execute();
  }

  const [top] = awarded > 0 ? await grantLevelTitles(trx, userId, total) : [];
  if (top && !options.silent) await emit(trx, 'xp.level_up', userId, { level: top.level, title_id: top.title_id });
  return {
    awarded,
    total,
    level: await levelOf(trx, total),
    level_up: top ? { level: top.level, title: { slug: top.slug, name: top.name, name_bn: top.name_bn } } : null,
  };
}

/** XP the user earned from one rule (or from all) since the start of today. */
async function xpToday(trx: Db, userId: number, ruleId?: number): Promise<number> {
  const { n } = await trx
    .selectFrom('xp_events')
    .select(sql<number>`coalesce(sum(amount) FILTER (WHERE amount > 0), 0)::int`.as('n'))
    .where('user_id', '=', userId)
    .where('created_at', '>=', startOfToday)
    .$if(ruleId !== undefined, (qb) => qb.where('rule_id', '=', ruleId!))
    .executeTakeFirstOrThrow();
  return n;
}

async function levelOf(trx: Db, total: number): Promise<number> {
  const { level } = await trx
    .selectFrom('levels')
    .select('level')
    .where('min_xp', '<=', total)
    .orderBy('min_xp', 'desc')
    .limit(1)
    .executeTakeFirstOrThrow();
  return level;
}

/** Grants the aliases of every level the total reaches that the user doesn't hold yet; highest level first. */
async function grantLevelTitles(trx: Db, userId: number, total: number) {
  const { rows } = await sql<{ level: number; title_id: number } & TitleRef>`
    WITH granted AS (
      INSERT INTO user_titles (user_id, title_id, source)
      SELECT ${userId}, l.title_id, 'level' FROM levels l WHERE l.level > 0 AND l.min_xp <= ${total}
      ON CONFLICT DO NOTHING
      RETURNING title_id)
    SELECT l.level, t.id AS title_id, t.slug, t.name, t.name_bn
    FROM granted g JOIN levels l ON l.title_id = g.title_id JOIN titles t ON t.id = g.title_id
    ORDER BY l.level DESC`.execute(trx);
  return rows;
}

/**
 * Sets totals from the ledger and grants any level aliases reached, without notifying. For the
 * backfill, and for a migration that changes thresholds. Everyone when `userIds` is left out.
 */
export async function recountXp(trx: Db, userIds?: number[]): Promise<void> {
  if (userIds?.length === 0) return;
  const only = (column: string) => (userIds ? sql`AND ${sql.ref(column)} IN (${sql.join(userIds)})` : sql``);
  await sql`
    INSERT INTO user_xp (user_id, total_xp)
    SELECT e.user_id, greatest(sum(e.amount), 0) FROM xp_events e WHERE true ${only('e.user_id')} GROUP BY e.user_id
    ON CONFLICT (user_id) DO UPDATE SET total_xp = EXCLUDED.total_xp, updated_at = now()
    WHERE user_xp.total_xp <> EXCLUDED.total_xp`.execute(trx);
  await sql`
    INSERT INTO user_titles (user_id, title_id, source)
    SELECT x.user_id, l.title_id, 'level' FROM user_xp x JOIN levels l ON l.level > 0 AND l.min_xp <= x.total_xp
    WHERE true ${only('x.user_id')}
    ON CONFLICT DO NOTHING`.execute(trx);
}

// ---------- The signed-in user ----------

/** The levels in order, each with its alias. */
function selectLadder(trx: Db = db) {
  return trx
    .selectFrom('levels as l')
    .innerJoin('titles as t', 't.id', 'l.title_id')
    .select(['l.level', 'l.min_xp', 't.slug', 't.name', 't.name_bn', 't.description', 't.description_bn'])
    .orderBy('l.level');
}

type LadderRow = Awaited<ReturnType<ReturnType<typeof selectLadder>['execute']>>[number];
const ladderStep = (row: LadderRow) => ({
  level: row.level,
  min_xp: row.min_xp,
  title: { slug: row.slug, name: row.name, name_bn: row.name_bn, description: row.description, description_bn: row.description_bn },
});

export async function listLevels() {
  return (await selectLadder().execute()).map(ladderStep);
}

/** The ways to earn XP, for the app's info screen: active rules that pay a fixed amount. */
export function listRules() {
  return db
    .selectFrom('xp_rules')
    .select(['code', 'name', 'name_bn', 'xp', 'daily_cap'])
    .where('is_active', '=', true)
    .where('xp', '>', 0)
    .orderBy('id')
    .execute();
}

/** Total, level, the next level and how far to it, XP earned today, and the alias shown. */
export async function getMyXp(userId: number) {
  const mine = await db.selectFrom('user_xp').select(['total_xp', 'title_id']).where('user_id', '=', userId).executeTakeFirst();
  const total = mine?.total_xp ?? 0;
  const ladder = await selectLadder().execute();
  const current = ladder.findLast((step) => step.min_xp <= total)!;
  const next = ladder.find((step) => step.min_xp > total) ?? null;
  const chosen = mine?.title_id
    ? await db.selectFrom('titles').select(['slug', 'name', 'name_bn']).where('id', '=', mine.title_id).executeTakeFirst()
    : undefined;

  return {
    total,
    today: await xpToday(db, userId),
    level: ladderStep(current),
    next_level: next ? { ...ladderStep(next), xp_to_go: next.min_xp - total } : null,
    /** Share of the way from this level to the next, 0–1. 1 at the top level. */
    progress: next ? (total - current.min_xp) / (next.min_xp - current.min_xp) : 1,
    title: chosen ?? { slug: current.slug, name: current.name, name_bn: current.name_bn },
    title_is_automatic: !chosen,
  };
}

/** The user's XP history, newest first, with what each award was for. */
export function listMyXpEvents(userId: number, page: PageQuery) {
  const query = db
    .selectFrom('xp_events as e')
    .innerJoin('xp_rules as r', 'r.id', 'e.rule_id')
    .leftJoin('learn_items as li', 'li.id', 'e.learn_item_id')
    .leftJoin('courses as c', 'c.id', 'e.course_id')
    .leftJoin('questions as q', 'q.id', 'e.question_id')
    .leftJoin('quizzes as qz', 'qz.id', 'e.quiz_id')
    .where('e.user_id', '=', userId)
    .select([
      'e.public_id as id',
      'r.code as rule',
      'r.name',
      'r.name_bn',
      'e.amount',
      'e.note',
      'e.created_at',
      // What it was for, while it is still published; null once it was deleted or taken down.
      sql<{ type: 'learn_item' | 'course' | 'question' | 'quiz'; id: string; title: string } | null>`CASE
        WHEN li.status = 'published' THEN json_build_object('type', 'learn_item', 'id', li.public_id, 'title', li.title)
        WHEN c.status = 'published' THEN json_build_object('type', 'course', 'id', c.public_id, 'title', c.title)
        WHEN q.status = 'published' THEN json_build_object('type', 'question', 'id', q.public_id, 'title', q.prompt)
        WHEN qz.status = 'published' THEN json_build_object('type', 'quiz', 'id', qz.public_id, 'title', qz.title)
      END`.as('target'),
    ]);
  return fetchPage(query, 'e', page);
}

/**
 * Every alias the user holds, with `displayed`: the slug they show. Level 0's alias is everyone's,
 * held since the account was made. `automatic` means they show their current level's alias.
 */
export async function listMyTitles(userId: number) {
  const items = await db
    .selectFrom('titles as t')
    .leftJoin('levels as l', 'l.title_id', 't.id')
    .leftJoin('user_titles as ut', (join) => join.onRef('ut.title_id', '=', 't.id').on('ut.user_id', '=', userId))
    .where((eb) => eb.or([eb('ut.user_id', 'is not', null), eb('l.level', '=', 0)]))
    .select([
      't.slug',
      't.name',
      't.name_bn',
      't.description',
      't.description_bn',
      'l.level',
      sql<string>`coalesce(ut.source, 'level')`.as('source'),
      sql<Date>`coalesce(ut.unlocked_at, (SELECT created_at FROM users WHERE id = ${userId}))`.as('unlocked_at'),
    ])
    .orderBy(sql`l.level IS NULL`)
    .orderBy('l.level')
    .orderBy('ut.unlocked_at')
    .execute();

  const summary = await db.selectNoFrom(xpSummaryOf(sql`${userId}`).as('xp')).executeTakeFirstOrThrow();
  const chosen = await db.selectFrom('user_xp').select('title_id').where('user_id', '=', userId).executeTakeFirst();
  return { items, displayed: summary.xp.title.slug, automatic: !chosen?.title_id };
}

/** Which alias the user shows: one they hold, or null for their current level's. */
export async function setDisplayedTitle(userId: number, titleSlug: string | null): Promise<void> {
  let titleId: number | null = null;
  if (titleSlug !== null) {
    const title = found(
      await db
        .selectFrom('titles as t')
        .leftJoin('levels as l', 'l.title_id', 't.id')
        .leftJoin('user_titles as ut', (join) => join.onRef('ut.title_id', '=', 't.id').on('ut.user_id', '=', userId))
        .select(['t.id', sql<boolean>`ut.user_id IS NOT NULL OR l.level = 0`.as('held')])
        .where('t.slug', '=', titleSlug)
        .executeTakeFirst(),
      'Title',
    );
    if (!title.held) throw badRequest('You have not unlocked this alias yet', 'TITLE_LOCKED');
    titleId = title.id;
  }
  await db
    .insertInto('user_xp')
    .values({ user_id: userId, title_id: titleId })
    .onConflict((oc) => oc.column('user_id').doUpdateSet({ title_id: titleId, updated_at: new Date() }))
    .execute();
}

// ---------- Staff ----------

/** Resolves an alias by slug, for the admin routes. */
export async function titleBySlug(trx: Db, titleSlug: string) {
  return found(
    await trx
      .selectFrom('titles as t')
      .leftJoin('levels as l', 'l.title_id', 't.id')
      .select(['t.id', 'l.level'])
      .where('t.slug', '=', titleSlug)
      .executeTakeFirst(),
    'Title',
  );
}

/**
 * Gives the user an alias by hand (source 'staff'), and notifies them through the worker. Level
 * aliases come only with their level. Returns false when they already held it.
 */
export async function grantTitle(trx: Db, userId: number, titleSlug: string, grantedBy: number): Promise<boolean> {
  const title = await titleBySlug(trx, titleSlug);
  if (title.level !== null) throw badRequest('Level aliases come with their level', 'LEVEL_TITLE');
  const granted = await trx
    .insertInto('user_titles')
    .values({ user_id: userId, title_id: title.id, source: 'staff', granted_by: grantedBy })
    .onConflict((oc) => oc.columns(['user_id', 'title_id']).doNothing())
    .returning('title_id')
    .executeTakeFirst();
  if (granted) await emit(trx, 'title.granted', userId, { title_id: title.id });
  return granted !== undefined;
}

/** Takes back an alias staff granted. If the user was showing it, they go back to their level's. */
export async function revokeTitle(trx: Db, userId: number, titleSlug: string): Promise<void> {
  const title = await titleBySlug(trx, titleSlug);
  if (title.level !== null) throw badRequest('Level aliases are never taken away', 'LEVEL_TITLE');
  const revoked = await trx
    .deleteFrom('user_titles')
    .where('user_id', '=', userId)
    .where('title_id', '=', title.id)
    .where('source', '=', 'staff')
    .executeTakeFirst();
  if (revoked.numDeletedRows === 0n) throw notFound('Granted title');
  await trx.updateTable('user_xp').set({ title_id: null, updated_at: new Date() }).where('user_id', '=', userId).where('title_id', '=', title.id).execute();
}

/** Creates an alias staff can grant. Unique slugs. */
export async function insertTitle(
  trx: Db,
  values: { slug: string; name: string; name_bn: string; description: string | null; description_bn: string | null; updated_by: number },
) {
  try {
    return await trx
      .insertInto('titles')
      .values(values)
      .returning(['slug', 'name', 'name_bn', 'description', 'description_bn', 'id'])
      .executeTakeFirstOrThrow();
  } catch (error) {
    if (isPgError(error, PgError.uniqueViolation)) throw conflict('An alias with that slug exists', 'SLUG_TAKEN');
    throw error;
  }
}
