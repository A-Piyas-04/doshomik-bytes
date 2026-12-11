import { sql } from 'kysely';
import type { Db } from '../../db';
import { recountXp } from './xp.service';

/**
 * Pays the XP that activity from before migration 008 would have earned, then sets totals and
 * level aliases. Safe to run any number of times: it uses the same keys as xpFor, so nothing is
 * paid twice, and it sends no notifications. Each row keeps the time of the activity itself.
 *
 * Not backfilled: practice.answered, whose daily cap can't be replayed fairly. Paused rules and
 * rules that pay 0 are skipped.
 */
export async function backfillXp(trx: Db): Promise<void> {
  // Lessons and notes finished, wherever they were opened.
  await sql`
    INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key, learn_item_id, created_at)
    SELECT c.user_id, r.id, r.xp, 'learn_item:' || c.learn_item_id, c.learn_item_id, c.completed_at
    FROM learn_item_completions c
    JOIN xp_rules r ON r.code = 'learn_item.completed' AND r.is_active AND r.xp > 0
    ON CONFLICT ON CONSTRAINT xp_events_once DO NOTHING`.execute(trx);

  // Courses finished: ours, and free outside ones marked finished.
  await sql`
    INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key, course_id, created_at)
    SELECT p.user_id, r.id, r.xp, 'course:' || p.course_id, p.course_id, p.completed_at
    FROM course_progress p
    JOIN courses c ON c.id = p.course_id
    JOIN xp_rules r ON r.is_active AND r.xp > 0
      AND r.code = CASE WHEN c.external_url IS NULL THEN 'course.completed' ELSE 'external_course.completed' END
    WHERE p.completed_at IS NOT NULL
    ON CONFLICT ON CONSTRAINT xp_events_once DO NOTHING`.execute(trx);

  // Halfway through one of our courses of 2 published steps or more.
  await sql`
    WITH steps AS (
      SELECT ci.course_id, count(*) AS n
      FROM course_items ci JOIN learn_items li ON li.id = ci.item_id AND li.status = 'published'
      GROUP BY ci.course_id)
    INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key, course_id, created_at)
    SELECT p.user_id, r.id, r.xp, 'course:' || p.course_id, p.course_id, p.updated_at
    FROM course_progress p
    JOIN steps s ON s.course_id = p.course_id
    JOIN courses c ON c.id = p.course_id AND c.external_url IS NULL
    JOIN xp_rules r ON r.code = 'course.halfway' AND r.is_active AND r.xp > 0
    WHERE s.n >= 2 AND (p.last_position * 2 >= s.n OR p.completed_at IS NOT NULL)
    ON CONFLICT ON CONSTRAINT xp_events_once DO NOTHING`.execute(trx);

  // The first right answer to each question.
  await sql`
    INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key, question_id, created_at)
    SELECT DISTINCT ON (a.user_id, a.question_id) a.user_id, r.id, r.xp, 'question:' || a.question_id, a.question_id, a.created_at
    FROM question_attempts a
    JOIN xp_rules r ON r.code = 'practice.first_correct' AND r.is_active AND r.xp > 0
    WHERE a.is_correct
    ORDER BY a.user_id, a.question_id, a.created_at
    ON CONFLICT ON CONSTRAINT xp_events_once DO NOTHING`.execute(trx);

  // Quiz runs finished with every question answered, with every answer right, and course exams and chapter quizzes passed.
  await sql`
    INSERT INTO xp_events (user_id, rule_id, amount, dedupe_key, quiz_id, created_at)
    SELECT DISTINCT ON (a.user_id, a.quiz_id, r.id) a.user_id, r.id, r.xp, 'quiz:' || a.quiz_id, a.quiz_id, a.finished_at
    FROM quiz_attempts a
    JOIN quizzes qz ON qz.id = a.quiz_id
    JOIN xp_rules r ON r.is_active AND r.xp > 0
      AND ((r.code = 'quiz.completed' AND a.answered_count = a.question_count)
        OR (r.code = 'quiz.perfect' AND a.correct_count = a.question_count)
        OR (r.code = 'course_exam.passed' AND a.passed AND qz.kind = 'course')
        OR (r.code = 'chapter_quiz.passed' AND a.passed AND qz.kind = 'chapter'))
    WHERE a.finished_at IS NOT NULL AND a.question_count > 0
    ORDER BY a.user_id, a.quiz_id, r.id, a.finished_at
    ON CONFLICT ON CONSTRAINT xp_events_once DO NOTHING`.execute(trx);

  await recountXp(trx);
}
