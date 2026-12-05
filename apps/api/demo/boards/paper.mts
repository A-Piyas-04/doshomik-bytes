// Gives the hand-written interactive and diagram pages the boards' paper: their white blocks get the
// grain and a solid ink edge (cream in the dark theme), so a white block never blends into the cream
// page (owner, 5 Dec 2026). Writes a marked block at the end of each page's <style>; running it
// again replaces the block, so a change to the grain in build.mts reaches every page.
//
//   pnpm --filter @doshomik/api demo:paper

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grain } from './build.mts';

const here = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACTS = path.resolve(here, '../artifacts');

/**
 * Per page: `sheets` are the white blocks that become paper (2 px edge, 6 px radius); `edges` are
 * controls on them (segmented switches, buttons, chips) whose faint border becomes the edge colour.
 */
const PAGES: Record<string, { sheets: string[]; edges?: string[]; extra?: string }> = {
  'diagram-attention-head': { sheets: ['.end'] },
  'diagram-cnn-pipeline': { sheets: [], extra: '.obox{stroke:var(--edge)}' },
  'diagram-overfitting-field-guide': { sheets: ['.panel'] },
  'diagram-pretrain-finetune': { sheets: [], extra: '.prompt{background-color:var(--surface);background-image:var(--grain);background-size:240px 240px;border:2px dashed var(--edge);border-radius:6px}.raw{border-color:var(--edge)}' },
  'diagram-random-forest-vote': { sheets: ['.rows', '.tally>div'] },
  'diagram-text-to-vectors': { sheets: [] },
  'diagram-training-loop': { sheets: ['.step', '.chart'] },
  'diagram-transformer-block': { sheets: [], edges: ['.plain'] },
  'interactive-build-a-neuron': { sheets: ['.blk'], edges: ['.seg'] },
  'interactive-convolution-explorer': { sheets: [], edges: ['.seg'] },
  'interactive-gradient-descent': { sheets: ['.blk'], edges: ['.btns button'] },
  'interactive-logistic-regression': { sheets: ['.fig', '.out'] },
  'interactive-softmax-temperature': { sheets: ['.blk'] },
  'interactive-who-attends-to-whom': { sheets: ['.blk'], edges: ['.chip', '.sw'] },
};

const START = '/* paper: written by demo/boards/paper.mts */';
const END = '/* /paper */';

function block(page: (typeof PAGES)[string]): string {
  const rules = [
    `:root,[data-theme="light"]{--edge:#151820;--grain:url("data:image/svg+xml,${grain('light')}")}`,
    `[data-theme="dark"]{--edge:#D9C7A8;--grain:url("data:image/svg+xml,${grain('dark')}")}`,
  ];
  if (page.sheets.length) {
    rules.push(`${page.sheets.join(',')}{background-color:var(--surface);background-image:var(--grain);background-size:240px 240px;border:2px solid var(--edge);border-radius:6px}`);
  }
  if (page.edges?.length) rules.push(`${page.edges.join(',')}{border-color:var(--edge)}`);
  if (page.extra) rules.push(page.extra);
  return `${START}\n${rules.join('\n')}\n${END}\n`;
}

for (const [name, page] of Object.entries(PAGES)) {
  const file = path.join(ARTIFACTS, `${name}.html`);
  let html = await readFile(file, 'utf8');
  const start = html.indexOf(START);
  if (start >= 0) {
    const end = html.indexOf(END, start);
    html = html.slice(0, start) + html.slice(end + END.length).replace(/^\n/, '');
  }
  const close = html.indexOf('</style>');
  if (close < 0) throw new Error(`${name}: no <style> to add the paper to`);
  html = html.slice(0, close) + block(page) + html.slice(close);
  await writeFile(file, html);
  console.log(`${name}: paper on ${[...page.sheets, ...(page.edges ?? [])].join(', ') || '(extras only)'}`);
}
