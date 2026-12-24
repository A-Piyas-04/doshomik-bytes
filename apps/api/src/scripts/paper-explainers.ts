// Puts our paper videos (demo/explainers, listed in its manifest.json) into storage and links each
// to its Paper Card:
//   - `explainers`: the overview video of a card (paper_cards.explainer_media_id, migration …016),
//     played by the paper's Video tab;
//   - `sections`: the short video of one section of the card's brief (paper_section_videos,
//     migration …017), played by the paper's Breakdown viewer.
//
// Each video becomes a ready 'learn' media asset: the MP4 as made (it is already H.264/AAC at a
// phone-friendly bitrate, so it is not re-encoded) and its poster as a JPEG, under
// public/learn/<asset>/, so the API serves plain cacheable URLs. A section video without a poster
// gets a frame of its own, taken by ffmpeg. These videos are our own work, not cut from the papers,
// so unlike the demo figures they may be served in production.
//
// Matched on re-runs by `media_assets.provider_asset_id` ("explainer:<paper>/<lang>",
// "section-video:<paper>/<lang>/<section>"): a video whose file changed is placed again, and
// nothing is added twice. A card that does not exist yet (the paper library has not been synced)
// is skipped with a warning.

import { PAPER_BRIEF_SECTIONS, type ContentLang, type PaperBriefSection } from '@doshomik/shared';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { env } from '../config/env';
import type { Db } from '../db';
import { storage } from '../lib/storage';
import { processedPrefix } from '../worker/media';

const EXPLAINER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../demo/explainers');
const execFileAsync = promisify(execFile);

interface ManifestVideo {
  paper: string;
  lang: ContentLang;
  title: string;
  video: string;
  /** Optional for section videos: without one, a frame of the video is used. */
  poster?: string;
  width: number;
  height: number;
  duration_ms: number;
  size_bytes: number;
}

interface ManifestSectionVideo extends ManifestVideo {
  section: PaperBriefSection;
}

interface Manifest {
  explainers?: ManifestVideo[];
  sections?: ManifestSectionVideo[];
}

export interface PaperExplainersResult {
  /** Videos added, or whose file changed: overviews and section videos together. */
  videos: number;
  /** Manifest entries left out: their paper card is not in this database, or no poster could be made. */
  skipped: string[];
  /** Section videos taken away because the manifest no longer lists them. */
  removed: number;
}

/** A section video without a poster, where ffmpeg could not take a frame: that video is skipped, not the seed. */
class PosterError extends Error {}

async function readManifest(): Promise<Manifest> {
  try {
    return JSON.parse(await readFile(path.join(EXPLAINER_DIR, 'manifest.json'), 'utf8')) as Manifest;
  } catch {
    return {};
  }
}

/** The poster, or a frame two seconds in (the first frame is often a fade from black). */
async function writePoster(entry: ManifestVideo, scratch: string): Promise<void> {
  const out = path.join(scratch, 'poster.jpg');
  if (entry.poster) {
    await sharp(path.join(EXPLAINER_DIR, entry.poster)).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
    return;
  }
  const at = Math.min(2, entry.duration_ms / 2000).toFixed(2);
  try {
    await execFileAsync(env.FFMPEG_PATH, ['-y', '-v', 'error', '-ss', at, '-i', path.join(scratch, 'video.mp4'), '-frames:v', '1', '-q:v', '3', out]);
  } catch (error) {
    const why = (error as NodeJS.ErrnoException).code === 'ENOENT' ? `ffmpeg is not at "${env.FFMPEG_PATH}"` : (error as Error).message;
    throw new PosterError(`${entry.video} has no poster and no frame could be taken (${why}). Add a poster to the manifest.`);
  }
}

