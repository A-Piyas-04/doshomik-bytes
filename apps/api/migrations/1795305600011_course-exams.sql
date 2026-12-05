-- Up Migration

-- Course exams, pass marks and timed runs (docs/prototype-2-implementation-notes.md §2.17).
--
-- Asked for by the owner on 5 Dec 2026: every course has an exam, taken from the course page or
-- from Practice, and Practice offers concept-wise exams. The concept exams are the quizzes that
-- already exist (a quiz on one topic). A course exam is a quiz with a course:
--
--   quizzes.course_id           the course this quiz examines; NULL for a concept quiz. At most one
--                               live (draft or published) exam per course. Deleting the course
--                               deletes its exam, as deleting a quiz deletes its runs
--   quizzes.pass_percent        the share of right answers that passes, 1 to 100 (default 70).
--                               Every quiz has one, so concept quizzes pass or fail too
--   quizzes.time_limit_seconds  NULL = untimed; else 60 s to 3 h
--   quiz_attempts.deadline_at   fixed when the run starts (started + the quiz's limit), so staff
--                               changing the limit never moves a run already under way. Answers
--                               after it (plus a small grace) are refused; finishing is always allowed
--   quiz_attempts.passed        judged at finish against the pass mark of that moment and kept,
--                               like the counts; NULL exactly while the run is open
--
-- Finished runs are backfilled against the default mark of 70%, which every existing quiz has.
-- One XP rule is added: course_exam.passed (40 XP, once per exam).
-- No existing constraint changes.

ALTER TABLE quizzes
  ADD COLUMN course_id bigint REFERENCES courses(id) ON DELETE CASCADE,
  ADD COLUMN pass_percent smallint NOT NULL DEFAULT 70
    CONSTRAINT quizzes_pass_percent_range CHECK (pass_percent BETWEEN 1 AND 100),
  ADD COLUMN time_limit_seconds integer
    CONSTRAINT quizzes_time_limit_range CHECK (time_limit_seconds BETWEEN 60 AND 10800);

-- One live exam per course; archive the old one to replace it. Also serves lookups by course.
CREATE UNIQUE INDEX quizzes_one_exam_per_course ON quizzes (course_id) WHERE course_id IS NOT NULL AND status <> 'archived';

ALTER TABLE quiz_attempts
  ADD COLUMN deadline_at timestamptz,
  ADD COLUMN passed boolean;

UPDATE quiz_attempts
SET passed = question_count > 0 AND correct_count * 100 >= 70 * question_count
WHERE finished_at IS NOT NULL;

ALTER TABLE quiz_attempts
  ADD CONSTRAINT quiz_attempts_passed_set CHECK ((finished_at IS NULL) = (passed IS NULL)),
  ADD CONSTRAINT quiz_attempts_deadline_after_start CHECK (deadline_at > created_at);

INSERT INTO xp_rules (code, name, name_bn, xp, daily_cap) VALUES
  ('course_exam.passed', 'Pass a course exam', 'একটি কোর্সের পরীক্ষায় পাস করা', 40, NULL);

-- Down Migration

-- The XP paid for passing exams leaves the ledger and the totals (levels already unlocked stay).
UPDATE user_xp u SET total_xp = greatest(0, u.total_xp - e.amount), updated_at = now()
FROM (
  SELECT user_id, sum(amount)::int AS amount FROM xp_events
  WHERE rule_id = (SELECT id FROM xp_rules WHERE code = 'course_exam.passed')
  GROUP BY user_id
) e
WHERE e.user_id = u.user_id;
DELETE FROM xp_events WHERE rule_id = (SELECT id FROM xp_rules WHERE code = 'course_exam.passed');
DELETE FROM xp_rules WHERE code = 'course_exam.passed';

ALTER TABLE quiz_attempts
  DROP CONSTRAINT quiz_attempts_deadline_after_start,
  DROP CONSTRAINT quiz_attempts_passed_set,
  DROP COLUMN passed,
  DROP COLUMN deadline_at;

-- Without course_id a course exam would read as a concept quiz with no topic: remove them (their runs go with them).
DELETE FROM quizzes WHERE course_id IS NOT NULL;
DROP INDEX quizzes_one_exam_per_course;
ALTER TABLE quizzes
  DROP COLUMN time_limit_seconds,
  DROP COLUMN pass_percent,
  DROP COLUMN course_id;
