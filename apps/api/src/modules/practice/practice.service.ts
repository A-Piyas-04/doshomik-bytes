import { sql } from 'kysely';
import { env } from '../../config/env';
import { db } from '../../db';
import { isPgError, PgError } from '../../db/errors';
import { isPublished } from '../../db/visibility';
import { badRequest, conflict, found } from '../../lib/errors';
import { fetchPage, type PageQuery } from '../../lib/pagination';
import { inArea, topicRef } from '../learn/learn.service';
import { awardXp, xpFor, type Award } from '../xp/xp.service';

/** Published questions as the app shows them: never with the answer or explanation. */
function selectQuestions() {
  return db
    .selectFrom('questions as q')
    .leftJoin('topics as t', 't.id', 'q.topic_id')
    .where(isPublished('q'))
    .select(['q.public_id as id', topicRef('t').as('topic'), 'q.kind', 'q.prompt', 'q.options']);
}

/** Random questions from one topic or one learn area, or from all for "Random". */
export function listQuestions(filter: { topic?: string; field?: string }, limit: number) {
  return selectQuestions()
    .$if(filter.topic !== undefined, (qb) => qb.where('t.slug', '=', filter.topic!))
    .$if(filter.field !== undefined, (qb) => qb.where(inArea('t', filter.field!)))
    .orderBy(sql`random()`) // fine at this volume
    .limit(limit)
    .execute();
}

/**
 * Checks an answer and records the attempt for the user's practice history. With `quizAttemptPublicId`
 * the answer belongs to that quiz run (the caller's, still open, and the question must be in its
 * quiz), once per question. Pays XP for answering (capped per day) and for the first right answer
 * to each question.
 */
