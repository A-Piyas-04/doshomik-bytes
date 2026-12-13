// Puts the paper explainer videos (demo/explainers, listed in its manifest.json) into storage and
// links each to its Paper Card (paper_cards.explainer_media_id, migration …016).
//
// Each video becomes a ready 'learn' media asset: the MP4 as made (it is already H.264/AAC at a
// phone-friendly bitrate, so it is not re-encoded) and its poster as a JPEG, under
// public/learn/<asset>/, so the API serves plain cacheable URLs. These videos are our own work,
// not cut from the papers, so unlike the demo figures they may be served in production.
//
// Matched on re-runs by `media_assets.provider_asset_id` ("explainer:<paper>/<lang>"): a video
// whose file changed is placed again, and nothing is added twice. A card that does not exist yet
// (the paper library has not been synced) is skipped with a warning.

import type { ContentLang } from '@doshomik/shared';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { env } from '../config/env';
import type { Db } from '../db';
import { storage } from '../lib/storage';
import { processedPrefix } from '../worker/media';

const EXPLAINER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../demo/explainers');

interface ManifestExplainer {
  paper: string;
  lang: ContentLang;
  title: string;
  video: string;
  poster: string;
  width: number;
  height: number;
  duration_ms: number;
  size_bytes: number;
}

export interface PaperExplainersResult {
  /** Videos added, or whose file changed. */
  videos: number;
  /** Manifest entries whose paper card is not in this database. */
  skipped: string[];
}

async function readManifest(): Promise<ManifestExplainer[]> {
  try {
    return (JSON.parse(await readFile(path.join(EXPLAINER_DIR, 'manifest.json'), 'utf8')) as { explainers: ManifestExplainer[] }).explainers;
  } catch {
    return [];
  }
}

/** Copies the video and writes the poster as a JPEG into storage under `prefix`, replacing what was there. */
async function placeExplainerFiles(entry: ManifestExplainer, prefix: string): Promise<void> {
  const scratch = path.resolve(env.MEDIA_DIR, 'work', `explainer-${randomUUID()}`);
  await mkdir(scratch, { recursive: true });
  try {
    await copyFile(path.join(EXPLAINER_DIR, entry.video), path.join(scratch, 'video.mp4'));
    await sharp(path.join(EXPLAINER_DIR, entry.poster)).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(scratch, 'poster.jpg'));
    await storage.putProcessed(scratch, prefix);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

export async function seedPaperExplainers(trx: Db, adminId: number): Promise<PaperExplainersResult> {
  const result: PaperExplainersResult = { videos: 0, skipped: [] };
  for (const entry of await readManifest()) {
    const card = await trx
      .selectFrom('paper_cards as c')
      .innerJoin('papers as p', 'p.id', 'c.paper_id')
      .select(['c.paper_id', 'c.explainer_media_id'])
      .where('p.public_id', '=', entry.paper)
      .where('c.lang', '=', entry.lang)
      .executeTakeFirst();
    if (!card) {
      result.skipped.push(`${entry.paper}/${entry.lang}`);
      continue;
    }

    // The manifest's size is checked against the file, so a replaced video with a stale manifest fails loudly.
    const size = (await stat(path.join(EXPLAINER_DIR, entry.video))).size;
    if (size !== entry.size_bytes) throw new Error(`${entry.video} is ${size} bytes; the manifest says ${entry.size_bytes}. Update manifest.json.`);

    const marker = `explainer:${entry.paper}/${entry.lang}`;
    const existing = await trx.selectFrom('media_assets').select(['id', 'public_id', 'size_bytes']).where('provider_asset_id', '=', marker).executeTakeFirst();
    if (existing && existing.size_bytes === entry.size_bytes && card.explainer_media_id === existing.id) continue;

    const publicId = existing?.public_id ?? randomUUID();
    const prefix = processedPrefix('learn', publicId);
    if (!existing || existing.size_bytes !== entry.size_bytes) await placeExplainerFiles(entry, prefix);
    const media = {
      kind: 'video',
      purpose: 'learn',
      status: 'ready',
      provider: 'self',
      provider_asset_id: marker,
      mime_type: 'video/mp4',
      playback_key: `${prefix}video.mp4`,
      thumbnail_key: `${prefix}poster.jpg`,
      width: entry.width,
      height: entry.height,
      duration_ms: entry.duration_ms,
      size_bytes: entry.size_bytes,
      owner_id: adminId,
    };
    let mediaId: number;
    if (existing) {
      await trx.updateTable('media_assets').set({ ...media, updated_at: new Date() }).where('id', '=', existing.id).execute();
      mediaId = existing.id;
    } else {
      mediaId = (await trx.insertInto('media_assets').values({ ...media, public_id: publicId }).returning('id').executeTakeFirstOrThrow()).id;
    }
    await trx
      .updateTable('paper_cards')
      .set({ explainer_media_id: mediaId, updated_at: new Date() })
      .where('paper_id', '=', card.paper_id)
      .where('lang', '=', entry.lang)
      .execute();
    result.videos += 1;
  }
  return result;
}