/** Copies the video and writes the poster as a JPEG into storage under `prefix`, replacing what was there. */
async function placeFiles(entry: ManifestVideo, prefix: string): Promise<void> {
  const scratch = path.resolve(env.MEDIA_DIR, 'work', `explainer-${randomUUID()}`);
  await mkdir(scratch, { recursive: true });
  try {
    await copyFile(path.join(EXPLAINER_DIR, entry.video), path.join(scratch, 'video.mp4'));
    await writePoster(entry, scratch);
    await storage.putProcessed(scratch, prefix);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

/**
 * The video's ready media asset, matched by `marker`: added, or placed again when its file changed.
 * `linkedId` is the asset the card links to now; when it is this one and nothing changed, returns
 * null (nothing to do).
 */
async function upsertVideoAsset(trx: Db, entry: ManifestVideo, marker: string, adminId: number, linkedId: number | null): Promise<number | null> {
  // The manifest's size is checked against the file, so a replaced video with a stale manifest fails loudly.
  const size = (await stat(path.join(EXPLAINER_DIR, entry.video))).size;
  if (size !== entry.size_bytes) throw new Error(`${entry.video} is ${size} bytes; the manifest says ${entry.size_bytes}. Update manifest.json.`);

  const existing = await trx.selectFrom('media_assets').select(['id', 'public_id', 'size_bytes']).where('provider_asset_id', '=', marker).executeTakeFirst();
  if (existing && existing.size_bytes === entry.size_bytes && linkedId === existing.id) return null;

  const publicId = existing?.public_id ?? randomUUID();
  const prefix = processedPrefix('learn', publicId);
  if (!existing || existing.size_bytes !== entry.size_bytes) await placeFiles(entry, prefix);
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
  if (existing) {
    await trx.updateTable('media_assets').set({ ...media, updated_at: new Date() }).where('id', '=', existing.id).execute();
    return existing.id;
  }
  return (await trx.insertInto('media_assets').values({ ...media, public_id: publicId }).returning('id').executeTakeFirstOrThrow()).id;
}

/** The card's paper row id and its current overview video, or undefined when the card is not in this database. */
const findCard = (trx: Db, entry: ManifestVideo) =>
  trx
    .selectFrom('paper_cards as c')
    .innerJoin('papers as p', 'p.id', 'c.paper_id')
    .select(['c.paper_id', 'c.explainer_media_id'])
    .where('p.public_id', '=', entry.paper)
    .where('c.lang', '=', entry.lang)
    .executeTakeFirst();

export async function seedPaperExplainers(trx: Db, adminId: number): Promise<PaperExplainersResult> {
  const result: PaperExplainersResult = { videos: 0, skipped: [], removed: 0 };
  const manifest = await readManifest();

  for (const entry of manifest.explainers ?? []) {
    const card = await findCard(trx, entry);
    if (!card) {
      result.skipped.push(`${entry.paper}/${entry.lang}: no such card`);
      continue;
    }
    const mediaId = await upsertVideoAsset(trx, entry, `explainer:${entry.paper}/${entry.lang}`, adminId, card.explainer_media_id);
    if (mediaId === null) continue;
    await trx
      .updateTable('paper_cards')
      .set({ explainer_media_id: mediaId, updated_at: new Date() })
      .where('paper_id', '=', card.paper_id)
      .where('lang', '=', entry.lang)
      .execute();
    result.videos += 1;
  }

  for (const entry of manifest.sections ?? []) {
    if (!PAPER_BRIEF_SECTIONS.includes(entry.section)) throw new Error(`${entry.video}: "${entry.section}" is not a brief section (${PAPER_BRIEF_SECTIONS.join(', ')}).`);
    const card = await findCard(trx, entry);
    if (!card) {
      result.skipped.push(`${entry.paper}/${entry.lang}/${entry.section}: no such card`);
      continue;
    }
    const linked = await trx
      .selectFrom('paper_section_videos')
      .select('media_id')
      .where('paper_id', '=', card.paper_id)
      .where('lang', '=', entry.lang)
      .where('section', '=', entry.section)
      .executeTakeFirst();
    let mediaId: number | null;
    try {
      // The files are placed before any row is written, so a skipped video leaves nothing behind.
      mediaId = await upsertVideoAsset(trx, entry, sectionMarker(entry), adminId, linked?.media_id ?? null);
    } catch (error) {
      if (!(error instanceof PosterError)) throw error;
      result.skipped.push(`${entry.paper}/${entry.lang}/${entry.section}: ${error.message}`);
      continue;
    }
    if (mediaId === null) continue;
    await trx
      .insertInto('paper_section_videos')
      .values({ paper_id: card.paper_id, lang: entry.lang, section: entry.section, media_id: mediaId })
      .onConflict((oc) => oc.columns(['paper_id', 'lang', 'section']).doUpdateSet({ media_id: mediaId, updated_at: new Date() }))
      .execute();
    result.videos += 1;
  }

  // A section video the manifest no longer lists (taken out, or moved to another section or
  // language) goes: its asset, its files and, by cascade, its row. Only when the manifest was read.
  if (manifest.sections) {
    const listed = manifest.sections.map(sectionMarker);
    const stale = await trx
      .selectFrom('media_assets')
      .select(['id', 'public_id'])
      .where('provider_asset_id', 'like', 'section-video:%')
      .$if(listed.length > 0, (qb) => qb.where('provider_asset_id', 'not in', listed))
      .execute();
    if (stale.length) {
      await trx.deleteFrom('media_assets').where('id', 'in', stale.map((asset) => asset.id)).execute();
      for (const asset of stale) await storage.deleteProcessed(processedPrefix('learn', asset.public_id));
      result.removed = stale.length;
    }
  }
  return result;
}

const sectionMarker = (entry: ManifestSectionVideo) => `section-video:${entry.paper}/${entry.lang}/${entry.section}`;
