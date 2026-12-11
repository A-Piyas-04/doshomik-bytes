-- Up Migration

-- The paper summary in 11 parts, normalized (docs/prototype-2-implementation-notes.md §2.20).
--
-- Asked for by the owner on 12 Dec 2026: the paper page's summary becomes 11 parts (key idea,
-- problem, research gap, research questions, contributions, method, data, findings, figures,
-- limitations, applications), shown one at a time. They also asked for a normalized schema rather
-- than one wide table. So:
--
--   1. summary_sections   reference data, one row per text section, written only by migrations.
--                         Every section row and figure tag points at it, so no other key can be
--                         stored, and adding a section later is one row, not an ALTER TABLE.
--   2. paper_card_entries the card's text, one row per paragraph ('text' sections) or item ('list'
--                         sections), in order. Replaces the wide columns of paper_cards, which keeps
--                         only the card header (language, source, who and when).
--   3. paper_figures      a paper's figures, stored once for the paper instead of once per card
--                         language in jsonb. Each points at a media upload by id (never a URL) and
--                         a composite foreign key on (media_id, purpose) only accepts 'paper_figure'
--                         uploads, so no private post photo can be published as a figure. Each
--                         records why we may show it (reuse_basis); the API never serves 'demo_only'
--                         in production.
--      paper_figure_texts    caption and explanation per language.
--      paper_figure_sections which text sections a figure also illustrates (many to many).
--   4. refresh_paper_search() reads the questions and key idea from the entries.
--
-- Retired with no new home: takeaway and glossary (the owner dropped them from the page), and the
-- jsonb figures, which are bare URLs with no upload behind them and no recorded right to reuse. Like
-- migration 006, nothing is discarded: their content is kept in audit_log (action
-- 'paper.card_migration'), and the down migration puts it back.

-- ===================== 1. Sections =====================

CREATE TABLE summary_sections (
  key      text PRIMARY KEY CHECK (key ~ '^[a-z_]{2,32}$'),
  position smallint NOT NULL UNIQUE CHECK (position BETWEEN 1 AND 50),
  shape    text NOT NULL CHECK (shape IN ('text', 'list'))  -- paragraphs, or numbered items
);

-- Same keys, order and shapes as PAPER_SUMMARY_SECTIONS in packages/shared (a test compares them).
-- 'evaluation' is its own section so the Prototype 2 field maps one to one; the app shows it inside
-- the findings part.
INSERT INTO summary_sections (key, position, shape) VALUES
  ('key_idea', 1, 'text'),
  ('problem', 2, 'text'),
  ('research_gap', 3, 'text'),
  ('questions', 4, 'list'),       -- item 1 is the card's headline question (lists, search)
  ('contributions', 5, 'list'),
  ('method', 6, 'list'),
  ('data', 7, 'text'),
  ('findings', 8, 'text'),
  ('evaluation', 9, 'text'),
  ('limitations', 10, 'text'),
  ('applications', 11, 'list');

-- ===================== 2. Entries =====================

CREATE TABLE paper_card_entries (
  paper_id bigint   NOT NULL,
  lang     text     NOT NULL,
  section  text     NOT NULL REFERENCES summary_sections (key),
  position smallint NOT NULL CHECK (position BETWEEN 1 AND 30),
  body     text     NOT NULL CHECK (body = btrim(body) AND char_length(body) BETWEEN 1 AND 5000),
  PRIMARY KEY (paper_id, lang, section, position),
  FOREIGN KEY (paper_id, lang) REFERENCES paper_cards (paper_id, lang) ON DELETE CASCADE
);

INSERT INTO paper_card_entries (paper_id, lang, section, position, body)
SELECT c.paper_id, c.lang, 'questions', row_number() OVER (PARTITION BY c.paper_id, c.lang ORDER BY q.n), q.body
FROM paper_cards c
CROSS JOIN LATERAL (
  SELECT 0::bigint AS n, btrim(c.question) AS body
  UNION ALL
  SELECT e.n, btrim(e.body) FROM unnest(c.extra_questions) WITH ORDINALITY AS e(body, n)
) q
WHERE q.body IS NOT NULL AND q.body <> '';

INSERT INTO paper_card_entries (paper_id, lang, section, position, body)
SELECT c.paper_id, c.lang, 'method', row_number() OVER (PARTITION BY c.paper_id, c.lang ORDER BY s.n), btrim(s.body)
FROM paper_cards c
CROSS JOIN LATERAL unnest(c.method_steps) WITH ORDINALITY AS s(body, n)
WHERE btrim(s.body) <> '';

