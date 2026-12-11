// Seeds practice content that is built from what is already in the database: an exam for every
// course, a quiz after every chapter of a course, and a concept exam for every concept with enough
// questions. seed.ts runs the course exams and chapter quizzes on its starter content (production
// too); demo-content.ts adds the demo question bank first and then runs all three. Safe to run
// again: the seed only fills courses, chapters and concepts that have never had one, so staff
// edits, and quizzes staff archived, are left alone.

import { sql } from 'kysely';
import type { Db } from '../db';
import { chaptersOf } from '../modules/learn/chapters';
import type { SeedQuestion } from './seed-data';

/** The most questions a seeded exam asks. */
const EXAM_SIZE = 10;
/** A concept needs this many published questions to get its own exam. */
const CONCEPT_EXAM_MIN = 3;
/** Seconds per question in a seeded course exam's time limit. Concept exams and chapter quizzes are untimed. */
const SECONDS_PER_QUESTION = 60;
/** The most questions a seeded chapter quiz asks: a short check, not an exam. */
const CHAPTER_QUIZ_SIZE = 5;
/** A chapter's concept needs this many published questions for the chapter to get a quiz. */
const CHAPTER_QUIZ_MIN = 2;
/**
 * A seeded chapter quiz's pass mark. Chapters have 3 or 4 questions, and at the default 70% a
 * 3-question quiz would need every answer right; 60% passes 2 of 3, 3 of 4 and 3 of 5.
 */
const CHAPTER_PASS_PERCENT = 60;

/** Adds the questions whose prompt isn't in the database yet. Returns how many were added. */
export async function addQuestions(trx: Db, questions: SeedQuestion[], adminId: number): Promise<number> {
  if (!questions.length) return 0;
  const known = new Set(
    (await trx.selectFrom('questions').select('prompt').where('prompt', 'in', questions.map((q) => q.prompt)).execute()).map((row) => row.prompt),
  );
  const missing = questions.filter((question) => !known.has(question.prompt));
  if (!missing.length) return 0;
  const topics = new Map(
    (await trx.selectFrom('topics').select(['id', 'name']).where('name', 'in', [...new Set(missing.map((q) => q.topic))]).execute()).map((row) => [row.name, row.id]),
  );
  await trx
    .insertInto('questions')
    .values(
      missing.map(({ topic, ...question }) => {
        const topicId = topics.get(topic);
        if (topicId === undefined) throw new Error(`Question "${question.prompt}" names an unknown topic "${topic}"`);
        return {
          ...question,
          options: question.kind === 'mcq' ? question.options : null,
          topic_id: topicId,
          status: 'published',
          published_at: new Date(),
          created_by: adminId,
          updated_by: adminId,
        };
      }),
    )
    .execute();
  return missing.length;
}

/**
 * Gives every published course of ours that has never had an exam one: up to EXAM_SIZE published
 * questions on its lessons' concepts, taken in turn from each concept in course order, so no
 * concept crowds out the rest. The exam is published, passes at the default mark and has a minute
 * per question. A course with an exam, live or archived, is skipped: from then on the exam is
 * staff's to edit or remove (the seed runs in production too). Returns how many exams were added.
 */
