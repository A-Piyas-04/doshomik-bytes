import {
  PRACTICE_IDS_MAX,
  PRACTICE_RECENT_DAYS,
  PRACTICE_RECENT_TOPICS,
  QUIZ_TIME_GRACE_SECONDS,
  type AnswerFormat,
  type PracticeMode,
  type PracticeResult,
  type QuizKind,
} from '@doshomik/shared';
import { sql } from 'kysely';
import { env } from '../../config/env';
import { db } from '../../db';
import { isPgError, PgError } from '../../db/errors';
import { isPublished } from '../../db/visibility';
import { badRequest, conflict, found } from '../../lib/errors';
import { fetchPage, type PageQuery } from '../../lib/pagination';
import { inArea, topicRef } from '../learn/learn.service';
import { awardXp, xpFor, type Award } from '../xp/xp.service';

type TopicRef = { slug: string; name: string; field: string | null };

/** A short answer that is a plain number ("42", "-0.5", "3,14"), after trimming. Valid in Postgres and JS. */
const NUMBER_ANSWER = '^-?[0-9]+([.,][0-9]+)?$';
const plainNumber = new RegExp(NUMBER_ANSWER);

/**
 * How the app asks for the answer of question `q`, without giving it away: null for multiple
 * choice, 'number' when the stored short answer is a plain number (a number keyboard), else 'text'.
 */
const answerFormat = (q: string) =>
  sql<AnswerFormat | null>`CASE WHEN ${sql.ref(`${q}.kind`)} = 'mcq' THEN NULL
    WHEN btrim(${sql.ref(`${q}.answer`)}) ~ ${NUMBER_ANSWER} THEN 'number' ELSE 'text' END`;

/** Published questions with their topic `t`, before choosing columns. */
function publishedQuestions() {
  return db.selectFrom('questions as q').leftJoin('topics as t', 't.id', 'q.topic_id').where(isPublished('q'));
}

/** Published questions as the app shows them: never with the answer or explanation. */
function selectQuestions(base: ReturnType<typeof publishedQuestions> = publishedQuestions()) {
  return base.select([
    'q.public_id as id',
    topicRef('t').as('topic'),
    'q.kind',
    'q.prompt',
    'q.options',
    answerFormat('q').as('answer_format'),
  ]);
}

export interface QuestionFilter {
  topic?: string;
  /** A learn area: questions from all of its topics. */
  field?: string;
  /** A course's public id: questions on the topics of its published lessons. */
  course?: string;
  mode?: PracticeMode;
  /** Question public ids, without repeats; the list keeps this order. */
  ids?: string[];
}

type RecentTopic = { id: number; topic: TopicRef };

/**
 * The viewer's recently studied topics that have published questions, most recent first, at most
 * PRACTICE_RECENT_TOPICS, optionally one learn area's. Studied in the last PRACTICE_RECENT_DAYS days:
 * a lesson marked done (at its completion time), or a lesson reached in a course (at the course's
 * last progress update, a later step counting as more recent than an earlier one).
 */
export async function recentTopics(viewerId: number, field?: string): Promise<RecentTopic[]> {
  const since = () => sql`now() - make_interval(days => ${PRACTICE_RECENT_DAYS})`;
  const { rows } = await sql<RecentTopic>`
    WITH studied AS (
      SELECT li.topic_id, lic.completed_at AS studied_at, 0 AS step
      FROM learn_item_completions lic
      JOIN learn_items li ON li.id = lic.learn_item_id
      WHERE lic.user_id = ${viewerId} AND lic.completed_at > ${since()}
      UNION ALL
      SELECT s.topic_id, cp.updated_at, s.step
      FROM course_progress cp
      CROSS JOIN LATERAL (
        -- Steps are numbered 1..n over the published lessons, as last_position counts them (getCourse).
        SELECT li.topic_id, row_number() OVER (ORDER BY ci.position) AS step
        FROM course_items ci
        JOIN learn_items li ON li.id = ci.item_id AND ${isPublished('li')}
        WHERE ci.course_id = cp.course_id
      ) s
      WHERE cp.user_id = ${viewerId} AND cp.updated_at > ${since()} AND s.step <= cp.last_position
    ),
    latest AS (
      SELECT DISTINCT ON (topic_id) topic_id, studied_at, step
      FROM studied
      WHERE topic_id IS NOT NULL
      ORDER BY topic_id, studied_at DESC, step DESC
    )
    SELECT t.id, ${topicRef('t')} AS topic
    FROM latest l
    JOIN topics t ON t.id = l.topic_id
    WHERE EXISTS (SELECT 1 FROM questions q WHERE q.topic_id = t.id AND ${isPublished('q')})
      AND ${field === undefined ? sql`true` : inArea('t', field)}
    ORDER BY l.studied_at DESC, l.step DESC, t.id
    LIMIT ${PRACTICE_RECENT_TOPICS}`.execute(db);
  return rows;
}

