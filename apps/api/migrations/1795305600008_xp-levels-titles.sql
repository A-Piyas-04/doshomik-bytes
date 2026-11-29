-- Up Migration

-- XP, levels and aliases (docs/prototype-2-implementation-notes.md §2.11).
--
-- Asked for by the owner on 29 Nov 2026; docs/project-context.md had listed gamification as out of
-- v1. Users earn XP for finishing lessons and notes, course progress, finished courses (ours and
-- free outside ones), practice, quizzes and their marks. XP milestones are levels, and each level
-- carries an alias the user can show. More XP sources and more ways to get an alias will follow,
-- so the parts are kept apart and each later source is an addition:
--
--   xp_rules     what earns XP and how much: one row per source, tuned by staff
--   xp_events    what was earned: the append-only ledger, one row per award. The unique
--                (user_id, rule_id, dedupe_key) makes every award happen at most once
--   user_xp      the stored total (written in the same transaction as each ledger row) and the
--                alias the user chose to show (NULL = their current level's)
--   titles       the alias catalog. Reaching a level is one way to unlock one; staff grants are
--                another; achievements can come later as another user_titles.source
--   levels       the XP thresholds, each pointing at its alias. A user's level is derived from
--                their total, never stored
--   user_titles  the aliases each user holds, how and when they got them. Level 0's alias is
--                everyone's starting alias and has no row
--
-- Quizzes get server-side runs (quiz_attempts), so a quiz can be finished and scored on the
-- server; question_attempts.quiz_attempt_id ties an answer to its run, once per question.
--
-- One existing constraint changes: notifications_type_check gains 'title_unlocked' (a level-up or
-- a granted alias), which also needs notifications.title_id.
--
-- Aliases are journey or character words, never real roles or credentials ("Researcher",
-- "Expert", "Scholar"...): real researchers use the app, and a game alias must not read like one.

CREATE TABLE titles (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug           text NOT NULL UNIQUE,
  name           text NOT NULL,
  name_bn        text NOT NULL,
  description    text,
  description_bn text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     bigint REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE levels (
  level    smallint PRIMARY KEY CHECK (level >= 0),
  min_xp   integer NOT NULL UNIQUE CHECK (min_xp >= 0),
  title_id bigint NOT NULL UNIQUE REFERENCES titles(id) ON DELETE RESTRICT,
  CONSTRAINT levels_start_at_zero CHECK ((level = 0) = (min_xp = 0))
);

CREATE TABLE xp_rules (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code       text NOT NULL UNIQUE CHECK (code ~ '^[a-z_]+\.[a-z_]+$'),
  name       text NOT NULL,
  name_bn    text NOT NULL,
  xp         integer NOT NULL CHECK (xp >= 0),       -- 0 for staff.grant, whose amount is set per grant
  daily_cap  integer CHECK (daily_cap > 0),          -- most XP from this rule per APP_TIMEZONE day
  is_active  boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE user_xp (
  user_id    bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_xp   integer NOT NULL DEFAULT 0 CHECK (total_xp >= 0),
  title_id   bigint REFERENCES titles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE user_titles (
  user_id     bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title_id    bigint NOT NULL REFERENCES titles(id) ON DELETE CASCADE,
  source      text NOT NULL CHECK (source IN ('level', 'staff')),
  granted_by  bigint REFERENCES users(id) ON DELETE SET NULL,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, title_id)
);

CREATE TABLE quiz_attempts (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id      uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  user_id        bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quiz_id        bigint NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  created_at     timestamptz NOT NULL DEFAULT now(),  -- started
  finished_at    timestamptz,
  question_count smallint,                            -- the quiz's published questions at finish
  answered_count smallint,
  correct_count  smallint,
  CONSTRAINT quiz_attempts_result_set CHECK (num_nonnulls(finished_at, question_count, answered_count, correct_count) IN (0, 4)),
  CONSTRAINT quiz_attempts_result_valid CHECK (0 <= correct_count AND correct_count <= answered_count AND answered_count <= question_count)
);
CREATE INDEX quiz_attempts_user_idx ON quiz_attempts (user_id, created_at DESC);

CREATE TABLE xp_events (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id     uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  user_id       bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rule_id       bigint NOT NULL REFERENCES xp_rules(id) ON DELETE RESTRICT,
  amount        integer NOT NULL CHECK (amount <> 0),
  dedupe_key    text NOT NULL,                        -- what was rewarded, e.g. 'learn_item:12'
  -- What it was for, shown in the history. At most one; kept as NULL when the content is deleted.
  learn_item_id bigint REFERENCES learn_items(id) ON DELETE SET NULL,
  course_id     bigint REFERENCES courses(id) ON DELETE SET NULL,
  question_id   bigint REFERENCES questions(id) ON DELETE SET NULL,
  quiz_id       bigint REFERENCES quizzes(id) ON DELETE SET NULL,
  granted_by    bigint REFERENCES users(id) ON DELETE SET NULL,  -- staff.grant only
  note          text CHECK (char_length(note) <= 280),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT xp_events_once UNIQUE (user_id, rule_id, dedupe_key),
  CONSTRAINT xp_events_one_target CHECK (num_nonnulls(learn_item_id, course_id, question_id, quiz_id) <= 1)
);
-- History (newest first) and the daily cap read the user's recent rows.
CREATE INDEX xp_events_user_idx ON xp_events (user_id, created_at DESC);
-- Deleting content sets its ledger rows' target to NULL; without these that scans the ledger.
CREATE INDEX xp_events_learn_item_idx ON xp_events (learn_item_id) WHERE learn_item_id IS NOT NULL;
CREATE INDEX xp_events_course_idx     ON xp_events (course_id)     WHERE course_id IS NOT NULL;
CREATE INDEX xp_events_question_idx   ON xp_events (question_id)   WHERE question_id IS NOT NULL;
CREATE INDEX xp_events_quiz_idx       ON xp_events (quiz_id)       WHERE quiz_id IS NOT NULL;

-- An answer given inside a quiz run; once per question per run.
ALTER TABLE question_attempts ADD COLUMN quiz_attempt_id bigint REFERENCES quiz_attempts(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX question_attempts_quiz_once ON question_attempts (quiz_attempt_id, question_id) WHERE quiz_attempt_id IS NOT NULL;

-- "You reached level 3 · Explorer" or "New alias: …".
ALTER TABLE notifications ADD COLUMN title_id bigint REFERENCES titles(id) ON DELETE CASCADE;
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check,
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('follow', 'follow_request', 'like', 'comment', 'reply', 'post_ready', 'title_unlocked'));
ALTER TABLE notifications ADD CONSTRAINT notifications_title_check CHECK (type <> 'title_unlocked' OR title_id IS NOT NULL);

-- The starting ladder: min_xp = 25·n·(n+1). Staff can rename aliases; thresholds change only by migration.
INSERT INTO titles (slug, name, name_bn) VALUES
  ('newcomer',       'Newcomer',       'নবাগত'),
  ('curious',        'Curious',        'কৌতূহলী'),
  ('learner',        'Learner',        'শিক্ষার্থী'),
  ('explorer',       'Explorer',       'অন্বেষক'),
  ('problem-solver', 'Problem Solver', 'সমাধানকারী'),
  ('builder',        'Builder',        'নির্মাতা'),
  ('pathfinder',     'Pathfinder',     'পথসন্ধানী'),
  ('deep-thinker',   'Deep Thinker',   'গভীর চিন্তক'),
  ('trailblazer',    'Trailblazer',    'অগ্রপথিক'),
  ('sage',           'Sage',           'প্রাজ্ঞ'),
  ('visionary',      'Visionary',      'দূরদর্শী'),
  ('pioneer',        'Pioneer',        'পথিকৃৎ'),
  ('luminary',       'Luminary',       'জ্যোতিষ্ক');

INSERT INTO levels (level, min_xp, title_id)
SELECT v.level, v.min_xp, t.id
FROM (VALUES
  (0, 0, 'newcomer'), (1, 50, 'curious'), (2, 150, 'learner'), (3, 300, 'explorer'),
  (4, 500, 'problem-solver'), (5, 750, 'builder'), (6, 1050, 'pathfinder'), (7, 1400, 'deep-thinker'),
  (8, 1800, 'trailblazer'), (9, 2250, 'sage'), (10, 2750, 'visionary'), (11, 3300, 'pioneer'),
  (12, 3900, 'luminary')
) AS v (level, min_xp, slug)
JOIN titles t ON t.slug = v.slug;

INSERT INTO xp_rules (code, name, name_bn, xp, daily_cap) VALUES
  ('learn_item.completed',      'Finish a lesson or note',                 'একটি পাঠ বা নোট শেষ করা',                  10, NULL),
  ('course.halfway',            'Get halfway through a course',            'কোর্সের অর্ধেক শেষ করা',                    20, NULL),
  ('course.completed',          'Finish a course',                         'একটি কোর্স শেষ করা',                        50, NULL),
  ('external_course.completed', 'Finish a free outside course',            'বাইরের একটি ফ্রি কোর্স শেষ করা',             40, NULL),
  ('practice.answered',         'Answer a practice question',              'অনুশীলনের একটি প্রশ্নের উত্তর দেওয়া',        2,   40),
  ('practice.first_correct',    'Get a question right for the first time', 'প্রথমবার কোনো প্রশ্নের সঠিক উত্তর দেওয়া',   5, NULL),
  ('quiz.completed',            'Finish a quiz',                           'একটি কুইজ শেষ করা',                         15, NULL),
  ('quiz.perfect',              'Get every answer in a quiz right',        'কুইজের সব উত্তর সঠিক হওয়া',                 25, NULL),
  ('staff.grant',               'From the team',                           'টিমের পক্ষ থেকে',                            0, NULL);

-- Down Migration

DELETE FROM notifications WHERE type = 'title_unlocked';
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_title_check;
ALTER TABLE notifications DROP CONSTRAINT notifications_type_check,
  ADD CONSTRAINT notifications_type_check
  CHECK (type IN ('follow', 'follow_request', 'like', 'comment', 'reply', 'post_ready'));
ALTER TABLE notifications DROP COLUMN IF EXISTS title_id;

DROP INDEX IF EXISTS question_attempts_quiz_once;
ALTER TABLE question_attempts DROP COLUMN IF EXISTS quiz_attempt_id;

DROP TABLE IF EXISTS xp_events;
DROP TABLE IF EXISTS quiz_attempts;
DROP TABLE IF EXISTS user_titles;
DROP TABLE IF EXISTS user_xp;
DROP TABLE IF EXISTS xp_rules;
DROP TABLE IF EXISTS levels;
DROP TABLE IF EXISTS titles;
