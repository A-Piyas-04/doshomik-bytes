// Puts the demo Learn content (demo-data.ts) into a database:
// - the extra topics and short notes the demo courses need;
// - the generated lesson videos, and the lesson cuts of archive reels (demo/media/archive), as
//   ready media assets in learn storage;
// - the interactive and diagram lessons, with their HTML pages;
// - the courses that weave them together with the starter notes.
// Videos are progressive MP4s rather than the HLS the upload pipeline makes, so they also play in
// the web build. Media URLs are built from storage keys when read, so they follow PUBLIC_URL.
//
// Safe to run again. Lessons are matched by title and kind, courses by title. A lesson whose
// video or page changed since the last run is refreshed, and a course whose steps differ gets the
// listed ones. Never run in production (`seed.ts` and `seed-demo.ts` check).

import { randomUUID } from 'node:crypto';
import { sql } from 'kysely';
import { copyFile, mkdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env';
import type { Db } from '../db';
import { emitSearchSync } from '../lib/outbox';
import { storage } from '../lib/storage';
import { slugify } from '../lib/validation';
import { processedPrefix } from '../worker/media';
import { demoCourses, demoHtmlLessons, demoNotes, type DemoStep, demoTopics } from './demo-data';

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
  /** Reel posts from the video library added or refreshed. */
  reels: number;
}

async function readManifest(): Promise<ManifestEntry[]> {
  const file = path.join(DEMO_DIR, 'media', 'manifest.json');
  let entries: ManifestEntry[];
  try {
    entries = JSON.parse(await readFile(file, 'utf8')) as ManifestEntry[];
  } catch {
    throw new Error(`No demo videos at ${file}. Run "pnpm --filter @doshomik/api demo:generate" first.`);
  }
  // Generated videos live in demo/media; library paths are already relative to demo/.
  entries = entries.map((entry) => ({ ...entry, video: `media/${entry.video}`, poster: `media/${entry.poster}` }));
  const library = await readLibrary();
  return library ? entries.concat(library.lessons) : entries;
}

/** One reel in demo/library/manifest.json (published from videoes-archive). */
interface LibraryReel {
  slug: string;
  set: 'lectures' | 'styled';
  number: number;
  title: string;
  topic: string;
  caption: string;
  video: string;
  cover: string;
  width: number;
  height: number;
  duration_ms: number;
  size_bytes: number;
}

/** The video library (demo/library), or null when it hasn't been published. */
async function readLibrary(): Promise<{ lessons: ManifestEntry[]; reels: LibraryReel[]; retired?: { reels: string[]; lessons: string[] } } | null> {
  try {
    return JSON.parse(await readFile(path.join(DEMO_DIR, 'library', 'manifest.json'), 'utf8'));
  } catch {
    return null;
  }
}

/** Adds the demo topics (demo-data.ts) that the database doesn't have yet. Returns how many. */
async function addDemoTopics(trx: Db): Promise<number> {
  const fieldRows = await trx.selectFrom('fields').select(['id', 'name']).execute();
  const existing = new Set((await trx.selectFrom('topics').select('name').execute()).map((row) => row.name));
  let added = 0;
  for (const topic of demoTopics) {
    if (existing.has(topic.name)) continue;
    const field = fieldRows.find((row) => row.name === topic.field);
    if (!field) throw new Error(`Demo topic "${topic.name}" needs the area "${topic.field}". Run "pnpm db:seed" first.`);
    const { id } = await trx
      .insertInto('topics')
      .values({ name: topic.name, slug: slugify(topic.name), summary: topic.summary, field_id: field.id })
      .returning('id')
      .executeTakeFirstOrThrow();
    await emitSearchSync(trx, 'topic', id);
    added++;
  }
  return added;
}