/** The viewer's latest answer to each question they have answered. */
const latestAnswers = (viewerId: number) =>
  db
    .selectFrom('question_attempts')
    .where('user_id', '=', viewerId)
    .distinctOn('question_id')
    .select(['question_id', 'is_correct', 'created_at as answered_at'])
    .orderBy('question_id')
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc');

/** Topics of the published lessons of a published course. An unknown course has none. */
const courseTopics = (coursePublicId: string) =>
  db
    .selectFrom('course_items as ci')
    .innerJoin('courses as c', 'c.id', 'ci.course_id')
    .innerJoin('learn_items as li', 'li.id', 'ci.item_id')
    .where('c.public_id', '=', coursePublicId)
    .where(isPublished('c'))
    .where(isPublished('li'))
    .where('li.topic_id', 'is not', null)
    .select('li.topic_id')
    .$narrowType<{ topic_id: number }>();

/**
 * The published questions a Practice filter picks (filters combine with AND). GET
 * /practice/questions lists them and GET /me/practice/modes counts them, so a mode never offers
 * questions it then doesn't serve. Mode 'recent' needs `recent`, recentTopics() for the same
 * field; mode 'mistakes' joins `last`, the viewer's latest answer, which must be wrong.
 */
function questionPool(viewerId: number, filter: QuestionFilter, recent: RecentTopic[] = []) {
  return publishedQuestions()
    .$if(filter.topic !== undefined, (qb) => qb.where('t.slug', '=', filter.topic!))
    .$if(filter.field !== undefined, (qb) => qb.where(inArea('t', filter.field!)))
    .$if(filter.course !== undefined, (qb) => qb.where('q.topic_id', 'in', courseTopics(filter.course!)))
    .$if(filter.ids !== undefined, (qb) => qb.where('q.public_id', 'in', filter.ids!))
    .$if(filter.mode === 'recent', (qb) =>
      recent.length ? qb.where('q.topic_id', 'in', recent.map((r) => r.id)) : qb.where(sql<boolean>`false`),
    )
    .$if(filter.mode === 'mistakes', (qb) =>
      qb.innerJoin(latestAnswers(viewerId).as('last'), 'last.question_id', 'q.id').where('last.is_correct', '=', false),
    );
}

async function countQuestions(viewerId: number, filter: QuestionFilter, recent?: RecentTopic[]): Promise<number> {
  const row = await questionPool(viewerId, filter, recent)
    .select((eb) => eb.fn.countAll<number>().as('n'))
    .executeTakeFirstOrThrow();
  return row.n;
}

/**
 * Questions for a Practice session. Random, except: `ids` keeps the given order (and returns up
 * to PRACTICE_IDS_MAX, whatever `limit` says); mode 'mistakes' puts the latest wrong answer first.
 */
export async function listQuestions(viewerId: number, filter: QuestionFilter, limit: number) {
  const recent = filter.mode === 'recent' ? await recentTopics(viewerId, filter.field) : [];
  const query = selectQuestions(questionPool(viewerId, filter, recent));
  if (filter.ids !== undefined) {
    return query
      .orderBy(sql`array_position(${filter.ids}::uuid[], q.public_id)`)
      .limit(PRACTICE_IDS_MAX)
      .execute();
  }
  if (filter.mode === 'mistakes') {
    return query.orderBy(sql.ref('last.answered_at'), 'desc').orderBy('q.id', 'desc').limit(limit).execute();
  }
  return query
    .orderBy(sql`random()`) // fine at this volume
    .limit(limit)
    .execute();
}

/**
 * What the Practice tab can offer the viewer now: their recently studied topics and how many
 * questions they hold, and how many questions they last got wrong. `field` narrows both.
 */
