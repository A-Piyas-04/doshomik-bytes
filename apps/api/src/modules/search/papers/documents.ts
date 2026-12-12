import { sql } from 'kysely';
import { db } from '../../../db';
import { isPublished } from '../../../db/visibility';

// What paper search reads about each published paper, from the tables staff edit: the paper, its
// area, its Learn first concepts, the TLDR and every section of its Paper Cards in both languages.
// The API builds its word lists from it; the worker cuts it into parts and embeds them.

/** The parts a paper is embedded in (paper_embeddings.part, migration 015). */
export type PaperPart = 'head' | 'problem' | 'approach' | 'results' | 'abstract' | 'body';

export interface PaperDocument {
  id: number;
  publicId: string;
  fieldId: number;
  fieldSlug: string;
  fieldName: string;
  title: string;
  authors: string | null;
  abstract: string | null;
  tldr: string | null;
  year: number | null;
  /** Learn first concepts, by name. */
  topics: string[];
  /** Card sections by language: section key → its paragraphs or items, in order. */
  cards: { en: Map<string, string[]>; bn: Map<string, string[]> };
  /** The default Research order (1 = first), or null when unranked. */
  trendRank: number | null;
  /** md5 of everything above that search reads (`documentHash`). */
  hash: string;
}

/**
 * md5 over every input of a paper's search document. The worker compares it with the hash its
 * vectors were made from, so any change, by any write path, gets the paper re-embedded.
 */
export const documentHash = sql<string>`md5(concat_ws(chr(31),
  p.title, p.authors, p.abstract, p.year::text, f.name, pmd.tldr,
  (SELECT string_agg(e.lang || ':' || e.section || ':' || e.position || ':' || e.body, chr(30) ORDER BY e.lang, e.section, e.position)
     FROM paper_card_entries e WHERE e.paper_id = p.id),
  (SELECT string_agg(t.name, chr(30) ORDER BY t.name)
     FROM paper_prerequisites pp JOIN topics t ON t.id = pp.topic_id WHERE pp.paper_id = p.id)))`;

/** Published papers' search documents: all of them, or the given internal ids. */
export async function loadDocuments(ids?: number[]): Promise<PaperDocument[]> {
  if (ids && ids.length === 0) return [];
  const papers = await db
    .selectFrom('papers as p')
    .innerJoin('fields as f', 'f.id', 'p.field_id')
    .innerJoin('paper_metadata as pmd', 'pmd.paper_id', 'p.id')
    .innerJoin('paper_metrics as pm', 'pm.paper_id', 'p.id')
    .where(isPublished('p'))
    .$if(ids !== undefined, (qb) => qb.where('p.id', 'in', ids!))
    .select([
      'p.id',
      'p.public_id',
      'p.field_id',
      'f.slug as field_slug',
      'f.name as field_name',
      'p.title',
      'p.authors',
      'p.abstract',
      'p.year',
      'pmd.tldr',
      'pm.trend_rank',
      documentHash.as('hash'),
    ])
    .orderBy('p.id')
    .execute();
  if (papers.length === 0) return [];
  const paperIds = papers.map((p) => p.id);

  const [entries, topics] = await Promise.all([
    db
      .selectFrom('paper_card_entries')
      .select(['paper_id', 'lang', 'section', 'body'])
      .where('paper_id', 'in', paperIds)
      .orderBy('paper_id')
      .orderBy('section')
      .orderBy('position')
      .execute(),
    db
      .selectFrom('paper_prerequisites as pp')
      .innerJoin('topics as t', 't.id', 'pp.topic_id')
      .select(['pp.paper_id', 't.name'])
      .where('pp.paper_id', 'in', paperIds)
      .orderBy('pp.paper_id')
      .orderBy('pp.position')
      .execute(),
  ]);

  const docs = new Map<number, PaperDocument>(
    papers.map((p) => [
      p.id,
      {
        id: p.id,
        publicId: p.public_id,
        fieldId: p.field_id,
        fieldSlug: p.field_slug,
        fieldName: p.field_name,
        title: p.title,
        authors: p.authors,
        abstract: p.abstract,
        tldr: p.tldr,
        year: p.year,
        topics: [],
        cards: { en: new Map(), bn: new Map() },
        trendRank: p.trend_rank,
        hash: p.hash,
      },
    ]),
  );
  for (const entry of entries) {
    const cards = docs.get(entry.paper_id)?.cards;
    if (!cards || (entry.lang !== 'en' && entry.lang !== 'bn')) continue;
    const list = cards[entry.lang].get(entry.section) ?? [];
    list.push(entry.body);
    cards[entry.lang].set(entry.section, list);
  }
  for (const topic of topics) {
    const doc = docs.get(topic.paper_id);
    if (doc && !doc.topics.includes(topic.name)) doc.topics.push(topic.name);
  }
  return [...docs.values()];
}