export async function ensureCourseExams(trx: Db, adminId: number): Promise<number> {
  const courses = await trx
    .selectFrom('courses')
    .select(['id', 'title'])
    .where('status', '=', 'published')
    .where('external_url', 'is', null)
    .where(({ not, exists, selectFrom }) =>
      not(exists(selectFrom('quizzes as qz').select('qz.id').whereRef('qz.course_id', '=', 'courses.id').where('qz.kind', '=', 'course'))),
    )
    .orderBy('id')
    .execute();
  let added = 0;
  for (const course of courses) {
    const { rows } = await sql<{ topic_id: number; question_id: number }>`
      WITH course_topics AS (
        SELECT li.topic_id, min(ci.position) AS first_position
        FROM course_items ci
        JOIN learn_items li ON li.id = ci.item_id AND li.status = 'published'
        WHERE ci.course_id = ${course.id} AND li.topic_id IS NOT NULL
        GROUP BY li.topic_id
      )
      SELECT q.topic_id, q.id AS question_id
      FROM questions q
      JOIN course_topics ct ON ct.topic_id = q.topic_id
      WHERE q.status = 'published'
      ORDER BY ct.first_position, q.id`.execute(trx);
    const picked = roundRobin(rows, EXAM_SIZE);
    if (!picked.length) continue;

    const { id } = await trx
      .insertInto('quizzes')
      .values({
        title: `Final exam: ${course.title}`,
        kind: 'course',
        course_id: course.id,
        status: 'published',
        time_limit_seconds: Math.max(60, picked.length * SECONDS_PER_QUESTION),
        created_by: adminId,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    await setQuizQuestions(trx, id, picked);
    added++;
  }
  return added;
}

/**
 * Gives each chapter of every published course of ours a quiz, when the course has two chapters or
 * more (a one-chapter course has its exam) and the chapter's concept has at least CHAPTER_QUIZ_MIN
 * published questions: up to CHAPTER_QUIZ_SIZE of them, untimed, passing at CHAPTER_PASS_PERCENT.
 * Chapters are read from the published lessons as the app shows them (chapters.ts). A chapter whose
 * course has ever had a quiz on that concept (an archived one included) is skipped, so staff
 * changes stick. Returns how many quizzes were added.
 */
export async function ensureChapterQuizzes(trx: Db, adminId: number): Promise<number> {
  const { rows: steps } = await sql<{ course_id: number; topic_id: number | null; topic_name: string | null }>`
    SELECT ci.course_id, li.topic_id, t.name AS topic_name
    FROM courses c
    JOIN course_items ci ON ci.course_id = c.id
    JOIN learn_items li ON li.id = ci.item_id AND li.status = 'published'
    LEFT JOIN topics t ON t.id = li.topic_id
    WHERE c.status = 'published' AND c.external_url IS NULL
    ORDER BY ci.course_id, ci.position`.execute(trx);
  const byCourse = new Map<number, typeof steps>();
  for (const step of steps) byCourse.set(step.course_id, [...(byCourse.get(step.course_id) ?? []), step]);

  let added = 0;
  for (const [courseId, courseSteps] of byCourse) {
    const chapters = chaptersOf(
      courseSteps.map((step, index) => ({
        step: index + 1,
        topic: step.topic_id === null ? null : { slug: String(step.topic_id), id: step.topic_id, name: step.topic_name! },
      })),
    );
    if (chapters.length < 2) continue;
    // One quiz per concept, even when the concept fills two chapters (it goes after the later one).
    const topics = new Map(chapters.flatMap((chapter) => (chapter.topic ? [[chapter.topic.id, chapter.topic.name] as const] : [])));
    const { rows: had } = await sql<{ topic_id: number }>`
      SELECT topic_id FROM quizzes WHERE course_id = ${courseId} AND kind = 'chapter' AND topic_id IS NOT NULL`.execute(trx);
    for (const { topic_id } of had) topics.delete(topic_id);

    for (const [topicId, topicName] of topics) {
      const questions = await trx
        .selectFrom('questions')
        .select('id')
        .where('topic_id', '=', topicId)
        .where('status', '=', 'published')
        .orderBy('id')
        .limit(CHAPTER_QUIZ_SIZE)
        .execute();
      if (questions.length < CHAPTER_QUIZ_MIN) continue;
      const { id } = await trx
        .insertInto('quizzes')
        .values({
          title: `${topicName} quiz`,
          kind: 'chapter',
          course_id: courseId,
          topic_id: topicId,
          status: 'published',
          pass_percent: CHAPTER_PASS_PERCENT,
          created_by: adminId,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await setQuizQuestions(trx, id, questions.map((q) => q.id));
      added++;
    }
  }
  return added;
}

/**
 * Gives every concept with at least CONCEPT_EXAM_MIN published questions a published, untimed
 * concept exam ("Softmax check") of up to EXAM_SIZE of them, unless it has ever had a quiz (an
 * archived one included, so a quiz staff removed stays removed). Returns how many were added.
 */
export async function ensureConceptExams(trx: Db, adminId: number): Promise<number> {
  const { rows: topics } = await sql<{ id: number; name: string; question_ids: number[] }>`
    SELECT t.id, t.name, (array_agg(q.id ORDER BY q.id))[1:${EXAM_SIZE}] AS question_ids
    FROM topics t
    JOIN questions q ON q.topic_id = t.id AND q.status = 'published'
    WHERE NOT EXISTS (SELECT 1 FROM quizzes qz WHERE qz.topic_id = t.id AND qz.course_id IS NULL)
    GROUP BY t.id, t.name
    HAVING count(*) >= ${CONCEPT_EXAM_MIN}
    ORDER BY t.name`.execute(trx);
  for (const topic of topics) {
    const { id } = await trx
      .insertInto('quizzes')
      .values({ title: `${topic.name} check`, topic_id: topic.id, status: 'published', created_by: adminId })
      .returning('id')
      .executeTakeFirstOrThrow();
    await setQuizQuestions(trx, id, topic.question_ids);
  }
  return topics.length;
}

/** Up to `size` question ids, one from each topic in turn (rows come grouped by topic, in order). */
function roundRobin(rows: { topic_id: number; question_id: number }[], size: number): number[] {
  const byTopic = new Map<number, number[]>();
  for (const row of rows) byTopic.set(row.topic_id, [...(byTopic.get(row.topic_id) ?? []), row.question_id]);
  const queues = [...byTopic.values()];
  const picked: number[] = [];
  for (let round = 0; picked.length < size && queues.some((queue) => queue.length > round); round++) {
    for (const queue of queues) {
      if (picked.length >= size) break;
      const id = queue[round];
      if (id !== undefined) picked.push(id);
    }
  }
  return picked;
}

/** Puts `questionIds` on a new quiz, in order. */
async function setQuizQuestions(trx: Db, quizId: number, questionIds: number[]): Promise<void> {
  if (!questionIds.length) return;
  await trx
    .insertInto('quiz_questions')
    .values(questionIds.map((questionId, index) => ({ quiz_id: quizId, question_id: questionId, position: index + 1 })))
    .execute();
}
