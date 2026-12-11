import {
  PAPER_SUMMARY_SECTIONS,
  type ContentLang,
  type PaperCardSource,
  type PaperFigureReuseBasis,
  type PaperSummarySection,
} from '@doshomik/shared';
import { sql, type Expression } from 'kysely';
import { env } from '../../config/env';
import { db, type Db } from '../../db';
import { badRequest } from '../../lib/errors';
import { MEDIA_COLUMNS, mediaView, type MediaView } from '../media/media.service';

/**
 * The Paper Card and the paper's figures on the normalized tables of migration 013:
 *   paper_cards            one header row per paper and language (source, who, when)
 *   paper_card_entries     the text: one row per paragraph or list item, per section, in order
 *   paper_figures          the paper's figures, each one 'paper_figure' upload
 *   paper_figure_texts     a figure's caption and explanation per language
 *   paper_figure_sections  the sections a figure also illustrates
 * Every query on these tables lives here, so their shape is known in one place.
 */

/** A card's text: section key → its paragraphs or items, in order. A missing key means nothing is written. */
export type CardSections = Partial<Record<PaperSummarySection, string[]>>;

const SECTION = new Map<string, (typeof PAPER_SUMMARY_SECTIONS)[number]>(PAPER_SUMMARY_SECTIONS.map((section) => [section.key, section]));

type PaperRef = Expression<number> | string;
const ref = (paperId: PaperRef) => (typeof paperId === 'string' ? sql.ref(paperId) : paperId);

/** The items of one section of a card, in order; `{}` when there are none. `paperId` is a column such as 'p.id'. */
export const sectionItems = (paperId: PaperRef, lang: ContentLang, section: PaperSummarySection) =>
  sql<string[]>`coalesce((SELECT array_agg(e.body ORDER BY e.position) FROM paper_card_entries e
    WHERE e.paper_id = ${ref(paperId)} AND e.lang = ${lang} AND e.section = ${section}), '{}')`;

/** A text section's paragraphs joined with a blank line; null when there are none. */
export const sectionText = (paperId: PaperRef, lang: ContentLang, section: PaperSummarySection) =>
  sql<string | null>`(SELECT string_agg(e.body, E'\n\n' ORDER BY e.position) FROM paper_card_entries e
    WHERE e.paper_id = ${ref(paperId)} AND e.lang = ${lang} AND e.section = ${section})`;

/** The card's headline question (item 1 of 'questions'), which lists and search show. A primary-key lookup. */
export const headlineQuestion = (paperId: PaperRef, lang: ContentLang) =>
  sql<string | null>`(SELECT e.body FROM paper_card_entries e
    WHERE e.paper_id = ${ref(paperId)} AND e.lang = ${lang} AND e.section = 'questions' AND e.position = 1)`;

/** The sections of the card aliased `c`, as one JSON object: { key: [bodies in order] }. */
const sectionsJson = sql<CardSections>`coalesce((
  SELECT json_object_agg(s.section, s.items)
  FROM (SELECT e.section, json_agg(e.body ORDER BY e.position) AS items
        FROM paper_card_entries e WHERE e.paper_id = c.paper_id AND e.lang = c.lang GROUP BY e.section) s), '{}'::json)`;

export interface CardJson {
  source: PaperCardSource;
  updated_at: string;
  sections: CardSections;
}

/** Every card of a paper, keyed by language: { en: { source, updated_at, sections }, bn: … }. */
export const cardsJson = (paperId: PaperRef) =>
  sql<Partial<Record<ContentLang, CardJson>>>`coalesce((
    SELECT json_object_agg(c.lang, json_build_object('source', c.source, 'updated_at', c.updated_at, 'sections', ${sectionsJson}))
    FROM paper_cards c WHERE c.paper_id = ${ref(paperId)}), '{}'::json)`;

/** A paper's cards as staff see them, with who changed each last. */
export function listCardsForStaff(paperId: number, executor: Db = db) {
  return executor
    .selectFrom('paper_cards as c')
    .leftJoin('users as editor', 'editor.id', 'c.updated_by')
    .select(['c.lang', 'c.source', 'c.updated_at', 'editor.username as updated_by', sectionsJson.as('sections')])
    .where('c.paper_id', '=', paperId)
    .orderBy('c.lang')
    .execute();
}

/**
 * Writes a card: creates its header if needed, then replaces each section that was sent (an empty
 * array clears it). Sections not sent stay as they are. Items are trimmed and empty ones dropped.
 * The caller refreshes the paper's search document and writes the audit entry.
 */
export async function writeCardSections(
  trx: Db,
  paperId: number,
  lang: ContentLang,
  card: { source?: PaperCardSource; sections: CardSections },
  userId: number | null,
): Promise<void> {
  const sent: [PaperSummarySection, string[]][] = [];
  for (const [key, items] of Object.entries(card.sections)) {
    const section = SECTION.get(key);
    if (!section) throw badRequest(`Unknown section: ${key}`, 'UNKNOWN_SECTION');
    if (items === undefined) continue;
    const bodies = items.map((item) => item.trim()).filter(Boolean);
    if (bodies.length > section.maxItems) {
      throw badRequest(`${key} holds at most ${section.maxItems} ${section.shape === 'list' ? 'items' : 'paragraphs'}`, 'TOO_MANY_ITEMS');
    }
    sent.push([section.key, bodies]);
  }

  await trx
    .insertInto('paper_cards')
    .values({ paper_id: paperId, lang, source: card.source ?? 'staff', updated_by: userId })
    .onConflict((oc) =>
      oc.columns(['paper_id', 'lang']).doUpdateSet({ ...(card.source ? { source: card.source } : {}), updated_by: userId, updated_at: sql`now()` }),
    )
    .execute();

  for (const [section, bodies] of sent) {
    await trx.deleteFrom('paper_card_entries').where('paper_id', '=', paperId).where('lang', '=', lang).where('section', '=', section).execute();
    if (bodies.length) {
      await trx
        .insertInto('paper_card_entries')
        .values(bodies.map((body, index) => ({ paper_id: paperId, lang, section, position: index + 1, body })))
        .execute();
    }
  }
}