export async function getModes(viewerId: number, filter: { field?: string }) {
  const recent = await recentTopics(viewerId, filter.field);
  const [recentCount, mistakesCount] = await Promise.all([
    countQuestions(viewerId, { field: filter.field, mode: 'recent' }, recent),
    countQuestions(viewerId, { field: filter.field, mode: 'mistakes' }),
  ]);
  return {
    recent: { topics: recent.map((r) => r.topic), question_count: recentCount },
    mistakes: { question_count: mistakesCount },
  };
}

/**
 * Concepts to practise: every topic with published questions, by name, with how many and the
 * viewer's answers to that topic's questions (all time, as in getStats). Optionally one learn area's.
 */
export function listPracticeTopics(viewerId: number, filter: { field?: string }) {
  return db
    .selectFrom('topics as t')
    .innerJoin(
      (eb) =>
        eb
          .selectFrom('questions as q')
          .where(isPublished('q'))
          .groupBy('q.topic_id')
          .select((eb) => ['q.topic_id', eb.fn.countAll<number>().as('n')])
          .as('pq'),
      (join) => join.onRef('pq.topic_id', '=', 't.id'),
    )
    .leftJoin(
      (eb) =>
        eb
          .selectFrom('question_attempts as qa')
          .innerJoin('questions as q', 'q.id', 'qa.question_id')
          .where('qa.user_id', '=', viewerId)
          .groupBy('q.topic_id')
          .select([
            'q.topic_id',
            sql<number>`count(*)::int`.as('attempts'),
            sql<number>`count(*) FILTER (WHERE qa.is_correct)::int`.as('correct'),
          ])
          .as('mine'),
      (join) => join.onRef('mine.topic_id', '=', 't.id'),
    )
    .leftJoin('fields as f', 'f.id', 't.field_id')
    .$if(filter.field !== undefined, (qb) => qb.where(inArea('t', filter.field!)))
    .select([
      't.slug',
      't.name',
      'f.slug as field',
      'pq.n as question_count',
      sql<number>`coalesce(mine.attempts, 0)`.as('attempts'),
      sql<number>`coalesce(mine.correct, 0)`.as('correct'),
    ])
    .orderBy('t.name')
    .orderBy('t.slug')
    .execute();
}

/**
 * Checks an answer and records the attempt for the user's practice history. With `quizAttemptPublicId`
 * the answer belongs to that quiz run (the caller's, still open and within its deadline, and the
 * question must be in its quiz), once per question. Pays XP for answering (capped per day) and
 * for the first right answer to each question.
 */
export async function checkAnswer(userId: number, questionPublicId: string, answer: string, quizAttemptPublicId?: string) {
  return db.transaction().execute(async (trx) => {
    const question = found(
      await trx
        .selectFrom('questions as q')
        .select(['q.id', 'q.kind', 'q.answer', 'q.explanation'])
        .where('q.public_id', '=', questionPublicId)
        .where(isPublished('q'))
        .executeTakeFirst(),
      'Question',
    );

    let quizAttemptId: number | null = null;
    if (quizAttemptPublicId !== undefined) {
      // Locked, so the run can't be finished while this answer is being recorded.
      const run = found(
        await trx
          .selectFrom('quiz_attempts')
          .select([
            'id',
            'quiz_id',
            'finished_at',
            // A timed run takes answers until its deadline, plus a little slack for the network.
            sql<boolean>`coalesce(now() > deadline_at + make_interval(secs => ${QUIZ_TIME_GRACE_SECONDS}), false)`.as('late'),
          ])
          .where('public_id', '=', quizAttemptPublicId)
          .where('user_id', '=', userId)
          .forUpdate()
          .executeTakeFirst(),
        'Quiz attempt',
      );
      if (run.finished_at) throw conflict('This quiz run is already finished', 'QUIZ_ATTEMPT_FINISHED');
      if (run.late) throw conflict('Time is up for this run', 'QUIZ_TIME_UP');
      const inQuiz = await trx
        .selectFrom('quiz_questions')
        .select('question_id')
        .where('quiz_id', '=', run.quiz_id)
        .where('question_id', '=', question.id)
        .executeTakeFirst();
      if (!inQuiz) throw badRequest('This question is not in that quiz', 'NOT_IN_QUIZ');
      quizAttemptId = run.id;
    }

    const correct = isRightAnswer(question, answer);
    let attempt: { id: number };
    try {
      attempt = await trx
        .insertInto('question_attempts')
        .values({ user_id: userId, question_id: question.id, answer, is_correct: correct, quiz_attempt_id: quizAttemptId })
        .returning('id')
        .executeTakeFirstOrThrow();
    } catch (error) {
      if (isPgError(error, PgError.uniqueViolation, 'question_attempts_quiz_once')) {
        throw conflict('This question was already answered in this quiz run', 'ALREADY_ANSWERED');
      }
      throw error;
    }

    const awards = [xpFor.answer(attempt.id, question.id), ...(correct ? [xpFor.firstCorrect(question.id)] : [])];
    return { correct, correct_answer: question.answer, explanation: question.explanation, xp: await awardXp(trx, userId, awards) };
  });
}

