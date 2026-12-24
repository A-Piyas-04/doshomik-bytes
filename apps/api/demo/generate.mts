// Renders the demo lesson videos: narrated, captioned, portrait 4:5 MP4s in the app's palette.
//
//   pnpm --filter @doshomik/api demo:generate            all videos
//   pnpm --filter @doshomik/api demo:generate gradient   only slugs containing "gradient"
//   pnpm --filter @doshomik/api demo:generate --preview  a few still frames per video, no encoding
//
// Narration uses Windows text-to-speech (System.Speech, the "Microsoft David Desktop" voice). On a
// machine without it, the videos are silent and keep their captions. Frames are SVG rendered by
// sharp, piped to ffmpeg (FFMPEG_PATH / FFPROBE_PATH, default on PATH). Output: demo/media/
// <slug>.mp4, <slug>.jpg (poster) and manifest.json, read by `db:seed-demo`.

import { execFile, spawn } from 'node:child_process';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import sharp from 'sharp';
import { FPS, frame, H, W } from './draw.mts';
import { VIDEOS, type Video } from './videos/index.mts';

const run = promisify(execFile);
const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(here, 'media');
const WORK = path.join(here, '.work');
const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH ?? 'ffprobe';
/** Silence before each scene's narration, and after it. */
const LEAD = 0.35;
const TAIL = 0.75;

const args = process.argv.slice(2);
const preview = args.includes('--preview');
const filters = args.filter((a) => !a.startsWith('--'));
const chosen = VIDEOS.filter((v) => filters.length === 0 || filters.some((f) => v.slug.includes(f)));

interface Timed {
  video: Video;
  durations: number[];
  audio: string | null;
}

