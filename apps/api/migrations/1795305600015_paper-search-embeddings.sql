-- Up Migration

-- Paper search by meaning (docs/prototype-2-implementation-notes.md §2.22).
--
-- Asked for by the owner on 12 Dec 2026: Research search that understands what people mean
-- ("delivery" also finds shipping and shipment), corrects spelling and suggests as you type.
-- Prototype 2 planned this in Elasticsearch (§3.4), which is still not installed. Until it is,
-- a local embedding model (multilingual-e5-small, English and Bangla) turns each paper into a few
-- vectors and the API ranks by them in memory, fused with the Postgres full-text search.
--
-- Vectors are real[] columns: no vector extension, as the Prototype 2 doc requires, and the same
-- numbers can later be bulk-loaded into Elasticsearch's dense_vector field.
--
--   paper_search_docs  one row per embedded paper: which model, and the md5 of the text it was
--                      embedded from. The worker re-embeds a paper when the md5 of its current
--                      text (or the model) differs, so no write path has to remember to ask.
--   paper_embeddings   the vectors: one per part of the paper (title and question, problem, method,
--                      results, abstract; Bangla head and body), so a match in any part counts.
--   search_terms       a vector per word the collection uses, so a query word can bring in the
--                      collection's words that mean nearly the same thing.
--
-- All three are derived data: deleting them only makes the worker rebuild them.
--
-- Changed function: refresh_paper_search() also indexes the rest of both Paper Cards (problem,
-- method, findings, applications, …), the abstract and the TLDR, at the lowest weight (D). Until
-- now full text saw only the title, authors, questions and key idea, so a word from a paper's
-- method or results could never match. Title (A), authors (B) and questions and key idea (C) keep
-- their weights, so they still rank first. Every search document is rebuilt.
--
-- New function: search_text() turns typographic punctuation into spaces before the parser sees it.
-- Under the C locale (the development cluster; any database created with it) the parser counts
-- every non-ASCII character as a letter, so "English–French" (en dash) was one word and a Bangla
-- word before the dari "।" never matched. Harmless under other locales.

CREATE FUNCTION search_text(input text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  -- en and em dash, minus, curly quotes, ellipsis, bullet, middle dot, times, arrow, no-break and
  -- thin spaces, Bangla dari and double dari.
  SELECT translate(input,
    chr(8211) || chr(8212) || chr(8722) || chr(8216) || chr(8217) || chr(8220) || chr(8221) || chr(8230)
      || chr(8226) || chr(183) || chr(215) || chr(8594) || chr(160) || chr(8201) || chr(8239) || chr(2404) || chr(2405),
    repeat(' ', 17));
$$;

CREATE OR REPLACE FUNCTION refresh_paper_search(target bigint) RETURNS void LANGUAGE sql AS $$
  UPDATE papers p SET search_vector =
       setweight(to_tsvector('english', search_text(p.title)), 'A')
    || setweight(to_tsvector('english', search_text(coalesce(p.authors, ''))), 'B')
    || setweight(to_tsvector('english', search_text(coalesce(
         (SELECT string_agg(e.body, ' ' ORDER BY e.section, e.position) FROM paper_card_entries e
          WHERE e.paper_id = p.id AND e.lang = 'en' AND e.section IN ('questions', 'key_idea')), ''))), 'C')
    || setweight(to_tsvector('bangla', search_text(coalesce(
         (SELECT string_agg(e.body, ' ' ORDER BY e.section, e.position) FROM paper_card_entries e
          WHERE e.paper_id = p.id AND e.lang = 'bn' AND e.section IN ('questions', 'key_idea')), ''))), 'C')
    || setweight(to_tsvector('english', search_text(concat_ws(' ',
         (SELECT string_agg(e.body, ' ' ORDER BY e.section, e.position) FROM paper_card_entries e
          WHERE e.paper_id = p.id AND e.lang = 'en' AND e.section NOT IN ('questions', 'key_idea')),
         p.abstract,
         (SELECT m.tldr FROM paper_metadata m WHERE m.paper_id = p.id)))), 'D')
    || setweight(to_tsvector('bangla', search_text(coalesce(
         (SELECT string_agg(e.body, ' ' ORDER BY e.section, e.position) FROM paper_card_entries e
          WHERE e.paper_id = p.id AND e.lang = 'bn' AND e.section NOT IN ('questions', 'key_idea')), ''))), 'D')
  WHERE p.id = target;
$$;

SELECT refresh_paper_search(id) FROM papers;

CREATE TABLE paper_search_docs (
  paper_id     bigint PRIMARY KEY REFERENCES papers (id) ON DELETE CASCADE,
  model        text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 200),
  content_hash text NOT NULL CHECK (content_hash ~ '^[0-9a-f]{32}$'),
  embedded_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE paper_embeddings (
  paper_id  bigint   NOT NULL REFERENCES paper_search_docs (paper_id) ON DELETE CASCADE,
  chunk     smallint NOT NULL CHECK (chunk BETWEEN 0 AND 31),
  lang      text     NOT NULL CHECK (lang IN ('en', 'bn')),
  part      text     NOT NULL CHECK (part IN ('head', 'problem', 'approach', 'results', 'abstract', 'body')),
  embedding real[]   NOT NULL CHECK (array_ndims(embedding) = 1 AND cardinality(embedding) BETWEEN 8 AND 4096),
  PRIMARY KEY (paper_id, chunk)
);

CREATE TABLE search_terms (
  term       text   PRIMARY KEY CHECK (term = lower(term) AND char_length(term) BETWEEN 2 AND 64),
  model      text   NOT NULL CHECK (char_length(model) BETWEEN 1 AND 200),
  embedding  real[] NOT NULL CHECK (array_ndims(embedding) = 1 AND cardinality(embedding) BETWEEN 8 AND 4096),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Down Migration

DROP TABLE search_terms;
DROP TABLE paper_embeddings;
DROP TABLE paper_search_docs;

-- Migration 013's search document: title, authors, and the questions and key idea of both cards.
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

SELECT refresh_paper_search(id) FROM papers;

DROP FUNCTION search_text(text);
