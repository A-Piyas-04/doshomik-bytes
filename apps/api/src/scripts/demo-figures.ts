// Puts the demo paper figures (demo/figures, cut from the real papers by `pnpm demo:figures`) into
// a development database, and fills card sections that the seed papers gained since the database
// was seeded (research gap, contributions, applications…).
//
// Every figure is stored with reuse_basis 'demo_only', so the API never serves it in production.
// Matched on re-runs by `media_assets.provider_asset_id` ("demo-figure:<paper>/<file>"): an image
// that changed is reprocessed, captions, explanations and section tags are rewritten, and nothing
// is added twice. Figures staff added by hand keep their order after the demo ones.
// Never run in production (`seed.ts` and `seed-demo.ts` check).

import { PAPER_SUMMARY_SECTION_KEYS, type PaperSummarySection } from '@doshomik/shared';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from 'kysely';
import sharp from 'sharp';
import { env } from '../config/env';
import type { Db } from '../db';
import { storage } from '../lib/storage';
import { writeCardSections } from '../modules/research/cards';
import { processedPrefix, writeImageVariants } from '../worker/media';
import { cardSections, papers as seedPapers } from './seed-data';

const FIGURE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../demo/figures');

type Text = { en: string; bn?: string };
interface ManifestPaper {
  key: string;
  title: string;
  figures: { file: string; page: number; label: string; sections: PaperSummarySection[]; caption: Text; explanation: Text }[];
}

export interface DemoFiguresResult {
  /** Figures added, or whose image changed. */
  figures: number;
  /** Card sections that were empty and are now filled from seed-data.ts. */
  sections: number;
}

async function readManifest(): Promise<ManifestPaper[]> {
  try {
    return JSON.parse(await readFile(path.join(FIGURE_DIR, 'figures.json'), 'utf8')) as ManifestPaper[];
  } catch {
    return [];
  }
}

