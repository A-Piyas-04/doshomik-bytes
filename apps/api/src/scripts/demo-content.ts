// Puts the demo Learn content (demo-data.ts) into a database:
// - the generated lesson videos, as ready media assets in learn storage;
// - the interactive and diagram lessons, with their HTML pages;
// - the courses that weave them together with the starter notes.
// Videos are progressive MP4s rather than the HLS the upload pipeline makes, so they also play in
// the web build. Media URLs are built from storage keys when read, so they follow PUBLIC_URL.
//
// Safe to run again. Lessons are matched by title and kind, courses by title. A lesson whose
// video or page changed since the last run is refreshed, and a course whose steps differ gets the
// listed ones. Never run in production (`seed.ts` and `seed-demo.ts` check).

import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env';
import type { Db } from '../db';
import { emitSearchSync } from '../lib/outbox';
import { storage } from '../lib/storage';
import { processedPrefix } from '../worker/media';
import { demoCourses, demoHtmlLessons, type DemoStep } from './demo-data';

const DEMO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../demo');

/** One video in demo/media/manifest.json, written by `pnpm demo:generate`. */
interface ManifestEntry {
  slug: string;
  title: string;
  topic: string;
  body: string;
  video: string;
  poster: string;
  width: number;
  height: number;
  duration_ms: number;
  size_bytes: number;
}

export interface DemoResult {
  /** Rows added or refreshed. All zero when the database already had everything. */
  videos: number;
  lessons: number;
  courses: number;
}

async function readManifest(): Promise<ManifestEntry[]> {
  const file = path.join(DEMO_DIR, 'media', 'manifest.json');
  try {
    return JSON.parse(await readFile(file, 'utf8')) as ManifestEntry[];
  } catch {
    throw new Error(`No demo videos at ${file}. Run "pnpm --filter @doshomik/api demo:generate" first.`);
  }
}

async function idsByName(trx: Db, table: 'topics' | 'fields'): Promise<(name: string) => number> {
  const rows = await trx.selectFrom(table).select(['id', 'name']).execute();
  const ids = new Map(rows.map((row) => [row.name, row.id]));
  return (name) => {
    const id = ids.get(name);
    if (id === undefined) throw new Error(`Demo content needs the ${table === 'topics' ? 'concept' : 'area'} "${name}". Run "pnpm db:seed" first.`);
    return id;
  };
}

