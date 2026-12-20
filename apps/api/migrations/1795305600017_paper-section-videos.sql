-- Up Migration

-- Breakdown videos: one short video per section of a paper's brief (docs/prototype-2-implementation-notes.md §2.24).
--
-- Asked for by the owner on 20 Dec 2026: beside the paper's one overview video (paper_cards.explainer_media_id,
-- migration …016), a paper with a brief gets a Breakdown tab of five short portrait videos, 30–40 s each, one
-- per section of the brief: problem, method, data, results, limits (the keys of the app's
-- BRIEF_SECTION_ORDER, mirrored by PAPER_BRIEF_SECTIONS in packages/shared). Like the overview, a video
-- is narrated in one language, so it belongs to that language's Paper Card.
--
--   paper_section_videos   one row per (card, section) that has its video: a ready 'learn' media asset
--                          (the MP4 and its poster under public/learn/<asset>/). A section without a
--                          row shows "coming soon" in the app. The card going removes its rows; the
--                          asset going removes its row, so the section falls back to "coming soon".
--
-- A table, not five columns on paper_cards: the sections are a value list that may grow, and only
-- the few papers with a brief have any.
--
-- Addition only: no existing row, column or check changes.

CREATE TABLE paper_section_videos (
  paper_id   bigint      NOT NULL,
  lang       text        NOT NULL,
  section    text        NOT NULL CHECK (section IN ('problem', 'method', 'data', 'results', 'limits')),
  media_id   bigint      NOT NULL UNIQUE REFERENCES media_assets (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (paper_id, lang, section),
  FOREIGN KEY (paper_id, lang) REFERENCES paper_cards (paper_id, lang) ON DELETE CASCADE
);

-- Down Migration

DROP TABLE paper_section_videos;
