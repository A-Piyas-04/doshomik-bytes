import { sql, type RawBuilder } from 'kysely';
import type { Db } from '.';

// Search conditions. Each full-text expression must stay identical to its index in
// migration 001, or Postgres cannot use the index.

type Condition = RawBuilder<boolean>;

/**
 * The words of `q` as tsquery text, all required, the last one as a prefix: "atten" finds
 * "attention", so searching for what is still half typed (the app's "Search for …" row, a
 * suggestion's own text) finds what the suggestions showed. Null when it would add nothing or
 * fight the search syntax: a quoted phrase, an "or", a "-word" exclusion, or a last word under 3
 * characters (too short to be a useful prefix). Only letters, marks and digits get through, so
 * no tsquery operator can come from the user.
 */
export function prefixQueryText(q: string): string | null {
  if (/["]|(^|\s)-|\bor\b/i.test(q)) return null;
  const words = q.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);
  const last = words.at(-1);
  if (!last || [...last].length < 3) return null;
  return [...words.slice(0, -1), `${last}:*`].join(' & ');
}

/** websearch syntax as typed, or, when it adds anything, the same words with the last as a prefix. */
const withPrefix = (config: 'english' | 'bangla', q: string) => {
  const prefix = prefixQueryText(q);
  return prefix
    ? sql`(websearch_to_tsquery(${sql.lit(config)}, ${q}) || to_tsquery(${sql.lit(config)}, ${prefix}))`
    : sql`websearch_to_tsquery(${sql.lit(config)}, ${q})`;
};
const query = (q: string) => withPrefix('english', q);
const col = (table: string, column: string) => sql.ref(`${table}.${column}`);

/** A paper query in both languages: English stemming, or the 'bangla' configuration (migration 005). */
const paperQuery = (q: string) => sql`(${withPrefix('english', q)} || ${withPrefix('bangla', q)})`;

export const fullText = {
  post: (t: string, q: string): Condition =>
    sql`to_tsvector('english', coalesce(${col(t, 'caption')}, '')) @@ ${query(q)}`,
  learnItem: (t: string, q: string): Condition =>
    sql`to_tsvector('english', ${col(t, 'title')} || ' ' || coalesce(${col(t, 'body')}, '')) @@ ${query(q)}`,
  course: (t: string, q: string): Condition =>
    sql`to_tsvector('english', ${col(t, 'title')} || ' ' || coalesce(${col(t, 'description')}, '')) @@ ${query(q)}`,
  /**
   * Title, authors and the Paper Card question in English and Bangla, through the stored
   * papers.search_vector (papers_search_idx). A Bangla query finds an English-titled paper
   * through its Bangla card.
   */
  paper: (t: string, q: string): Condition => sql`${col(t, 'search_vector')} @@ ${paperQuery(q)}`,
};

/** Relevance of a paper for `q`, for ordering search results. */
export const paperRank = (t: string, q: string) => sql<number>`ts_rank(${col(t, 'search_vector')}, ${paperQuery(q)})`;

/**
 * Rebuilds a paper's search document. Call it in the same transaction as any change to the paper's
 * title, authors or main idea, or to its Paper Cards. The expression lives in one SQL function
 * (refresh_paper_search, migration 005), so the backfill and the app can't disagree.
 */
export async function refreshPaperSearch(trx: Db, paperId: number): Promise<void> {
  await sql`SELECT refresh_paper_search(${paperId})`.execute(trx);
}

/**
 * Typo-tolerant match on a trigram-indexed column (users.username, topics.name):
 * similar words via pg_trgm's `%`, or a plain substring.
 */
export function fuzzy(table: string, column: string, q: string): Condition {
  const ref = col(table, column);
  return sql`(${ref} % ${q} OR ${ref} ILIKE ${containsPattern(q)})`;
}

export function similarity(table: string, column: string, q: string) {
  return sql<number>`similarity(${col(table, column)}, ${q})`;
}

const escapeLike = (q: string) => q.replace(/[\\%_]/g, (char) => `\\${char}`);

/** `%q%` for ILIKE, with q's own wildcards escaped. */
export const containsPattern = (q: string) => `%${escapeLike(q)}%`;

/** `q%` for ILIKE: starts with q. */
export const startsWithPattern = (q: string) => `${escapeLike(q)}%`;