/**
 * Answers match regardless of case and extra spaces. A short answer that is a plain number also
 * matches with either decimal separator ("3,5" = "3.5"), since a number keyboard types the
 * device's. Still compared as text, so "1" never matches "1,000" and "0.50" doesn't match "0.5".
 */
function isRightAnswer(question: { kind: string; answer: string }, answer: string): boolean {
  const given = normalize(answer);
  const expected = normalize(question.answer);
  if (given === expected) return true;
  return (
    question.kind === 'short' &&
    plainNumber.test(given) &&
    plainNumber.test(expected) &&
    given.replace(',', '.') === expected.replace(',', '.')
  );
}

function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

/**
 * The caller's answers, newest first, optionally only the right or the wrong ones. Each carries the
 * question's answer and explanation: the caller has already answered it.
 */
export function listHistory(userId: number, filter: { result?: PracticeResult }, page: PageQuery) {
  const query = db
    .selectFrom('question_attempts as qa')
    .innerJoin('questions as q', 'q.id', 'qa.question_id')
    .leftJoin('topics as t', 't.id', 'q.topic_id')
    .where('qa.user_id', '=', userId)
    .$if(filter.result !== undefined, (qb) => qb.where('qa.is_correct', '=', filter.result === 'right'))
    .select([
      'q.public_id as question_id',
      'q.prompt',
      topicRef('t').as('topic'),
      'qa.answer',
      'qa.is_correct',
      'q.answer as correct_answer',
      'q.explanation',
      'qa.created_at',
    ]);
  return fetchPage(query, 'qa', page);
}

/** Accuracy per topic and overall, the last 7 days' answers, and the streak of consecutive days with practice. */
export async function getStats(userId: number) {
  const topicsQuery = db
    .selectFrom('question_attempts as qa')
    .innerJoin('questions as q', 'q.id', 'qa.question_id')
    .innerJoin('topics as t', 't.id', 'q.topic_id')
    .where('qa.user_id', '=', userId)
    .groupBy(['t.slug', 't.name'])
    .select([
      't.slug',
      't.name',
      sql<number>`count(*)::int`.as('attempts'),
      sql<number>`count(*) FILTER (WHERE qa.is_correct)::int`.as('correct'),
    ])
    .orderBy('t.name')
    .execute();
  // A rolling 7 days, not the calendar week.
  const weekQuery = db
    .selectFrom('question_attempts')
    .where('user_id', '=', userId)
    .where('created_at', '>', sql<Date>`now() - interval '7 days'`)
    .select([sql<number>`count(*)::int`.as('attempts'), sql<number>`count(*) FILTER (WHERE is_correct)::int`.as('correct')])
    .executeTakeFirstOrThrow();
  const [topics, week, streak] = await Promise.all([topicsQuery, weekQuery, streakDays(userId)]);

  const attempts = topics.reduce((sum, t) => sum + t.attempts, 0);
  const correct = topics.reduce((sum, t) => sum + t.correct, 0);
  return {
    attempts,
    correct,
    accuracy: attempts ? correct / attempts : null,
    streak_days: streak,
    week,
    topics: topics.map((t) => ({ ...t, accuracy: t.correct / t.attempts })),
  };
}