export async function checkAnswer(userId: number, questionPublicId: string, answer: string, quizAttemptPublicId?: string) {
  return db.transaction().execute(async (trx) => {
    const question = found(
      await trx
        .selectFrom('questions as q')
        .select(['q.id', 'q.answer', 'q.explanation'])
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
          .select(['id', 'quiz_id', 'finished_at'])
          .where('public_id', '=', quizAttemptPublicId)
          .where('user_id', '=', userId)
          .forUpdate()
          .executeTakeFirst(),
        'Quiz attempt',
      );
      if (run.finished_at) throw conflict('This quiz run is already finished', 'QUIZ_ATTEMPT_FINISHED');
      const inQuiz = await trx
        .selectFrom('quiz_questions')
        .select('question_id')
        .where('quiz_id', '=', run.quiz_id)
        .where('question_id', '=', question.id)
        .executeTakeFirst();
      if (!inQuiz) throw badRequest('This question is not in that quiz', 'NOT_IN_QUIZ');
      quizAttemptId = run.id;
    }

    const correct = normalize(answer) === normalize(question.answer);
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

/** Short answers match regardless of case and extra spaces. */
function normalize(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function listHistory(userId: number, page: PageQuery) {
  const query = db
    .selectFrom('question_attempts as qa')
    .innerJoin('questions as q', 'q.id', 'qa.question_id')
    .leftJoin('topics as t', 't.id', 'q.topic_id')
    .where('qa.user_id', '=', userId)
    .select(['q.public_id as question_id', 'q.prompt', topicRef('t').as('topic'), 'qa.answer', 'qa.is_correct', 'qa.created_at']);
  return fetchPage(query, 'qa', page);
}

/** Accuracy per topic and overall, and the streak of consecutive days with practice. */
export async function getStats(userId: number) {
  const topics = await db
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

  const attempts = topics.reduce((sum, t) => sum + t.attempts, 0);
  const correct = topics.reduce((sum, t) => sum + t.correct, 0);
  return {
    attempts,
    correct,
    accuracy: attempts ? correct / attempts : null,
    streak_days: await streakDays(userId),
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

// ---------- Quizzes: named question sets in a fixed order ----------

function selectQuizzes() {
  return db
    .selectFrom('quizzes as qz')
    .leftJoin('topics as t', 't.id', 'qz.topic_id')
    .where(isPublished('qz'))
    .select((eb) => [
      'qz.public_id as id',
      'qz.title',
      topicRef('t').as('topic'),
      'qz.created_at',
      eb
        .selectFrom('quiz_questions as qq')
        .innerJoin('questions as q', 'q.id', 'qq.question_id')
        .whereRef('qq.quiz_id', '=', 'qz.id')
        .where(isPublished('q'))
        .select(({ fn }) => fn.countAll<number>().as('n'))
        .as('question_count'),
    ]);
}

export function listQuizzes(filter: { topic?: string; field?: string }, page: PageQuery) {
  const query = selectQuizzes()
    .$if(filter.topic !== undefined, (qb) => qb.where('t.slug', '=', filter.topic!))
    .$if(filter.field !== undefined, (qb) => qb.where(inArea('t', filter.field!)));
  return fetchPage(query, 'qz', page);
}

/** A quiz with its questions in order, and the viewer's best finished run (`my_best`, or null). */
export async function getQuiz(viewerId: number, quizPublicId: string) {
  const quiz = found(await selectQuizzes().where('qz.public_id', '=', quizPublicId).executeTakeFirst(), 'Quiz');
  const questions = await selectQuestions()
    .innerJoin('quiz_questions as qq', 'qq.question_id', 'q.id')
    .innerJoin('quizzes as qz', 'qz.id', 'qq.quiz_id')
    .where('qz.public_id', '=', quizPublicId)
    .orderBy('qq.position')
    .execute();
  const best = await db
    .selectFrom('quiz_attempts as a')
    .innerJoin('quizzes as qz', 'qz.id', 'a.quiz_id')
    .where('qz.public_id', '=', quizPublicId)
    .where('a.user_id', '=', viewerId)
    .where('a.finished_at', 'is not', null)
    .select(['a.correct_count as correct', 'a.question_count as total', 'a.finished_at'])
    .orderBy('a.correct_count', 'desc')
    .orderBy('a.finished_at')
    .limit(1)
    .executeTakeFirst();
  return { ...quiz, questions, my_best: best ?? null };
}

// ---------- Quiz runs: taking a quiz, scored on the server ----------

/**
 * Starts a run of a published quiz with at least one published question. Answers then go to
 * POST /practice/questions/:id/answer with this run's id, and the run ends with finishQuizAttempt.
 */
export async function startQuizAttempt(userId: number, quizPublicId: string) {
  const quiz = found(await selectQuizzes().select('qz.id as quiz_id').where('qz.public_id', '=', quizPublicId).executeTakeFirst(), 'Quiz');
  if (!quiz.question_count) throw badRequest('This quiz has no questions yet', 'EMPTY_QUIZ');
  const run = await db
    .insertInto('quiz_attempts')
    .values({ user_id: userId, quiz_id: quiz.quiz_id })
    .returning(['public_id', 'created_at'])
    .executeTakeFirstOrThrow();
  return { id: run.public_id, quiz_id: quizPublicId, started_at: run.created_at, question_count: quiz.question_count };
}

/**
 * Finishes the caller's run and scores it against the quiz's published questions: unanswered
 * questions count as wrong. Pays quiz.completed when every question was answered and quiz.perfect
 * when all were right, each once per quiz. Finishing again returns the same result and pays nothing.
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
    const quiz = await trx.selectFrom('quizzes').select('public_id').where('id', '=', run.quiz_id).executeTakeFirstOrThrow();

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
      result = await trx
        .updateTable('quiz_attempts')
        .set({ finished_at: new Date(), ...score })
        .where('id', '=', run.id)
        .returningAll()
        .executeTakeFirstOrThrow();
      if (score.question_count > 0 && score.answered_count === score.question_count) awards.push(xpFor.quizCompleted(run.quiz_id));
      if (score.question_count > 0 && score.correct_count === score.question_count) awards.push(xpFor.quizPerfect(run.quiz_id));
    }
    return { ...quizAttemptView(result, quiz.public_id), xp: await awardXp(trx, userId, awards) };
  });
}

type QuizAttemptRow = {
  public_id: string;
  created_at: Date;
  finished_at: Date | null;
  question_count: number | null;
  answered_count: number | null;
  correct_count: number | null;
};

function quizAttemptView(run: QuizAttemptRow, quizPublicId: string) {
  return {
    id: run.public_id,
    quiz_id: quizPublicId,
    started_at: run.created_at,
    finished_at: run.finished_at,
    question_count: run.question_count,
    answered_count: run.answered_count,
    correct_count: run.correct_count,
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
    ]);
  return fetchPage(query, 'a', page);
}