// ---------- Figures ----------

type FigureTexts = Partial<Record<ContentLang, { caption: string; explanation: string | null }>>;

export interface FigureRow {
  id: string;
  paper_id: string;
  label: string;
  page: number | null;
  position: number;
  reuse_basis: PaperFigureReuseBasis;
  media: MediaView | null;
  texts: FigureTexts;
  sections: PaperSummarySection[];
}

/** A figure as the app shows it, with its text in one language. */
export interface FigureView {
  id: string;
  label: string;
  page: number | null;
  url: string | null;
  thumbnail_url: string | null;
  full_url: string | null;
  width: number | null;
  height: number | null;
  caption: string;
  explanation: string | null;
  sections: PaperSummarySection[];
}

/** Whether figures kept for development only ('demo_only') may be served. Never in production. */
export const demoFiguresAllowed = () => env.NODE_ENV !== 'production';

/**
 * The figures of the given papers (by public id), in order, ready images only. 'demo_only'
 * figures are left out in production. One query.
 */
export async function listFigures(paperPublicIds: string[], options: { includeDemo?: boolean } = {}): Promise<Map<string, FigureRow[]>> {
  const byPaper = new Map<string, FigureRow[]>();
  if (paperPublicIds.length === 0) return byPaper;
  const includeDemo = options.includeDemo ?? demoFiguresAllowed();
  const rows = await db
    .selectFrom('paper_figures as f')
    .innerJoin('papers as p', 'p.id', 'f.paper_id')
    .innerJoin('media_assets as m', 'm.id', 'f.media_id')
    .select([
      ...MEDIA_COLUMNS,
      'f.public_id as id',
      'p.public_id as paper_id',
      'f.label',
      'f.page',
      'f.position',
      'f.reuse_basis',
      sql<FigureTexts>`coalesce((SELECT json_object_agg(t.lang, json_build_object('caption', t.caption, 'explanation', t.explanation))
        FROM paper_figure_texts t WHERE t.figure_id = f.id), '{}'::json)`.as('texts'),
      sql<PaperSummarySection[]>`coalesce((SELECT array_agg(fs.section ORDER BY ss.position) FROM paper_figure_sections fs
        JOIN summary_sections ss ON ss.key = fs.section WHERE fs.figure_id = f.id), '{}')`.as('sections'),
    ])
    .where('p.public_id', 'in', paperPublicIds)
    .where('m.status', '=', 'ready')
    .$if(!includeDemo, (qb) => qb.where('f.reuse_basis', '<>', 'demo_only'))
    .orderBy('f.paper_id')
    .orderBy('f.position')
    .execute();

  for (const row of rows) {
    const figure: FigureRow = {
      id: row.id,
      paper_id: row.paper_id,
      label: row.label,
      page: row.page,
      position: row.position,
      reuse_basis: row.reuse_basis as PaperFigureReuseBasis,
      media: mediaView(row, { private: false }),
      texts: row.texts,
      sections: row.sections,
    };
    byPaper.set(row.paper_id, [...(byPaper.get(row.paper_id) ?? []), figure]);
  }
  return byPaper;
}

/** A figure in one language: that language's text, else English, else the label. */
export function figureIn(figure: FigureRow, lang: ContentLang): FigureView {
  const text = figure.texts[lang] ?? figure.texts.en ?? Object.values(figure.texts)[0];
  return {
    id: figure.id,
    label: figure.label,
    page: figure.page,
    url: figure.media?.url ?? null,
    thumbnail_url: figure.media?.thumbnail_url ?? null,
    full_url: figure.media?.full_url ?? null,
    width: figure.media?.width ?? null,
    height: figure.media?.height ?? null,
    caption: text?.caption ?? figure.label,
    explanation: text?.explanation ?? null,
    sections: figure.sections,
  };
}

/** The Prototype 2 `figures` key: [{ url, caption }], with English captions. */
export const legacyFigures = (figures: FigureRow[] = []) =>
  figures.map((figure) => {
    const view = figureIn(figure, 'en');
    return { url: view.url, caption: view.caption };
  });

/** Adds the Prototype 2 `figures` key to rows whose `id` is the paper's public id. One query. */
export async function withLegacyFigures<T extends { id: string }>(rows: T[]) {
  const figures = await listFigures(rows.map((row) => row.id));
  return rows.map((row) => ({ ...row, figures: legacyFigures(figures.get(row.id)) }));
}

/**
 * The internal id of a figure image: a 'paper_figure' upload that finished processing. Anything
 * else is a 400 (and the database's composite foreign key refuses other purposes anyway).
 */
export async function figureMediaId(trx: Db, mediaPublicId: string): Promise<number> {
  const asset = await trx.selectFrom('media_assets').select(['id', 'purpose', 'status']).where('public_id', '=', mediaPublicId).executeTakeFirst();
  if (!asset || asset.purpose !== 'paper_figure') throw badRequest('media must be an upload with purpose "paper_figure"', 'UNKNOWN_REFERENCE');
  if (asset.status !== 'ready') throw badRequest('Wait until the image has finished processing', 'MEDIA_NOT_READY');
  return asset.id;
}