/** Consecutive local days (APP_TIMEZONE) with at least one answer, ending today or yesterday. */
async function streakDays(userId: number): Promise<number> {
  const rows = await db
    .selectFrom('question_attempts')
    .where('user_id', '=', userId)
    .select(sql<string>`to_char((created_at AT TIME ZONE ${env.APP_TIMEZONE})::date, 'YYYY-MM-DD')`.as('day'))
    .distinct()
    .orderBy('day', 'desc')
    .limit(366)
    .execute();

  const today = localDay(new Date());
  let expected = rows[0]?.day === today ? today : shiftDay(today, -1);
  let streak = 0;
  for (const { day } of rows) {
    if (day !== expected) break;
    streak++;
    expected = shiftDay(expected, -1);
  }
  return streak;
}

const localDay = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: env.APP_TIMEZONE }); // YYYY-MM-DD
const shiftDay = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

// ---------- Quizzes and exams: named question sets in a fixed order ----------
//
// Three kinds share one table and one run flow (migrations 011 and 014, stored in quizzes.kind): a
// concept quiz tests one topic (`topic`, optional), a chapter quiz tests one chapter of a course
// (`course` and the chapter's concept `topic`, at most one live quiz per chapter), and a course exam
// tests a whole course (`course`, at most one live exam per course). Every quiz has a pass mark; a
// time limit is optional.

/** The course a chapter quiz or course exam belongs to, with whether the viewer has finished it. */
type CourseRef = { id: string; title: string; field: string | null; completed_by_me: boolean };

/** The viewer's best finished run: passed first, then the most right answers, then the earliest. */
type BestRun = { correct: number; total: number; passed: boolean; finished_at: string };

/** The viewer's finished runs (alias `a`), best first. */
const bestRun = (viewerId: number) =>
  db
    .selectFrom('quiz_attempts as a')
    .where('a.user_id', '=', viewerId)
    .where('a.finished_at', 'is not', null)
    .orderBy('a.passed', 'desc')
    .orderBy('a.correct_count', 'desc')
    .orderBy('a.finished_at')
    .limit(1);

/**
 * Published quizzes the viewer can take, as the app shows them: concept quizzes (topic `t`), and
 * chapter quizzes and course exams (course `c`) while their course is published too. Each carries its kind, pass mark,
 * time limit, published question count and the viewer's best finished run (`my_best`, or null).
 */
function selectQuizzes(viewerId: number) {
  return db
    .selectFrom('quizzes as qz')
    .leftJoin('topics as t', 't.id', 'qz.topic_id')
    .leftJoin('courses as c', 'c.id', 'qz.course_id')
    .where(isPublished('qz'))
    .where(sql<boolean>`(qz.course_id IS NULL OR c.status = 'published')`)
    .select((eb) => [
      'qz.public_id as id',
      'qz.title',
      sql<QuizKind>`qz.kind`.as('kind'),
      topicRef('t').as('topic'),
      sql<CourseRef | null>`CASE WHEN c.id IS NULL THEN NULL ELSE json_build_object(
        'id', c.public_id,
        'title', c.title,
        'field', (SELECT f.slug FROM fields f WHERE f.id = c.field_id),
        'completed_by_me', EXISTS (
          SELECT 1 FROM course_progress cp
          WHERE cp.user_id = ${viewerId} AND cp.course_id = c.id AND cp.completed_at IS NOT NULL)) END`.as('course'),
      'qz.pass_percent',
      'qz.time_limit_seconds',
      'qz.created_at',
      eb
        .selectFrom('quiz_questions as qq')
        .innerJoin('questions as q', 'q.id', 'qq.question_id')
        .whereRef('qq.quiz_id', '=', 'qz.id')
        .where(isPublished('q'))
        .select(({ fn }) => fn.countAll<number>().as('n'))
        .as('question_count'),
      bestRun(viewerId)
        .where('a.quiz_id', '=', sql.ref<number>('qz.id'))
        .select(
          sql<BestRun>`json_build_object('correct', a.correct_count, 'total', a.question_count, 'passed', a.passed, 'finished_at', a.finished_at)`.as(
            'best',
          ),
        )
        .as('my_best'),
    ]);
}

export interface QuizFilter {
  kind?: QuizKind;
  /** A topic slug: that concept's quizzes and chapter quizzes (course exams have no topic). */
  topic?: string;
  /** A learn area: concept quizzes through their topic, chapter quizzes and course exams through their course. */
  field?: string;
  /** A course's public id: its exam and its chapter quizzes. */
  course?: string;
}