/** Adds or refreshes the demo text lessons (matched by title). Returns how many changed. */
async function upsertDemoNotes(trx: Db, topicId: (name: string) => number, adminId: number): Promise<number> {
  let changed = 0;
  for (const note of demoNotes) {
    const existing = await trx.selectFrom('learn_items').select(['id', 'body', 'topic_id']).where('title', '=', note.title).where('kind', '=', 'text').orderBy('id').executeTakeFirst();
    if (existing && existing.body === note.body && existing.topic_id === topicId(note.topic)) continue;
    let id: number;
    if (existing) {
      await trx.updateTable('learn_items').set({ body: note.body, topic_id: topicId(note.topic), updated_by: adminId, updated_at: new Date() }).where('id', '=', existing.id).execute();
      id = existing.id;
    } else {
      id = (
        await trx
          .insertInto('learn_items')
          .values({ title: note.title, kind: 'text', body: note.body, topic_id: topicId(note.topic), status: 'published', published_at: new Date(), created_by: adminId, updated_by: adminId })
          .returning('id')
          .executeTakeFirstOrThrow()
      ).id;
    }
    await emitSearchSync(trx, 'learn_item', id);
    changed++;
  }
  return changed;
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

/** The account that posts the library reels; the dev users follow it, so they show in Home too. */
const CHANNEL = {
  username: 'doshomikbytes',
  email: 'reels@doshomik.invalid',
  display_name: 'Doshomik Bytes',
  bio: 'One-minute lessons on ML and AI, in a new style every time.',
};
const CHANNEL_FOLLOWERS = ['admin', 'learner1', 'learner2'];

/** The channel account (no password: nobody signs in as it). Created when missing. */
async function channelId(trx: Db): Promise<number> {
  const existing = await trx.selectFrom('users').select('id').where('username', '=', CHANNEL.username).executeTakeFirst();
  if (existing) return existing.id;
  return (
    await trx
      .insertInto('users')
      .values({ username: CHANNEL.username, email: CHANNEL.email, display_name: CHANNEL.display_name, bio: CHANNEL.bio, password_hash: null, email_verified_at: new Date() })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
}

/**
 * Posts every library reel from the channel as a ready reel, tagged with its topic, newest first
 * alternating the styled and lecture sets. Matched on re-runs by `media_assets.provider_asset_id`
 * ("demo-reel:<slug>"), so a changed video is refreshed and nothing is posted twice.
 */
async function seedDemoReels(trx: Db, topicId: (name: string) => number): Promise<number> {
  const library = await readLibrary();
  if (!library) return 0;
  const channel = await channelId(trx);

  const followers = await trx.selectFrom('users').select('id').where('username', 'in', CHANNEL_FOLLOWERS).execute();
  for (const f of followers) {
    await trx.insertInto('follows').values({ follower_id: f.id, following_id: channel, status: 'accepted' }).onConflict((oc) => oc.doNothing()).execute();
  }
  await sql`UPDATE users u SET
      follower_count  = (SELECT count(*) FROM follows f WHERE f.following_id = u.id AND f.status = 'accepted'),
      following_count = (SELECT count(*) FROM follows f WHERE f.follower_id  = u.id AND f.status = 'accepted')
    WHERE u.id = ${channel} OR u.username IN (${sql.join(CHANNEL_FOLLOWERS)})`.execute(trx);

  const styled = library.reels.filter((r) => r.set === 'styled').sort((a, b) => a.number - b.number);
  const lectures = library.reels.filter((r) => r.set === 'lectures').sort((a, b) => a.number - b.number);
  const ordered: LibraryReel[] = [];
  for (let i = 0; i < Math.max(styled.length, lectures.length); i++) {
    if (styled[i]) ordered.push(styled[i]!);
    if (lectures[i]) ordered.push(lectures[i]!);
  }

  let changed = 0;

  // Reels no longer in the library (retired lectures) are deleted with their files.
  const keep = new Set(library.reels.map((r) => `demo-reel:${r.slug}`));
  const stale = await trx
    .selectFrom('media_assets')
    .select(['id', 'public_id', 'provider_asset_id'])
    .where('provider_asset_id', 'like', 'demo-reel:%')
    .execute();
  for (const m of stale.filter((row) => !keep.has(row.provider_asset_id!))) {
    await trx.deleteFrom('posts').where('media_id', '=', m.id).execute();
    await trx.deleteFrom('media_assets').where('id', '=', m.id).execute();
    await storage.deleteProcessed(processedPrefix('post', m.public_id));
    changed++;
  }

  const now = Date.now();
  for (const [index, reel] of ordered.entries()) {
    const marker = `demo-reel:${reel.slug}`;
    const existing = await trx.selectFrom('media_assets').select(['id', 'public_id', 'size_bytes']).where('provider_asset_id', '=', marker).executeTakeFirst();
    const post = existing ? await trx.selectFrom('posts').select('id').where('media_id', '=', existing.id).executeTakeFirst() : undefined;
    if (existing && post && existing.size_bytes === reel.size_bytes) continue;

    const publicId = existing?.public_id ?? randomUUID();
    const prefix = processedPrefix('post', publicId);
    await placeVideoFiles({ video: reel.video, poster: reel.cover }, prefix);
    const media = {
      kind: 'video',
      purpose: 'post',
      status: 'ready',
      provider: 'self',
      provider_asset_id: marker,
      mime_type: 'video/mp4',
      playback_key: `${prefix}video.mp4`,
      thumbnail_key: `${prefix}poster.jpg`,
      width: reel.width,
      height: reel.height,
      duration_ms: reel.duration_ms,
      size_bytes: reel.size_bytes,
      owner_id: channel,
    };
    let mediaId: number;
    if (existing) {
      await trx.updateTable('media_assets').set({ ...media, updated_at: new Date() }).where('id', '=', existing.id).execute();
      mediaId = existing.id;
    } else {
      mediaId = (await trx.insertInto('media_assets').values({ ...media, public_id: publicId }).returning('id').executeTakeFirstOrThrow()).id;
    }

    let topic: number | null = null;
    try {
      topic = topicId(reel.topic);
    } catch {
      topic = null;
    }
    const caption = `${reel.title}\n\n${reel.caption}`;
    let postId: number;
    if (post) {
      await trx.updateTable('posts').set({ caption, topic_id: topic, status: 'published', updated_at: new Date() }).where('id', '=', post.id).execute();
      postId = post.id;
    } else {
      // Spread over the last few days, newest first, so Home and Reels read like a real channel.
      const createdAt = new Date(now - (index + 1) * 95 * 60 * 1000);
      postId = (
        await trx
          .insertInto('posts')
          .values({ user_id: channel, type: 'reel', caption, media_id: mediaId, topic_id: topic, status: 'published', created_at: createdAt, updated_at: createdAt })
          .returning('id')
          .executeTakeFirstOrThrow()
      ).id;
    }
    await emitSearchSync(trx, 'post', postId);
    changed++;
  }
  return changed;
}

/** Copies a video and its poster into storage under `prefix`, replacing what was there. */
async function placeVideoFiles(entry: { video: string; poster: string }, prefix: string): Promise<void> {
  // A scratch folder beside processed storage, so putProcessed can move it rather than copy.
  const scratch = path.resolve(env.MEDIA_DIR, 'work', `demo-${randomUUID()}`);
  await mkdir(scratch, { recursive: true });
  try {
    await copyFile(path.join(DEMO_DIR, entry.video), path.join(scratch, 'video.mp4'));
    await copyFile(path.join(DEMO_DIR, entry.poster), path.join(scratch, 'poster.jpg'));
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
  const result: DemoResult = { videos: 0, lessons: 0, courses: 0, reels: 0 };
  result.lessons += await addDemoTopics(trx);
  const topicId = await idsByName(trx, 'topics');
  result.lessons += await upsertDemoNotes(trx, topicId, adminId);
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

  // Lessons of retired lectures are archived (hidden), not deleted, so learners' history stays intact.
  const library = await readLibrary();
  if (library?.retired?.lessons.length) {
    const archived = await trx
      .updateTable('learn_items')
      .set({ status: 'archived', updated_by: adminId, updated_at: new Date() })
      .where('kind', '=', 'video')
      .where('title', 'in', library.retired.lessons)
      .where('status', '!=', 'archived')
      .executeTakeFirst();
    result.lessons += Number(archived.numUpdatedRows);
  }

  for (const course of demoCourses) {
    // A video step whose video isn't published (a retired lecture) is left out of the course.
    const missing = course.steps.filter((step) => step.startsWith('video:') && !stepIds.has(step));
    if (missing.length) console.warn(`Course "${course.title}": leaving out ${missing.join(', ')} (no published video).`);
    const items = await Promise.all(course.steps.filter((step) => !missing.includes(step)).map(stepId));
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
  result.reels = await seedDemoReels(trx, topicId);
  return result;
}
