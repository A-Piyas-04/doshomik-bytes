-- Up Migration

-- HTML lessons: interactive and diagram items (docs/prototype-2-implementation-notes.md §2.13).
--
-- A learn item can now be one small self-contained HTML page (inline CSS, SVG and script, no
-- network) that the app shows in a sandboxed web view. Two kinds use it:
--   interactive   something to try: a neuron with sliders, a gradient descent playground
--   diagram       a designed, static explanation: a flow, a labelled figure, a step-by-step chart
-- The page lives in the new `html` column, so it ships with the item: nothing else to host, it
-- works offline once loaded, it follows the app's light or dark theme, and staff content stays in
-- one table.
--
-- Changed constraints, all on learn_items:
--   learn_items_kind_check   gains 'interactive' and 'diagram'
--   learn_items_check        an HTML item, like a text one, needs no media
--   learn_items_html_check   new: html is set exactly for the HTML kinds
-- `html` is capped at 200,000 characters; lists never select it, only the single item does.

ALTER TABLE learn_items ADD COLUMN html text CONSTRAINT learn_items_html_length CHECK (char_length(html) <= 200000);

ALTER TABLE learn_items DROP CONSTRAINT learn_items_kind_check,
  ADD CONSTRAINT learn_items_kind_check CHECK (kind IN ('video', 'image', 'text', 'interactive', 'diagram'));

ALTER TABLE learn_items DROP CONSTRAINT learn_items_check,
  ADD CONSTRAINT learn_items_check CHECK (kind IN ('text', 'interactive', 'diagram') OR media_url IS NOT NULL OR media_id IS NOT NULL);

ALTER TABLE learn_items ADD CONSTRAINT learn_items_html_check CHECK ((kind IN ('interactive', 'diagram')) = (html IS NOT NULL));

-- Down Migration

-- HTML items can't exist in the old shape; their course steps go with them.
DELETE FROM learn_items WHERE kind IN ('interactive', 'diagram');

ALTER TABLE learn_items DROP CONSTRAINT IF EXISTS learn_items_html_check;

ALTER TABLE learn_items DROP CONSTRAINT learn_items_check,
  ADD CONSTRAINT learn_items_check CHECK (kind = 'text' OR media_url IS NOT NULL OR media_id IS NOT NULL);

ALTER TABLE learn_items DROP CONSTRAINT learn_items_kind_check,
  ADD CONSTRAINT learn_items_kind_check CHECK (kind IN ('video', 'image', 'text'));

ALTER TABLE learn_items DROP COLUMN IF EXISTS html;
