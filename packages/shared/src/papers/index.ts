import { adam } from './content/adam';
import { alexnet } from './content/alexnet';
import { attention } from './content/attention';
import { bahdanau } from './content/bahdanau';
import { batchnorm } from './content/batchnorm';
import { bert } from './content/bert';
import { dqn } from './content/dqn';
import { dropout } from './content/dropout';
import { flashattention } from './content/flashattention';
import { gan } from './content/gan';
import { gpt3 } from './content/gpt3';
import { instructgpt } from './content/instructgpt';
import { lenet } from './content/lenet';
import { lstm } from './content/lstm';
import { randomforest } from './content/randomforest';
import { resnet } from './content/resnet';
import { studentdropout } from './content/studentdropout';
import { t5 } from './content/t5';
import { vit } from './content/vit';
import { word2vec } from './content/word2vec';
import { xgboost } from './content/xgboost';
import type { PaperBrief } from './brief-types';
import type { LibraryPaper } from './types';

export * from './types';
export * from './brief-types';

/**
 * Every paper the app lists, by area and then by year: four per area, and a fifth in ML
 * fundamentals (studentdropout, the second paper with a brief, 14 Dec 2026). Each has its whole card (all
 * 11 parts in English, Bangla where written) and its figures described in words.
 *
 * - To change one paper: edit content/<key>.ts (and content/<key>.brief.ts if it has a brief).
 * - To change what every paper has: edit types.ts or brief-types.ts; the type check lists each paper
 *   to update. How papers look is the app's (features/research).
 * - To add a paper: write content/<key>.ts with a new fixed id and add it to the list below; the
 *   API's seed adds it to the database under that id. Its videos go in apps/api/demo/explainers.
 */
export const PAPER_LIBRARY: readonly LibraryPaper[] = [
  randomforest,
  adam,
  xgboost,
  dqn,
  studentdropout,
  lstm,
  dropout,
  batchnorm,
  gan,
  lenet,
  alexnet,
  resnet,
  vit,
  bahdanau,
  attention,
  t5,
  flashattention,
  word2vec,
  bert,
  gpt3,
  instructgpt,
];

const BY_ID = new Map(PAPER_LIBRARY.map((paper) => [paper.id, paper]));
const BY_KEY = new Map(PAPER_LIBRARY.map((paper) => [paper.key, paper]));

/** A library paper by its public id, or null when the library doesn't have it. */
export const libraryPaper = (id: string): LibraryPaper | null => BY_ID.get(id) ?? null;

/** A library paper by its short key ("resnet"). */
export const libraryPaperByKey = (key: string): LibraryPaper | null => BY_KEY.get(key) ?? null;

/** A paper's brief by the paper's id, or null when it has none (the 11-part page). */
export const paperBrief = (paperId: string): PaperBrief | null => libraryPaper(paperId)?.brief ?? null;