/** Makes the WebP variants of one figure and moves them into storage under `prefix`. */
async function placeFigureFiles(file: string, prefix: string): Promise<void> {
  const scratch = path.resolve(env.MEDIA_DIR, 'work', `demo-${randomUUID()}`);
  await mkdir(scratch, { recursive: true });
  try {
    await writeImageVariants(file, scratch);
    await storage.putProcessed(scratch, prefix);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

/** Fills the sections a seed paper's card has in seed-data.ts but not yet in the database. */
async function fillCardSections(trx: Db, adminId: number): Promise<number> {
  let filled = 0;
  for (const paper of seedPapers) {
    const row = await trx.selectFrom('papers').select('id').where('title', '=', paper.title).executeTakeFirst();
    if (!row) continue;
    for (const [lang, card] of [['en', paper.en], ['bn', paper.bn]] as const) {
      if (!card) continue;
      const present = new Set(
        (await trx.selectFrom('paper_card_entries').select('section').distinct().where('paper_id', '=', row.id).where('lang', '=', lang).execute()).map(
          (entry) => entry.section,
        ),
      );
      const missing = Object.fromEntries(Object.entries(cardSections(card)).filter(([key, items]) => !present.has(key) && items?.length));
      if (Object.keys(missing).length === 0) continue;
      await writeCardSections(trx, row.id, lang, { sections: missing }, adminId);
      filled += Object.keys(missing).length;
    }
  }
  return filled;
}

export async function seedDemoFigures(trx: Db, adminId: number): Promise<DemoFiguresResult> {
  const result: DemoFiguresResult = { figures: 0, sections: await fillCardSections(trx, adminId) };
  // Positions are rewritten in place below, so uniqueness is checked when the transaction ends.
  await sql`SET CONSTRAINTS paper_figures_paper_position_key DEFERRED`.execute(trx);

  const manifest = await readManifest();

  // Demo figures no longer in the manifest are deleted with their files.
  const wanted = new Set(manifest.flatMap((paper) => paper.figures.map((figure) => `demo-figure:${paper.key}/${figure.file}`)));
  const stale = (
    await trx.selectFrom('media_assets').select(['id', 'public_id', 'provider_asset_id']).where('provider_asset_id', 'like', 'demo-figure:%').execute()
  ).filter((media) => !wanted.has(media.provider_asset_id!));
  for (const media of stale) {
    await trx.deleteFrom('paper_figures').where('media_id', '=', media.id).execute();
    await trx.deleteFrom('media_assets').where('id', '=', media.id).execute();
    await storage.deleteProcessed(processedPrefix('paper_figure', media.public_id));
    result.figures++;
  }

  for (const paper of manifest) {
    const paperRow = await trx.selectFrom('papers').select('id').where('title', '=', paper.title).executeTakeFirst();
    if (!paperRow) {
      console.warn(`Demo figures: no paper titled "${paper.title}", skipped.`);
      continue;
    }
    const kept: number[] = [];
    for (const [index, figure] of paper.figures.entries()) {
      const file = path.join(FIGURE_DIR, paper.key, figure.file);
      const sizeBytes = (await stat(file)).size;
      const marker = `demo-figure:${paper.key}/${figure.file}`;
      const existing = await trx
        .selectFrom('media_assets')
        .select(['id', 'public_id', 'size_bytes'])
        .where('provider_asset_id', '=', marker)
        .executeTakeFirst();

      let mediaId = existing?.id;
      if (!existing || existing.size_bytes !== sizeBytes) {
        const publicId = existing?.public_id ?? randomUUID();
        const prefix = processedPrefix('paper_figure', publicId);
        await placeFigureFiles(file, prefix);
        const { width = 0, height = 0 } = await sharp(file).metadata();
        const media = {
          kind: 'image',
          purpose: 'paper_figure',
          status: 'ready',
          provider: 'self',
          provider_asset_id: marker,
          mime_type: 'image/png',
          playback_key: prefix,
          thumbnail_key: `${prefix}thumb.webp`,
          width,
          height,
          size_bytes: sizeBytes,
          owner_id: adminId,
        };
        if (existing) await trx.updateTable('media_assets').set({ ...media, updated_at: new Date() }).where('id', '=', existing.id).execute();
        else mediaId = (await trx.insertInto('media_assets').values({ ...media, public_id: publicId }).returning('id').executeTakeFirstOrThrow()).id;
        result.figures++;
      }

      const fields = { paper_id: paperRow.id, position: index + 1, label: figure.label, page: figure.page, reuse_basis: 'demo_only', updated_by: adminId };
      const row = await trx.selectFrom('paper_figures').select('id').where('media_id', '=', mediaId!).executeTakeFirst();
      let figureId: number;
      if (row) {
        await trx.updateTable('paper_figures').set({ ...fields, updated_at: new Date() }).where('id', '=', row.id).execute();
        figureId = row.id;
      } else {
        figureId = (await trx.insertInto('paper_figures').values({ ...fields, media_id: mediaId!, created_by: adminId }).returning('id').executeTakeFirstOrThrow()).id;
        if (existing) result.figures++;
      }
      kept.push(figureId);

      await trx.deleteFrom('paper_figure_texts').where('figure_id', '=', figureId).execute();
      await trx
        .insertInto('paper_figure_texts')
        .values(
          (['en', 'bn'] as const)
            .filter((lang) => figure.caption[lang])
            .map((lang) => ({ figure_id: figureId, lang, caption: figure.caption[lang]!, explanation: figure.explanation[lang] ?? null })),
        )
        .execute();
      await trx.deleteFrom('paper_figure_sections').where('figure_id', '=', figureId).execute();
      const sections = figure.sections.filter((key) => (PAPER_SUMMARY_SECTION_KEYS as readonly string[]).includes(key));
      if (sections.length) await trx.insertInto('paper_figure_sections').values(sections.map((section) => ({ figure_id: figureId, section }))).execute();
    }

    // Figures staff added by hand follow the demo ones, in their current order.
    const others = await trx
      .selectFrom('paper_figures')
      .select('id')
      .where('paper_id', '=', paperRow.id)
      .$if(kept.length > 0, (qb) => qb.where('id', 'not in', kept))
      .orderBy('position')
      .execute();
    for (const [index, other] of others.entries()) {
      await trx.updateTable('paper_figures').set({ position: kept.length + index + 1 }).where('id', '=', other.id).execute();
    }
  }
  return result;
}