INSERT INTO paper_card_entries (paper_id, lang, section, position, body)
SELECT c.paper_id, c.lang, t.section, 1, btrim(t.body)
FROM paper_cards c
CROSS JOIN LATERAL (VALUES
  ('key_idea', c.key_idea), ('problem', c.problem), ('data', c.data_source),
  ('findings', c.findings), ('evaluation', c.evaluation), ('limitations', c.limitations)
) AS t(section, body)
WHERE btrim(t.body) <> '';

-- ===================== 3. Figures =====================

-- The target of paper_figures' composite foreign key: (id, purpose) is unique because id is.
ALTER TABLE media_assets ADD CONSTRAINT media_assets_id_purpose_key UNIQUE (id, purpose);

CREATE TABLE paper_figures (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id     uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  paper_id      bigint NOT NULL REFERENCES papers (id) ON DELETE CASCADE,
  media_id      bigint NOT NULL UNIQUE,           -- one image belongs to one figure
  media_purpose text NOT NULL DEFAULT 'paper_figure' CHECK (media_purpose = 'paper_figure'),
  position      smallint NOT NULL CHECK (position BETWEEN 1 AND 20),
  label         text NOT NULL CHECK (label = btrim(label) AND char_length(label) BETWEEN 1 AND 40),  -- as printed: "Figure 2", "Table 1"
  page          smallint CHECK (page > 0),        -- where it is in the original
  reuse_basis   text NOT NULL CHECK (reuse_basis IN ('open_licence', 'permission', 'demo_only')),
  created_by    bigint REFERENCES users (id) ON DELETE SET NULL,
  updated_by    bigint REFERENCES users (id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  -- Deferrable, so staff can reorder a paper's figures in one transaction.
  CONSTRAINT paper_figures_paper_position_key UNIQUE (paper_id, position) DEFERRABLE INITIALLY IMMEDIATE,
  -- Only a 'paper_figure' upload can be a figure. RESTRICT: an image in use can't disappear.
  CONSTRAINT paper_figures_media_fkey FOREIGN KEY (media_id, media_purpose) REFERENCES media_assets (id, purpose) ON DELETE RESTRICT
);

CREATE TABLE paper_figure_texts (
  figure_id   bigint NOT NULL REFERENCES paper_figures (id) ON DELETE CASCADE,
  lang        text   NOT NULL CHECK (lang IN ('en', 'bn')),
  caption     text   NOT NULL CHECK (caption = btrim(caption) AND char_length(caption) BETWEEN 1 AND 300),
  explanation text   CHECK (explanation = btrim(explanation) AND char_length(explanation) BETWEEN 1 AND 3000),
  PRIMARY KEY (figure_id, lang)
);

CREATE TABLE paper_figure_sections (
  figure_id bigint NOT NULL REFERENCES paper_figures (id) ON DELETE CASCADE,
  section   text   NOT NULL REFERENCES summary_sections (key),
  PRIMARY KEY (figure_id, section)
);

-- ===================== 4. Archive what has no new home =====================

INSERT INTO audit_log (actor_id, action, entity_type, entity_id, changes)
SELECT NULL, 'paper.card_migration', 'paper', c.paper_id,
       jsonb_build_object('lang', c.lang, 'takeaway', c.takeaway, 'glossary', c.glossary, 'figures', c.figures)
FROM paper_cards c
WHERE c.takeaway IS NOT NULL OR c.glossary <> '[]'::jsonb OR c.figures <> '[]'::jsonb
ORDER BY c.paper_id, c.lang;

-- ===================== 5. Search document from the entries =====================

-- Replaced before the columns are dropped: a LANGUAGE sql body is not tracked as a dependency.
CREATE OR REPLACE FUNCTION refresh_paper_search(target bigint) RETURNS void LANGUAGE sql AS $$
  UPDATE papers p SET search_vector =
       setweight(to_tsvector('english', p.title), 'A')
    || setweight(to_tsvector('english', coalesce(p.authors, '')), 'B')
    || setweight(to_tsvector('english', coalesce(
         (SELECT string_agg(e.body, ' ' ORDER BY e.section, e.position) FROM paper_card_entries e
          WHERE e.paper_id = p.id AND e.lang = 'en' AND e.section IN ('questions', 'key_idea')), '')), 'C')
    || setweight(to_tsvector('bangla', coalesce(
         (SELECT string_agg(e.body, ' ' ORDER BY e.section, e.position) FROM paper_card_entries e
          WHERE e.paper_id = p.id AND e.lang = 'bn' AND e.section IN ('questions', 'key_idea')), '')), 'C')
  WHERE p.id = target;
$$;

-- ===================== 6. Drop what moved =====================

ALTER TABLE paper_cards
  DROP COLUMN question, DROP COLUMN extra_questions, DROP COLUMN problem, DROP COLUMN key_idea,
  DROP COLUMN data_source, DROP COLUMN method_steps, DROP COLUMN findings, DROP COLUMN evaluation,
  DROP COLUMN figures, DROP COLUMN takeaway, DROP COLUMN limitations, DROP COLUMN glossary;

SELECT refresh_paper_search(id) FROM papers;

-- Down Migration

-- The columns come back with their migration 005 and 006 definitions.
ALTER TABLE paper_cards
  ADD COLUMN question        text,
  ADD COLUMN problem         text,
  ADD COLUMN key_idea        text,
  ADD COLUMN method_steps    text[] NOT NULL DEFAULT '{}',
  ADD COLUMN findings        text,
  ADD COLUMN takeaway        text,
  ADD COLUMN limitations     text,
  ADD COLUMN glossary        jsonb  NOT NULL DEFAULT '[]',
  ADD COLUMN extra_questions text[] NOT NULL DEFAULT '{}',
  ADD COLUMN data_source     text,
  ADD COLUMN evaluation      text,
  ADD COLUMN figures         jsonb  NOT NULL DEFAULT '[]';

-- Text sections that hold several paragraphs are joined with a blank line.
UPDATE paper_cards c SET
  question        = (SELECT e.body FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'questions' AND e.position = 1),
  extra_questions = coalesce((SELECT array_agg(e.body ORDER BY e.position) FROM paper_card_entries e
                              WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'questions' AND e.position > 1), '{}'),
  method_steps    = coalesce((SELECT array_agg(e.body ORDER BY e.position) FROM paper_card_entries e
                              WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'method'), '{}'),
  key_idea        = (SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'key_idea'),
  problem         = (SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'problem'),
  data_source     = (SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'data'),
  findings        = (SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'findings'),
  evaluation      = (SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'evaluation'),
  limitations     = (SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang AND e.section = 'limitations');

-- What the up migration archived comes back, and its archive rows go.
UPDATE paper_cards c SET
  takeaway = a.changes ->> 'takeaway',
  glossary = coalesce(a.changes -> 'glossary', '[]'::jsonb),
  figures  = coalesce(a.changes -> 'figures', '[]'::jsonb)
FROM audit_log a
WHERE a.action = 'paper.card_migration' AND a.entity_type = 'paper' AND a.entity_id = c.paper_id AND a.changes ->> 'lang' = c.lang;
DELETE FROM audit_log WHERE action = 'paper.card_migration';

-- Figures added since live on in the old jsonb as storage-relative URLs (/media/<key>), English
-- caption first: the old shape has no upload reference, so this is the closest it can hold.
UPDATE paper_cards c SET figures = c.figures || coalesce((
  SELECT jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
           'url', '/media/' || m.playback_key || 'feed.webp',
           'caption', coalesce(t.caption, f.label))) ORDER BY f.position)
  FROM paper_figures f
  JOIN media_assets m ON m.id = f.media_id
  LEFT JOIN paper_figure_texts t ON t.figure_id = f.id AND t.lang = c.lang
  WHERE f.paper_id = c.paper_id), '[]'::jsonb);

CREATE OR REPLACE FUNCTION refresh_paper_search(target bigint) RETURNS void LANGUAGE sql AS $$
  UPDATE papers p SET search_vector =
       setweight(to_tsvector('english', p.title), 'A')
    || setweight(to_tsvector('english', coalesce(p.authors, '')), 'B')
    || setweight(to_tsvector('english', coalesce(
         (SELECT concat_ws(' ', c.question, array_to_string(c.extra_questions, ' '), c.key_idea)
          FROM paper_cards c WHERE c.paper_id = p.id AND c.lang = 'en'), '')), 'C')
    || setweight(to_tsvector('bangla', coalesce(
         (SELECT concat_ws(' ', c.question, array_to_string(c.extra_questions, ' '), c.key_idea)
          FROM paper_cards c WHERE c.paper_id = p.id AND c.lang = 'bn'), '')), 'C')
  WHERE p.id = target;
$$;

DROP TABLE paper_figure_sections, paper_figure_texts, paper_figures, paper_card_entries, summary_sections;
ALTER TABLE media_assets DROP CONSTRAINT media_assets_id_purpose_key;

SELECT refresh_paper_search(id) FROM papers;
