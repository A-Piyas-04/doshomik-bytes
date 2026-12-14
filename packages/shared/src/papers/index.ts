import { adam } from './adam';
import { alexnet } from './alexnet';
import { attention } from './attention';
import { bahdanau } from './bahdanau';
import { batchnorm } from './batchnorm';
import { bert } from './bert';
import { dqn } from './dqn';
import { dropout } from './dropout';
import { flashattention } from './flashattention';
import { gan } from './gan';
import { gpt3 } from './gpt3';
import { instructgpt } from './instructgpt';
import { lenet } from './lenet';
import { lstm } from './lstm';
import { randomforest } from './randomforest';
import { resnet } from './resnet';
import { studentdropout } from './studentdropout';
import { t5 } from './t5';
import { vit } from './vit';
import { word2vec } from './word2vec';
import { xgboost } from './xgboost';
import type { LibraryPaper } from './types';

export * from './types';
export * from './briefs';

/**
 * Every paper the app lists, by area and then by year: four per area, and a fifth in ML
 * fundamentals (studentdropout, the second paper with a brief, 14 Dec 2026). Each has its whole card (all
 * 11 parts in English, Bangla where written) and its figures described in words. To add a paper,
 * write its file here with a new fixed id; the API's seed adds it to the database under that id.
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