/**
 * A quiz with at least one published question. Lists and the course page offer only these: an
 * exam whose questions are all drafts would be a dead end (its run refuses to start, EMPTY_QUIZ).
 * A direct link (getQuiz) still finds it, and its page says it has no questions yet.
 */
const hasQuestions = sql<boolean>`EXISTS (
  SELECT 1 FROM quiz_questions qq JOIN questions q ON q.id = qq.question_id
  WHERE qq.quiz_id = qz.id AND q.status = 'published')`;

/** Published quizzes and exams with questions, newest first, filtered (filters combine with AND). */
export function listQuizzes(viewerId: number, filter: QuizFilter, page: PageQuery) {
  const query = selectQuizzes(viewerId)
    .where(hasQuestions)
    .$if(filter.kind !== undefined, (qb) => qb.where('qz.kind', '=', filter.kind!))
    .$if(filter.topic !== undefined, (qb) => qb.where('t.slug', '=', filter.topic!))
    .$if(filter.field !== undefined, (qb) =>
      // A quiz with a course goes by the course's area, a concept quiz by its topic's.
      qb.where(sql<boolean>`coalesce(c.field_id, t.field_id) = (SELECT id FROM fields WHERE slug = ${filter.field!})`),
    )
    .$if(filter.course !== undefined, (qb) => qb.where('c.public_id', '=', filter.course!));
  return fetchPage(query, 'qz', page);
}

/** A quiz or exam with its questions in order. */
export async function getQuiz(viewerId: number, quizPublicId: string) {
  const quiz = found(await selectQuizzes(viewerId).where('qz.public_id', '=', quizPublicId).executeTakeFirst(), 'Quiz');
  const questions = await selectQuestions()
    .innerJoin('quiz_questions as qq', 'qq.question_id', 'q.id')
    .innerJoin('quizzes as qz', 'qz.id', 'qq.quiz_id')
    .where('qz.public_id', '=', quizPublicId)
    .orderBy('qq.position')
    .execute();
  return { ...quiz, questions };
}

/** A published course's live published exam with questions, as in the quiz list, or null when it has none. */
export async function getCourseExam(viewerId: number, coursePublicId: string) {
  return (
    (await selectQuizzes(viewerId)
      .where('c.public_id', '=', coursePublicId)
      .where('qz.kind', '=', 'course')
      .where(hasQuestions)
      .executeTakeFirst()) ?? null
  );
}

/**
 * A published course's published chapter quizzes with questions, as in the quiz list. The course
 * page places each after its chapter (chapters.ts); one whose concept no longer has a chapter in
 * the course is returned but not placed.
 */
export function listChapterQuizzes(viewerId: number, coursePublicId: string) {
  return selectQuizzes(viewerId)
    .where('c.public_id', '=', coursePublicId)
    .where('qz.kind', '=', 'chapter')
    .where('qz.topic_id', 'is not', null)
    .where(hasQuestions)
    .orderBy('qz.id')
    .execute();
}

// ---------- Quiz runs: taking a quiz or exam, scored on the server ----------

/**
 * Starts a run of a published quiz with at least one published question. A timed quiz fixes the
 * run's deadline now. Answers then go to POST /practice/questions/:id/answer with this run's id,
 * and the run ends with finishQuizAttempt.
 */
export async function startQuizAttempt(userId: number, quizPublicId: string) {
  const quiz = found(
    await selectQuizzes(userId).select('qz.id as quiz_id').where('qz.public_id', '=', quizPublicId).executeTakeFirst(),
    'Quiz',
  );
  if (!quiz.question_count) throw badRequest('This quiz has no questions yet', 'EMPTY_QUIZ');
  const limit = quiz.time_limit_seconds;
  const run = await db
    .insertInto('quiz_attempts')
    .values({ user_id: userId, quiz_id: quiz.quiz_id, deadline_at: limit ? sql<Date>`now() + make_interval(secs => ${limit})` : null })
    .returning(['public_id', 'created_at', 'deadline_at'])
    .executeTakeFirstOrThrow();
  return {
    id: run.public_id,
    quiz_id: quizPublicId,
    started_at: run.created_at,
    deadline_at: run.deadline_at,
    time_limit_seconds: limit,
    pass_percent: quiz.pass_percent,
    question_count: quiz.question_count,
  };
}

