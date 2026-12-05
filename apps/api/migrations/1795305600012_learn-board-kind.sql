-- Up Migration

-- Worked-example boards (docs/prototype-2-implementation-notes.md §2.18).
--
-- Asked for by the owner on 5 Dec 2026: course steps that are plain text are unreadable, and a step
-- with no video or interactive must still explain visually, in a structured, mathematical way. So
-- there is a third HTML lesson kind:
--   board   a worked example on a sheet of paper: an opening question, the rule as an annotated
--           equation, real numbers worked one step at a time, a figure and a one-tap check
-- It is one self-contained page in `html`, exactly like 'interactive' and 'diagram' (migration
-- 010), so the app shows it in the same sandboxed web view and nothing else is stored.
--
-- Changed constraints, all on learn_items, each gaining 'board':
--   learn_items_kind_check   the allowed kinds
--   learn_items_check        an HTML item needs no media
--   learn_items_html_check   html is set exactly for the HTML kinds

ALTER TABLE learn_items DROP CONSTRAINT learn_items_kind_check,
  ADD CONSTRAINT learn_items_kind_check CHECK (kind IN ('video', 'image', 'text', 'interactive', 'diagram', 'board'));

ALTER TABLE learn_items DROP CONSTRAINT learn_items_check,
  ADD CONSTRAINT learn_items_check CHECK (kind IN ('text', 'interactive', 'diagram', 'board') OR media_url IS NOT NULL OR media_id IS NOT NULL);

ALTER TABLE learn_items DROP CONSTRAINT learn_items_html_check,
  ADD CONSTRAINT learn_items_html_check CHECK ((kind IN ('interactive', 'diagram', 'board')) = (html IS NOT NULL));

-- Down Migration

-- A board keeps its page and becomes a diagram, the nearest older kind, so course steps, completions
-- and "Learn first" links that point at it survive the rollback.
UPDATE learn_items SET kind = 'diagram' WHERE kind = 'board';

ALTER TABLE learn_items DROP CONSTRAINT learn_items_html_check,
  ADD CONSTRAINT learn_items_html_check CHECK ((kind IN ('interactive', 'diagram')) = (html IS NOT NULL));

ALTER TABLE learn_items DROP CONSTRAINT learn_items_check,
  ADD CONSTRAINT learn_items_check CHECK (kind IN ('text', 'interactive', 'diagram') OR media_url IS NOT NULL OR media_id IS NOT NULL);

ALTER TABLE learn_items DROP CONSTRAINT learn_items_kind_check,
  ADD CONSTRAINT learn_items_kind_check CHECK (kind IN ('video', 'image', 'text', 'interactive', 'diagram'));