/** Copies a video and its poster into learn storage under `prefix`, replacing what was there. */
async function placeVideoFiles(entry: ManifestEntry, prefix: string): Promise<void> {
  // A scratch folder beside processed storage, so putProcessed can move it rather than copy.
  const scratch = path.resolve(env.MEDIA_DIR, 'work', `demo-${randomUUID()}`);
  await mkdir(scratch, { recursive: true });
  try {
    await copyFile(path.join(DEMO_DIR, 'media', entry.video), path.join(scratch, 'video.mp4'));
    await copyFile(path.join(DEMO_DIR, 'media', entry.poster), path.join(scratch, 'poster.jpg'));
    await storage.putProcessed(scratch, prefix);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

/** Adds a video lesson, or refreshes it when the generated file changed. Returns its id and whether anything was written. */
async function upsertVideo(trx: Db, entry: ManifestEntry, topicId: number, adminId: number): Promise<{ id: number; changed: boolean }> {
  const existing = await trx
    .selectFrom('learn_items as li')
    .leftJoin('media_assets as m', 'm.id', 'li.media_id')
    .select(['li.id', 'm.id as media_id', 'm.public_id as media_public_id', 'm.size_bytes'])
    .where('li.title', '=', entry.title)
    .where('li.kind', '=', 'video')
    .orderBy('li.id')
    .executeTakeFirst();
  if (existing?.media_id && existing.size_bytes === entry.size_bytes) return { id: existing.id, changed: false };

  const publicId = existing?.media_public_id ?? randomUUID();
  const prefix = processedPrefix('learn', publicId);
  await placeVideoFiles(entry, prefix);
  const media = {
    kind: 'video',
    purpose: 'learn',
    status: 'ready',
    provider: 'self',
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
  if (existing?.media_id) {
    await trx.updateTable('media_assets').set({ ...media, updated_at: new Date() }).where('id', '=', existing.media_id).execute();
    mediaId = existing.media_id;
  } else {
    mediaId = (await trx.insertInto('media_assets').values({ ...media, public_id: publicId }).returning('id').executeTakeFirstOrThrow()).id;
  }

  const fields = { topic_id: topicId, body: entry.body, media_id: mediaId, media_url: null, duration_seconds: Math.round(entry.duration_ms / 1000) };
  let id: number;
  if (existing) {
    await trx.updateTable('learn_items').set({ ...fields, updated_by: adminId, updated_at: new Date() }).where('id', '=', existing.id).execute();
    id = existing.id;
  } else {
    id = (
      await trx
        .insertInto('learn_items')
        .values({ ...fields, title: entry.title, kind: 'video', status: 'published', published_at: new Date(), created_by: adminId, updated_by: adminId })
        .returning('id')
        .executeTakeFirstOrThrow()
    ).id;
  }
  await emitSearchSync(trx, 'learn_item', id);
  return { id, changed: true };
}

/** Adds an interactive or diagram lesson, or refreshes its page and text when they changed. */
async function upsertHtmlLesson(
  trx: Db,
  lesson: (typeof demoHtmlLessons)[number],
  topicId: number,
  adminId: number,
): Promise<{ id: number; changed: boolean }> {
  const html = await readFile(path.join(DEMO_DIR, 'artifacts', `${lesson.file}.html`), 'utf8');
  const existing = await trx
    .selectFrom('learn_items')
    .select(['id', 'html', 'body', 'topic_id'])
    .where('title', '=', lesson.title)
    .where('kind', '=', lesson.kind)
    .orderBy('id')
    .executeTakeFirst();
  if (existing && existing.html === html && existing.body === lesson.body && existing.topic_id === topicId) return { id: existing.id, changed: false };

  let id: number;
  if (existing) {
    await trx
      .updateTable('learn_items')
      .set({ html, body: lesson.body, topic_id: topicId, updated_by: adminId, updated_at: new Date() })
      .where('id', '=', existing.id)
      .execute();
    id = existing.id;
  } else {
    id = (
      await trx
        .insertInto('learn_items')
        .values({
          title: lesson.title,
          kind: lesson.kind,
          topic_id: topicId,
          body: lesson.body,
          html,
          status: 'published',
          published_at: new Date(),
          created_by: adminId,
          updated_by: adminId,
        })
        .returning('id')
        .executeTakeFirstOrThrow()
    ).id;
  }
  await emitSearchSync(trx, 'learn_item', id);
  return { id, changed: true };
}

export async function seedDemoContent(trx: Db, adminId: number): Promise<DemoResult> {
  const result: DemoResult = { videos: 0, lessons: 0, courses: 0 };
  const topicId = await idsByName(trx, 'topics');
  const fieldId = await idsByName(trx, 'fields');

  const stepIds = new Map<DemoStep, number>();
  for (const entry of await readManifest()) {
    const { id, changed } = await upsertVideo(trx, entry, topicId(entry.topic), adminId);
    stepIds.set(`video:${entry.slug}`, id);
    if (changed) result.videos++;
  }
  for (const lesson of demoHtmlLessons) {
    const { id, changed } = await upsertHtmlLesson(trx, lesson, topicId(lesson.topic), adminId);
    stepIds.set(`html:${lesson.file}`, id);
    if (changed) result.lessons++;
  }

  const stepId = async (step: DemoStep): Promise<number> => {
    const known = stepIds.get(step);
    if (known !== undefined) return known;
    if (step.startsWith('note:')) {
      const note = await trx.selectFrom('learn_items').select('id').where('title', '=', step.slice(5)).where('kind', '=', 'text').executeTakeFirst();
      if (note) return note.id;
    }
    throw new Error(`Demo course step "${step}" is missing (a video not generated, a page not in demo/artifacts, or a starter note not seeded).`);
  };

  for (const course of demoCourses) {
    const items = await Promise.all(course.steps.map(stepId));
    const existing = await trx
      .selectFrom('courses')
      .select(['id', 'title', 'description', 'field_id'])
      .where('title', 'in', course.replaces ? [course.title, course.replaces] : [course.title])
      .where('external_url', 'is', null)
      .orderBy('id')
      .executeTakeFirst();

    let id: number;
    let changed = false;
    if (!existing) {
      id = (
        await trx
          .insertInto('courses')
          .values({
            title: course.title,
            description: course.description,
            field_id: fieldId(course.field),
            status: 'published',
            published_at: new Date(),
            created_by: adminId,
            updated_by: adminId,
          })
          .returning('id')
          .executeTakeFirstOrThrow()
      ).id;
      changed = true;
    } else {
      id = existing.id;
      if (existing.title !== course.title || existing.description !== course.description || existing.field_id !== fieldId(course.field)) {
        await trx
          .updateTable('courses')
          .set({ title: course.title, description: course.description, field_id: fieldId(course.field), updated_by: adminId, updated_at: new Date() })
          .where('id', '=', id)
          .execute();
        changed = true;
      }
    }

    const current = await trx.selectFrom('course_items').select('item_id').where('course_id', '=', id).orderBy('position').execute();
    if (current.map((row) => row.item_id).join() !== items.join()) {
      await trx.deleteFrom('course_items').where('course_id', '=', id).execute();
      await trx
        .insertInto('course_items')
        .values(items.map((itemId, index) => ({ course_id: id, item_id: itemId, position: index + 1 })))
        .execute();
      changed = true;
    }
    if (changed) {
      await emitSearchSync(trx, 'course', id);
      result.courses++;
    }
  }
  return result;
}