/**
 * Finishes the caller's run and scores it against the quiz's published questions: unanswered
 * questions count as wrong, and the run passes at the quiz's pass mark. Pays quiz.completed when
 * every question was answered and quiz.perfect when all were right, each once per quiz, and
 * course_exam.passed or chapter_quiz.passed for passing a course exam or a chapter quiz, once per quiz. Finishing again (also after the
 * deadline) returns the same result and pays nothing.
 */
export async function finishQuizAttempt(userId: number, attemptPublicId: string) {
  return db.transaction().execute(async (trx) => {
    const run = found(
      await trx
        .selectFrom('quiz_attempts')
        .selectAll()
        .where('public_id', '=', attemptPublicId)
        .where('user_id', '=', userId)
        .forUpdate()
        .executeTakeFirst(),
      'Quiz attempt',
    );
    const quiz = await trx
      .selectFrom('quizzes')
      .select(['public_id', 'pass_percent', 'kind'])
      .where('id', '=', run.quiz_id)
      .executeTakeFirstOrThrow();

    let result = run;
    const awards: Award[] = [];
    if (!run.finished_at) {
      const { rows } = await sql<{ question_count: number; answered_count: number; correct_count: number }>`
        SELECT count(*)::int AS question_count,
               count(a.id)::int AS answered_count,
               (count(*) FILTER (WHERE a.is_correct))::int AS correct_count
        FROM quiz_questions qq
        JOIN questions q ON q.id = qq.question_id AND q.status = 'published'
        LEFT JOIN question_attempts a ON a.quiz_attempt_id = ${run.id} AND a.question_id = qq.question_id
        WHERE qq.quiz_id = ${run.quiz_id}`.execute(trx);
      const score = rows[0]!;
      const passed = score.question_count > 0 && score.correct_count * 100 >= quiz.pass_percent * score.question_count;
      result = await trx
        .updateTable('quiz_attempts')
        .set({ finished_at: new Date(), ...score, passed })
        .where('id', '=', run.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      if (score.question_count > 0 && score.answered_count === score.question_count) awards.push(xpFor.quizCompleted(run.quiz_id));
      if (score.question_count > 0 && score.correct_count === score.question_count) awards.push(xpFor.quizPerfect(run.quiz_id));
      if (passed && quiz.kind === 'course') awards.push(xpFor.courseExamPassed(run.quiz_id));
      if (passed && quiz.kind === 'chapter') awards.push(xpFor.chapterQuizPassed(run.quiz_id));
    }
    return { ...quizAttemptView(result, quiz.public_id), pass_percent: quiz.pass_percent, xp: await awardXp(trx, userId, awards) };
  });
}

type QuizAttemptRow = {
  public_id: string;
  created_at: Date;
  deadline_at: Date | null;
  finished_at: Date | null;
  question_count: number | null;
  answered_count: number | null;
  correct_count: number | null;
  passed: boolean | null;
};

function quizAttemptView(run: QuizAttemptRow, quizPublicId: string) {
  return {
    id: run.public_id,
    quiz_id: quizPublicId,
    started_at: run.created_at,
    deadline_at: run.deadline_at,
    finished_at: run.finished_at,
    question_count: run.question_count,
    answered_count: run.answered_count,
    correct_count: run.correct_count,
    passed: run.passed,
  };
}

/** The caller's finished quiz runs, newest first; optionally one quiz's. */
export function listMyQuizAttempts(userId: number, filter: { quiz?: string }, page: PageQuery) {
  const query = db
    .selectFrom('quiz_attempts as a')
    .innerJoin('quizzes as qz', 'qz.id', 'a.quiz_id')
    .where('a.user_id', '=', userId)
    .where('a.finished_at', 'is not', null)
    .$if(filter.quiz !== undefined, (qb) => qb.where('qz.public_id', '=', filter.quiz!))
    .select([
      'a.public_id as id',
      sql<{ id: string; title: string }>`json_build_object('id', qz.public_id, 'title', qz.title)`.as('quiz'),
      'a.created_at as started_at',
      'a.finished_at',
      'a.question_count',
      'a.answered_count',
      'a.correct_count',
      'a.passed',
    ]);
  return fetchPage(query, 'a', page);
}
