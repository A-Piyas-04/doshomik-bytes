// The demo lesson videos, one file each, in the order they are generated and seeded. Each scene has a
// caption (shown on screen), what the narrator says (when it differs: symbols read badly), and a
// drawing for its progress p (0–1). To add a video: write <slug>.mts here and add it to the list.

import { neuron } from './what-a-neuron-computes.mts';
import { activations } from './activation-functions-compared.mts';
import { gradientDescent } from './gradient-descent-one-step-at-a-time.mts';
import { backprop } from './backpropagation-and-the-chain-rule.mts';
import { softmaxVideo } from './softmax-scores-to-probabilities.mts';
import { attention } from './attention-in-one-picture.mts';
import { convolution } from './how-a-convolution-slides.mts';
import { overfitting } from './overfitting-in-two-curves.mts';
import { residual } from './why-deep-networks-need-shortcuts.mts';
import { positional } from './positional-encoding-where-is-each-word.mts';
import { tokens } from './how-text-becomes-tokens.mts';
import { embeddings } from './words-as-points-in-space.mts';
import type { Video } from './kit.mts';

export type { Scene, Video } from './kit.mts';

export const VIDEOS: Video[] = [
  neuron,
  activations,
  gradientDescent,
  backprop,
  softmaxVideo,
  attention,
  convolution,
  overfitting,
  residual,
  positional,
  tokens,
  embeddings,
];