async function seconds(file: string): Promise<number> {
  const { stdout } = await run(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return Number(stdout.trim());
}

/** One PowerShell call writes a WAV per scene. Returns false when speech isn't available. */
async function narrate(items: { file: string; text: string }[]): Promise<boolean> {
  if (process.platform !== 'win32') return false;
  const json = path.join(WORK, 'speech.json');
  const script = path.join(WORK, 'speech.ps1');
  await writeFile(json, JSON.stringify(items), 'utf8');
  await writeFile(
    script,
    [
      'param([string]$Json)',
      'Add-Type -AssemblyName System.Speech',
      '$items = Get-Content -Raw -Encoding UTF8 -Path $Json | ConvertFrom-Json',
      '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
      "try { $s.SelectVoice('Microsoft David Desktop') } catch { }",
      '$s.Rate = 0',
      'foreach ($i in $items) { $s.SetOutputToWaveFile($i.file); $s.Speak($i.text) }',
      '$s.SetOutputToNull()',
      '$s.Dispose()',
    ].join('\r\n'),
    'utf8',
  );
  try {
    await run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Json', json], { timeout: 300_000 });
    return true;
  } catch (error) {
    console.warn('Text-to-speech unavailable; the videos will be silent.', (error as Error).message);
    return false;
  }
}

/** Scene lengths from the narration, and the narration as one track with pauses between scenes. */
async function time(video: Video): Promise<Timed> {
  const dir = path.join(WORK, video.slug);
  await mkdir(dir, { recursive: true });
  const items = video.scenes.map((s, i) => ({ file: path.join(dir, `scene-${i}.wav`), text: s.say ?? s.caption }));
  const spoken = await narrate(items);
  if (!spoken) {
    const durations = video.scenes.map((s) => Math.max(4, s.caption.split(/\s+/).length / 2.6 + 1));
    return { video, durations, audio: null };
  }
  const durations: number[] = [];
  for (const item of items) durations.push(LEAD + (await seconds(item.file)) + TAIL);

  const audio = path.join(dir, 'narration.wav');
  const inputs = items.flatMap((item) => ['-i', item.file]);
  const chains = items.map((_, i) => `[${i}:a]aresample=44100,adelay=${Math.round(LEAD * 1000)}:all=1,apad=whole_dur=${durations[i]!.toFixed(3)}[a${i}]`);
  const filter = `${chains.join(';')};${items.map((_, i) => `[a${i}]`).join('')}concat=n=${items.length}:v=0:a=1[out]`;
  await run(FFMPEG, ['-y', '-v', 'error', ...inputs, '-filter_complex', filter, '-map', '[out]', '-ac', '1', audio], { timeout: 120_000 });
  return { video, durations, audio };
}

function svgAt(video: Video, durations: number[], sceneIndex: number, local: number): string {
  const total = durations.reduce((a, b) => a + b, 0);
  const before = durations.slice(0, sceneIndex).reduce((a, b) => a + b, 0);
  const scene = video.scenes[sceneIndex]!;
  return frame({
    area: video.area,
    title: video.title,
    caption: scene.caption,
    progress: (before + local) / total,
    body: scene.draw(Math.min(1, local / durations[sceneIndex]!)),
  });
}

async function encode(t: Timed): Promise<{ file: string; durationMs: number }> {
  const file = path.join(OUT, `${t.video.slug}.mp4`);
  const audioArgs = t.audio ? ['-i', t.audio] : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=mono:sample_rate=44100'];
  const ff = spawn(
    FFMPEG,
    [
      '-y', '-v', 'error',
      '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
      ...audioArgs,
      '-map', '0:v', '-map', '1:a',
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', '-profile:v', 'main',
      '-c:a', 'aac', '-b:a', '96k',
      '-shortest', '-movflags', '+faststart',
      file,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );
  const done = new Promise<void>((resolve, reject) => {
    ff.on('error', reject);
    ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}`))));
  });

  // Frames are rendered a batch at a time (sharp is threaded) and written in order.
  const frames: { scene: number; local: number }[] = [];
  t.durations.forEach((d, scene) => {
    const n = Math.round(d * FPS);
    for (let i = 0; i < n; i++) frames.push({ scene, local: i / FPS });
  });
  const BATCH = 12;
  for (let i = 0; i < frames.length; i += BATCH) {
    const batch = await Promise.all(
      frames.slice(i, i + BATCH).map((f) => sharp(Buffer.from(svgAt(t.video, t.durations, f.scene, f.local))).ensureAlpha().raw().toBuffer()),
    );
    for (const buf of batch) {
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
  }
  ff.stdin.end();
  await done;
  return { file, durationMs: Math.round((frames.length / FPS) * 1000) };
}

async function poster(t: Timed): Promise<string> {
  const [scene, p] = t.video.poster;
  const file = path.join(OUT, `${t.video.slug}.jpg`);
  await sharp(Buffer.from(svgAt(t.video, t.durations, scene, p * t.durations[scene]!))).jpeg({ quality: 84 }).toFile(file);
  return file;
}

async function main() {
  await mkdir(OUT, { recursive: true });
  await mkdir(WORK, { recursive: true });

  if (preview) {
    const dir = path.join(WORK, 'preview');
    await mkdir(dir, { recursive: true });
    for (const video of chosen) {
      const durations = video.scenes.map(() => 6);
      for (let s = 0; s < video.scenes.length; s++) {
        for (const p of [0.5, 1]) {
          await sharp(Buffer.from(svgAt(video, durations, s, p * 6))).png().toFile(path.join(dir, `${video.slug}-${s}-${p * 100}.png`));
        }
      }
      console.log(`preview ${video.slug}`);
    }
    console.log(`Stills in ${dir}`);
    return;
  }

  const manifestFile = path.join(OUT, 'manifest.json');
  let manifest: Record<string, unknown>[] = [];
  try {
    manifest = JSON.parse(await import('node:fs/promises').then((fs) => fs.readFile(manifestFile, 'utf8')));
  } catch {
    manifest = [];
  }

  for (const video of chosen) {
    const started = Date.now();
    const timed = await time(video);
    const { file, durationMs } = await encode(timed);
    await poster(timed);
    const entry = {
      slug: video.slug,
      title: video.title,
      topic: video.topic,
      body: video.body,
      video: path.basename(file),
      poster: `${video.slug}.jpg`,
      width: W,
      height: H,
      duration_ms: durationMs,
      size_bytes: (await stat(file)).size,
      narrated: timed.audio !== null,
    };
    manifest = [...manifest.filter((m) => m.slug !== video.slug), entry];
    console.log(`${video.slug}: ${(durationMs / 1000).toFixed(1)} s, ${(entry.size_bytes / 1024).toFixed(0)} KB, ${((Date.now() - started) / 1000).toFixed(0)} s to make`);
  }
  // Keep the manifest in the order of VIDEOS, so seeding is stable.
  manifest.sort((a, b) => VIDEOS.findIndex((v) => v.slug === a.slug) - VIDEOS.findIndex((v) => v.slug === b.slug));
  await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`);
  await rm(WORK, { recursive: true, force: true });
}

await main();