/** Every piece of text a paper is searched by, for the word lists (titles, authors and all card text). */
export function allText(doc: PaperDocument): string[] {
  const out = [doc.title, doc.fieldName, ...doc.topics];
  if (doc.authors) out.push(doc.authors);
  if (doc.abstract) out.push(doc.abstract);
  if (doc.tldr) out.push(doc.tldr);
  for (const lang of ['en', 'bn'] as const) for (const items of doc.cards[lang].values()) out.push(...items);
  return out;
}

/** The phrases suggestions complete to: the title, its area, its concepts and its headline questions. */
export function phraseSources(doc: PaperDocument): { text: string; weight: number }[] {
  const out = [
    { text: doc.title, weight: 3 },
    { text: doc.fieldName, weight: 2 },
    ...doc.topics.map((text) => ({ text, weight: 2 })),
  ];
  for (const lang of ['en', 'bn'] as const) {
    for (const text of doc.cards[lang].get('questions') ?? []) out.push({ text, weight: 1 });
    for (const text of doc.cards[lang].get('key_idea') ?? []) out.push({ text, weight: 0.5 });
  }
  return out;
}

/** Characters of one part sent to the model; its tokenizer stops at 512 tokens anyway. */
const PART_CHARS = 1800;

const joined = (...pieces: (string | null | undefined)[]) =>
  pieces
    .filter((piece): piece is string => !!piece && piece.trim().length > 0)
    .join(' ')
    .slice(0, PART_CHARS);

/**
 * A paper cut into the parts that get their own vector. The head (title, area, concepts, headline
 * questions, key idea, TLDR) carries what the paper is about; the others let a match in its
 * problem, method or results count. Bangla cards get a head and a body of their own.
 */
export function partsOf(doc: PaperDocument): { lang: 'en' | 'bn'; part: PaperPart; text: string }[] {
  const en = (section: string) => doc.cards.en.get(section)?.join(' ');
  const bn = (section: string) => doc.cards.bn.get(section)?.join(' ');
  const parts: { lang: 'en' | 'bn'; part: PaperPart; text: string }[] = [
    { lang: 'en', part: 'head', text: joined(`${doc.title}.`, `${doc.fieldName}.`, doc.topics.join(', '), en('questions'), en('key_idea'), doc.tldr) },
    { lang: 'en', part: 'problem', text: joined(doc.title, en('problem'), en('research_gap')) },
    { lang: 'en', part: 'approach', text: joined(doc.title, en('contributions'), en('method'), en('data')) },
    { lang: 'en', part: 'results', text: joined(doc.title, en('findings'), en('evaluation'), en('limitations'), en('applications')) },
    { lang: 'en', part: 'abstract', text: joined(doc.title, doc.abstract) },
  ];
  if (doc.cards.bn.size > 0) {
    parts.push({ lang: 'bn', part: 'head', text: joined(doc.title, bn('questions'), bn('key_idea')) });
    const rest = [...doc.cards.bn.entries()].filter(([section]) => section !== 'questions' && section !== 'key_idea').flatMap(([, items]) => items);
    parts.push({ lang: 'bn', part: 'body', text: joined(...rest) });
  }
  // A part that is only the title repeats the head: leave it out.
  return parts.filter((p) => p.text.length > 0 && (p.part === 'head' || p.text !== doc.title));
}
