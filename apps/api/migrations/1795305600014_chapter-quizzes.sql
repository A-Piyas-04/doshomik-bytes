-- Up Migration

-- Chapter quizzes (docs/prototype-2-implementation-notes.md §2.21).
--
-- Asked for by the owner on 12 Dec 2026: a small quiz after every chapter of a course, and the big
-- exam (migration 011) after the whole course. A course is written as chapters, runs of steps on
-- one concept (§2.18), so a chapter is named by its course and its concept, and a chapter quiz is
-- a quiz with both a course and a topic.
--
-- That is the third kind 011 said would need a stored kind, so quizzes gain it:
--
--   quizzes.kind   'concept'  a quiz on one concept (topic optional, no course), as before
--                  'chapter'  the quiz after one chapter of a course: course and concept
--                  'course'   the course's exam: course, never a topic ('course' is the name the
--                             API has used for it since 011)
--
-- Without the stored kind, a chapter quiz whose concept is deleted (topic_id is SET NULL) would turn
-- into a second exam for its course. With it, such a quiz stays a chapter quiz with no chapter: its
-- runs stay as history and the app no longer shows it. So topic_id stays nullable on a chapter quiz;
-- the API requires one when staff create or edit it.
--
-- New checks tie the kind to its targets:
--   quizzes_kind_course    a concept quiz has no course; a chapter quiz and an exam have one
--   quizzes_exam_no_topic  an exam has no topic
-- Changed index: quizzes_one_exam_per_course now counts exams only (same name, so the API's 409
-- COURSE_HAS_EXAM mapping is unchanged). New: quizzes_one_quiz_per_chapter, one live quiz per
-- (course, concept), which also serves the course page's lookup of its chapter quizzes.
-- New XP rule: chapter_quiz.passed (10 XP, once per quiz).

ALTER TABLE quizzes ADD COLUMN kind text NOT NULL DEFAULT 'concept'
  CONSTRAINT quizzes_kind_check CHECK (kind IN ('concept', 'chapter', 'course'));

UPDATE quizzes SET kind = 'course' WHERE course_id IS NOT NULL;

ALTER TABLE quizzes
  ADD CONSTRAINT quizzes_kind_course CHECK ((kind = 'concept') = (course_id IS NULL)),
  ADD CONSTRAINT quizzes_exam_no_topic CHECK (kind <> 'course' OR topic_id IS NULL);

DROP INDEX quizzes_one_exam_per_course;
CREATE UNIQUE INDEX quizzes_one_exam_per_course ON quizzes (course_id) WHERE kind = 'course' AND status <> 'archived';
CREATE UNIQUE INDEX quizzes_one_quiz_per_chapter ON quizzes (course_id, topic_id) WHERE kind = 'chapter' AND status <> 'archived';

INSERT INTO xp_rules (code, name, name_bn, xp, daily_cap) VALUES
  ('chapter_quiz.passed', 'Pass a chapter quiz', 'অধ্যায়ের একটি কুইজে পাস করা', 10, NULL);

-- Down Migration

-- The XP paid for passing chapter quizzes leaves the ledger and the totals (levels already unlocked stay).
UPDATE user_xp u SET total_xp = greatest(0, u.total_xp - e.amount), updated_at = now()
FROM (
  SELECT user_id, sum(amount)::int AS amount FROM xp_events
  WHERE rule_id = (SELECT id FROM xp_rules WHERE code = 'chapter_quiz.passed')
  GROUP BY user_id
) e
WHERE e.user_id = u.user_id;
DELETE FROM xp_events WHERE rule_id = (SELECT id FROM xp_rules WHERE code = 'chapter_quiz.passed');
DELETE FROM xp_rules WHERE code = 'chapter_quiz.passed';

-- Without the kind a chapter quiz would read as a second exam for its course: remove them (their
-- runs go with them; XP already paid for finishing them stays, its quiz link set to null).
DELETE FROM quizzes WHERE kind = 'chapter';

DROP INDEX quizzes_one_quiz_per_chapter;
DROP INDEX quizzes_one_exam_per_course;
CREATE UNIQUE INDEX quizzes_one_exam_per_course ON quizzes (course_id) WHERE course_id IS NOT NULL AND status <> 'archived';

ALTER TABLE quizzes
  DROP CONSTRAINT quizzes_exam_no_topic,
  DROP CONSTRAINT quizzes_kind_course,
  DROP COLUMN kind;
