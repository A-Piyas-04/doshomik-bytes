-- Up Migration

-- Paper explainer videos (docs/prototype-2-implementation-notes.md §2.23).
--
-- Asked for by the owner on 13 Dec 2026: the InstructGPT paper page's Video tab plays the
-- explainer video made for it. A video explains the paper in one language, so it belongs to that
-- language's Paper Card (explanations live in paper_cards): an English video on the 'en' card, a
-- Bangla one, later, on the 'bn' card.
--
--   paper_cards.explainer_media_id   the card's explainer video, a 'learn' media asset (a
--                                    finished MP4 and its poster under public/learn/<asset>/).
--                                    Null for every other card. SET NULL if the asset is deleted:
--                                    the card stays, the Video tab goes back to "coming soon".
--
-- Addition only: no existing row, column or check changes.

ALTER TABLE paper_cards
  ADD COLUMN explainer_media_id bigint REFERENCES media_assets(id) ON DELETE SET NULL;

-- Down Migration

ALTER TABLE paper_cards DROP COLUMN explainer_media_id;
