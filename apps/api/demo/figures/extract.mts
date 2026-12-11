// Cuts the demo figures out of the real papers the seed data names (demo/figures/figures.json).
//
//   pnpm demo:figures                       renders every figure in the manifest to demo/figures/<paper>/<file>.png
//   pnpm demo:figures --pages <paper> 3,5   renders whole pages to demo/.work/figure-pages/, to pick clips by eye
//
// PDFs are downloaded once, at a pinned version, into demo/.work/pdf/ (gitignored). Each figure is a
// clip of one page, given as fractions of the page [left, top, right, bottom], rendered at about
// 220 dpi and trimmed of white margin. The PNGs are committed; `pnpm db:seed-demo` loads them as
// 'demo_only' figures, which the API never serves in production.
//
// Development tooling only: pdfjs-dist (Apache-2.0) and @napi-rs/canvas (MIT) are devDependencies.

import { createCanvas } from '@napi-rs/canvas';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORK = path.resolve(HERE, '../.work');
const PDF_CACHE = path.join(WORK, 'pdf');
const PAGE_DIR = path.join(WORK, 'figure-pages');
const SCALE = 220 / 72; // PDF points to ~220 dpi
const PDFJS_DIR = path.dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));

export interface FigureText {
  caption: string;
  explanation?: string;
}

export interface ManifestFigure {
  file: string;
  page: number;
  /** Fractions of the page: [left, top, right, bottom]. */
  clip: [number, number, number, number];
  label: string;
  sections: string[];
  caption: { en: string; bn?: string };
  explanation: { en: string; bn?: string };
}

export interface ManifestPaper {
  key: string;
  /** The paper's exact title in seed-data.ts. */
  title: string;
  /** A pinned version, so the clips keep matching the pages. */
  pdf: string;
  figures: ManifestFigure[];
}

export async function readFigureManifest(): Promise<ManifestPaper[]> {
  return JSON.parse(await readFile(path.join(HERE, 'figures.json'), 'utf8')) as ManifestPaper[];
}

async function pdfOf(paper: ManifestPaper): Promise<Uint8Array> {
  const file = path.join(PDF_CACHE, `${paper.key}.pdf`);
  if (!existsSync(file)) {
    console.log(`Downloading ${paper.pdf}`);
    const response = await fetch(paper.pdf, { headers: { 'user-agent': 'doshomik-demo-figures/1.0' } });
    if (!response.ok) throw new Error(`${paper.pdf}: HTTP ${response.status}`);
    await mkdir(PDF_CACHE, { recursive: true });
    await writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  return new Uint8Array(await readFile(file));
}

async function openPdf(paper: ManifestPaper) {
  return getDocument({
    data: await pdfOf(paper),
    standardFontDataUrl: pathToFileURL(path.join(PDFJS_DIR, 'standard_fonts') + path.sep).href,
    cMapUrl: pathToFileURL(path.join(PDFJS_DIR, 'cmaps') + path.sep).href,
    cMapPacked: true,
    verbosity: 0,
  }).promise;
}

type Pdf = Awaited<ReturnType<typeof openPdf>>;

/** One page as a PNG on white. */
async function renderPage(pdf: Pdf, pageNumber: number, scale = SCALE): Promise<Buffer> {
  const page = await pdf.getPage(pageNumber);
  const viewport = page.getViewport({ scale });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  const context = canvas.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  // @napi-rs/canvas implements the 2D context pdf.js draws with.
  await page.render({ canvas: canvas as never, canvasContext: context as never, viewport }).promise;
  page.cleanup();
  return canvas.toBuffer('image/png');
}

async function renderFigure(pdf: Pdf, figure: ManifestFigure): Promise<Buffer> {
  const pagePng = await renderPage(pdf, figure.page);
  const { width = 0, height = 0 } = await sharp(pagePng).metadata();
  const [l, t, r, b] = figure.clip;
  const left = Math.round(l * width);
  const top = Math.round(t * height);
  const clipped = await sharp(pagePng)
    .extract({ left, top, width: Math.round(r * width) - left, height: Math.round(b * height) - top })
    .png()
    .toBuffer();
  // Trim the white margin, then give back an even 24 px of it.
  return sharp(clipped)
    .trim({ background: '#ffffff', threshold: 12 })
    .extend({ top: 24, bottom: 24, left: 24, right: 24, background: '#ffffff' })
    .flatten({ background: '#ffffff' })
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toBuffer();
}

async function renderPages(key: string, pages: number[]) {
  const paper = (await readFigureManifest()).find((p) => p.key === key);
  if (!paper) throw new Error(`No paper "${key}" in figures.json`);
  const pdf = await openPdf(paper);
  await mkdir(PAGE_DIR, { recursive: true });
  const wanted = pages.length ? pages : Array.from({ length: pdf.numPages }, (_, i) => i + 1);
  for (const page of wanted) {
    const file = path.join(PAGE_DIR, `${key}-p${String(page).padStart(2, '0')}.png`);
    await writeFile(file, await sharp(await renderPage(pdf, page, 1.2)).png().toBuffer());
    console.log(file);
  }
  await pdf.loadingTask.destroy();
}

async function renderAll() {
  let count = 0;
  for (const paper of await readFigureManifest()) {
    const pdf = await openPdf(paper);
    await mkdir(path.join(HERE, paper.key), { recursive: true });
    for (const figure of paper.figures) {
      await writeFile(path.join(HERE, paper.key, figure.file), await renderFigure(pdf, figure));
      count++;
    }
    await pdf.loadingTask.destroy();
  }
  console.log(`${count} figures written under ${HERE}`);
}

const [flag, key, pages] = process.argv.slice(2);
if (flag === '--pages') {
  await renderPages(key!, (pages ?? '').split(',').filter(Boolean).map(Number));
} else {
  await renderAll();
}
