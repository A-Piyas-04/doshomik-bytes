// Seeds practice content that is built from what is already in the database: an exam for every
// course, and a concept exam for every concept with enough questions. seed.ts runs the course
// exams on its starter content (production too); demo-content.ts adds the demo question bank
// first and then runs both. Safe to run again: the seed only fills courses and concepts that have
// never had an exam, so staff edits to an exam, and an exam staff archived, are left alone.

import { sql } from 'kysely';
import type { Db } from '../db';
import type { SeedQuestion } from './seed-data';

/** The most questions a seeded exam asks. */
const EXAM_SIZE = 10;
/** A concept needs this many published questions to get its own exam. */
const CONCEPT_EXAM_MIN = 3;
/** Seconds per question in a seeded course exam's time limit. Concept exams are untimed. */
const SECONDS_PER_QUESTION = 60;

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
    .where(({ not, exists, selectFrom }) => not(exists(selectFrom('quizzes as qz').select('qz.id').whereRef('qz.course_id', '=', 'courses.id'))))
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
