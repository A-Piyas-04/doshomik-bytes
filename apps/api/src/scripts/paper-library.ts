// Puts the app's paper library (@doshomik/shared/papers) into the database, under the same public
// ids, so the server's saves, reading steps, notes, discussion, Learn first, lineage, roadmaps and
// search all refer to the papers the app shows from its own copy.
//
// Safe to repeat. A paper is matched by its public id, else by its title (a database seeded before
// the library existed): its id, metadata and card are brought in line with the library. Learn first
// rows are added to a paper that has none, citations that are missing are added, and with
// `roadmaps: true` each area's roadmap is replaced by the library's. Nothing is deleted except
// replaced roadmap steps.

import { PAPER_SUMMARY_SECTION_KEYS } from '@doshomik/shared';
import { PAPER_LIBRARY, type LibraryPrerequisite } from '@doshomik/shared/papers';
import { sql } from 'kysely';
import type { Db } from '../db';
import { writeCardSections } from '../modules/research/cards';
import { createPaperCompanions } from '../modules/research/research.service';
import { edges, roadmaps } from './seed-data';

export interface PaperLibraryResult {
  added: number;
  updated: number;
  cards: number;
  prerequisites: number;
  edges: number;
  roadmaps: number;
}

/** A date column as YYYY-MM-DD. node-postgres reads a date as local midnight, so local parts. */
function dateOnly(value: Date | string | null): string | null {
  if (value === null) return null;
  if (typeof value === 'string') return value.slice(0, 10);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/** id by name, title or slug, failing loudly on one the database doesn't have. */
async function index(rows: Promise<{ id: number; key: string }[]>, what: string) {
  const map = new Map((await rows).map((row) => [row.key, row.id]));
  return (key: string): number => {
    const id = map.get(key);
    if (id === undefined) throw new Error(`Paper library: no ${what} "${key}" in the database`);
    return id;
  };
}

export async function syncPaperLibrary(trx: Db, adminId: number, options: { roadmaps: boolean }): Promise<PaperLibraryResult> {
  const result: PaperLibraryResult = { added: 0, updated: 0, cards: 0, prerequisites: 0, edges: 0, roadmaps: 0 };
  const fieldBySlug = await index(trx.selectFrom('fields').select(['id', 'slug as key']).execute(), 'area');
  const fieldByName = await index(trx.selectFrom('fields').select(['id', 'name as key']).execute(), 'area');

  const topic = await index(trx.selectFrom('topics').select(['id', 'name as key']).execute(), 'topic');
  // A Learn first link: the lesson or quiz the seed names, else (a database whose demo content
  // renamed the starter lessons) the topic's first published lesson, else no link.
  const items = await trx.selectFrom('learn_items').select(['id', 'title', 'topic_id', 'status']).orderBy('id').execute();
  const quizzes = new Map((await trx.selectFrom('quizzes').select(['id', 'title']).execute()).map((row) => [row.title, row.id]));
  const itemByTitle = new Map(items.map((row) => [row.title, row.id]));
  const firstLesson = new Map<number, number>();
  for (const row of items) if (row.status === 'published' && row.topic_id !== null && !firstLesson.has(row.topic_id)) firstLesson.set(row.topic_id, row.id);
  const link = (pre: LibraryPrerequisite, topicId: number) => {
    const quizId = pre.quiz ? quizzes.get(pre.quiz) : undefined;
    if (quizId !== undefined) return { learn_item_id: null, quiz_id: quizId };
    const itemId = (pre.lesson ? itemByTitle.get(pre.lesson) : undefined) ?? firstLesson.get(topicId) ?? null;
    return { learn_item_id: itemId, quiz_id: null };
  };

  const paperIds = new Map<string, number>(); // title → id
  for (const paper of PAPER_LIBRARY) {
    const values = {
      field_id: fieldBySlug(paper.field),
      title: paper.title,
      authors: paper.authors,
      year: paper.year,
      venue: paper.venue,
      published_on: paper.published_on,
      paper_url: paper.paper_url,
      pdf_url: paper.pdf_url,
      code_url: paper.code_url,
    };
    const existing =
      (await trx.selectFrom('papers').selectAll().where('public_id', '=', paper.id).executeTakeFirst()) ??
      (await trx.selectFrom('papers').selectAll().where('title', '=', paper.title).orderBy('id').executeTakeFirst());

    let id: number;
    if (existing) {
      id = existing.id;
      const published = dateOnly(existing.published_on);
      const same =
        existing.public_id === paper.id &&
        existing.field_id === values.field_id &&
        existing.title === values.title &&
        existing.authors === values.authors &&
        existing.year === values.year &&
        existing.venue === values.venue &&
        published === values.published_on &&
        existing.paper_url === values.paper_url &&
        existing.pdf_url === values.pdf_url &&
        existing.code_url === values.code_url;
      if (!same) {
        await trx
          .updateTable('papers')
          .set({ ...values, public_id: paper.id, updated_by: adminId, updated_at: new Date() })
          .where('id', '=', id)
          .execute();
        await trx.updateTable('paper_metadata').set({ arxiv_id: paper.arxiv_id }).where('paper_id', '=', id).execute();
        result.updated++;
      }
    } else {
      id = (
        await trx
          .insertInto('papers')
          .values({ ...values, public_id: paper.id, status: 'published', published_at: new Date(), created_by: adminId, updated_by: adminId })
          .returning('id')
          .executeTakeFirstOrThrow()
      ).id;
      await createPaperCompanions(trx, id, { arxiv_id: paper.arxiv_id });
      result.added++;
    }
    paperIds.set(paper.title, id);

    // The card: rewritten only where the database differs from the library.
    for (const lang of ['en', 'bn'] as const) {
      const card = paper.cards[lang];
      if (!card) continue;
      const rows = await trx
        .selectFrom('paper_card_entries')
        .select(['section', 'body'])
        .where('paper_id', '=', id)
        .where('lang', '=', lang)
        .orderBy('section')
        .orderBy('position')
        .execute();
      const stored = new Map<string, string[]>();
      for (const row of rows) stored.set(row.section, [...(stored.get(row.section) ?? []), row.body]);
      const changed = PAPER_SUMMARY_SECTION_KEYS.filter((key) => JSON.stringify(stored.get(key) ?? []) !== JSON.stringify(card[key]));
      if (changed.length === 0) continue;
      await writeCardSections(trx, id, lang, { source: 'staff', sections: Object.fromEntries(changed.map((key) => [key, card[key]])) }, adminId);
      result.cards++;
    }

    // Learn first: only for a paper that has none, so staff edits are kept.
    const hasPrerequisites = await trx.selectFrom('paper_prerequisites').select('paper_id').where('paper_id', '=', id).limit(1).executeTakeFirst();
    if (!hasPrerequisites && paper.prerequisites.length) {
      await trx
        .insertInto('paper_prerequisites')
        .values(
          paper.prerequisites.map((pre, position) => {
            const topicId = topic(pre.topic);
            return { paper_id: id, topic_id: topicId, position: position + 1, label: pre.label ?? null, why: pre.why, ...link(pre, topicId) };
          }),
        )
        .execute();
      result.prerequisites++;
    }
  }

  const paperId = (title: string) => {
    const id = paperIds.get(title);
    if (id === undefined) throw new Error(`Paper library: "${title}" is not in the library`);
    return id;
  };

  const addedEdges = await trx
    .insertInto('paper_edges')
    .values(
      edges.map((edge) => ({
        citing_paper_id: paperId(edge.citing),
        cited_paper_id: paperId(edge.cited),
        intent: edge.intent,
        is_influential: edge.influential ?? false,
        source: 'staff',
      })),
    )
    .onConflict((oc) => oc.columns(['citing_paper_id', 'cited_paper_id']).doNothing())
    .returning('citing_paper_id')
    .execute();
  result.edges = addedEdges.length;

  if (options.roadmaps) {
    for (const [field, steps] of Object.entries(roadmaps)) {
      const fieldId = fieldByName(field);
      const current = await trx.selectFrom('roadmap_steps').select(['paper_id', 'note']).where('field_id', '=', fieldId).orderBy('position').execute();
      const wanted = steps.map((step) => ({ paper_id: paperId(step.paper), note: step.note }));
      if (JSON.stringify(current) === JSON.stringify(wanted)) continue;
      await trx.deleteFrom('roadmap_steps').where('field_id', '=', fieldId).execute();
      await trx
        .insertInto('roadmap_steps')
        .values(wanted.map((step, index) => ({ field_id: fieldId, position: index + 1, ...step })))
        .execute();
      result.roadmaps++;
    }
  }

  if (result.added + result.updated + result.cards > 0) {
    await sql`SELECT refresh_paper_search(id) FROM papers WHERE id = ANY(${[...paperIds.values()]})`.execute(trx);
  }
  return result;
}

/** The library papers' database ids by title, for seeding activity that refers to them. */
export async function libraryPaperIds(trx: Db): Promise<(title: string) => number> {
  const rows = await trx
    .selectFrom('papers')
    .select(['id', 'title'])
    .where(
      'public_id',
      'in',
      PAPER_LIBRARY.map((paper) => paper.id),
    )
    .execute();
  const ids = new Map(rows.map((row) => [row.title, row.id]));
  return (title: string) => {
    const id = ids.get(title);
    if (id === undefined) throw new Error(`Seed data references unknown paper "${title}"`);
    return id;
  };
}
