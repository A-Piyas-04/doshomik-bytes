// Demo Learn content (docs/prototype-2-implementation-notes.md §2.13): the HTML lessons in
// apps/api/demo/artifacts and the courses that weave them together with the generated lesson
// videos (apps/api/demo/media, made by `pnpm demo:generate`) and the starter notes in seed-data.ts.
// `seedDemoContent` puts it into a database. Never seeded in production.

/** An interactive or diagram lesson: its page is `demo/artifacts/<file>.html`. */
export interface DemoHtmlLesson {
  file: string;
  kind: 'interactive' | 'diagram';
  topic: string;
  title: string;
  /** Shown above the page: what to try, or what the figure explains. */
  body: string;
}

export const demoHtmlLessons: DemoHtmlLesson[] = [
  {
    file: 'interactive-build-a-neuron',
    kind: 'interactive',
    topic: 'Neural networks',
    title: 'Build a neuron',
    body: 'Move the weights and the bias, and switch the activation. Watch z and the output change, then find a setting where ReLU gives exactly zero.',
  },
  {
    file: 'interactive-gradient-descent',
    kind: 'interactive',
    topic: 'Gradient descent',
    title: 'Gradient descent playground',
    body: 'Pick a learning rate and press Step or Run. Find one that settles quickly, then push it past 1 and watch it overshoot. Tap the curve to start somewhere else.',
  },
  {
    file: 'interactive-softmax-temperature',
    kind: 'interactive',
    topic: 'Softmax',
    title: 'Softmax and temperature',
    body: 'Change the scores, then slide the temperature. A low T hands almost everything to the top answer; a high T spreads it out.',
  },
  {
    file: 'interactive-who-attends-to-whom',
    kind: 'interactive',
    topic: 'Attention mechanism',
    title: 'Who attends to whom',
    body: 'Tap a word to see where its attention goes. Start with “it”: which word does it look at? Then switch off the √d scaling.',
  },
  {
    file: 'interactive-convolution-explorer',
    kind: 'interactive',
    topic: 'Convolutional neural networks',
    title: 'Filters on a pixel image',
    body: 'Pick a filter and tap an output cell to see its sum worked out. Tap input pixels to draw your own shape.',
  },
  {
    file: 'diagram-training-loop',
    kind: 'diagram',
    topic: 'Gradient descent',
    title: 'The training loop',
    body: 'Every model trains with the same five steps, repeated until the loss stops falling.',
  },
  {
    file: 'diagram-overfitting-field-guide',
    kind: 'diagram',
    topic: 'Overfitting and regularisation',
    title: 'Spotting overfitting',
    body: 'How to read the two loss curves, the three kinds of fit, and what to try when the curves split.',
  },
  {
    file: 'diagram-attention-head',
    kind: 'diagram',
    topic: 'Attention mechanism',
    title: 'Inside one attention head',
    body: 'Four tokens through one attention head, with the shape of every matrix along the way.',
  },
  {
    file: 'diagram-transformer-block',
    kind: 'diagram',
    topic: 'Transformers',
    title: 'A Transformer block, part by part',
    body: 'The parts of a Transformer in the order a token passes through them, and what each one does.',
  },
  {
    file: 'diagram-cnn-pipeline',
    kind: 'diagram',
    topic: 'Convolutional neural networks',
    title: 'A CNN, from pixels to label',
    body: 'How a small image shrinks into a label, layer by layer, with the size at every step.',
  },
  {
    file: 'diagram-text-to-vectors',
    kind: 'diagram',
    topic: 'Tokenisation',
    title: 'From text to vectors',
    body: 'What happens to a sentence before the model sees it: tokens, IDs, then one vector per token.',
  },
  {
    file: 'diagram-pretrain-finetune',
    kind: 'diagram',
    topic: 'Pre-training and fine-tuning',
    title: 'Pre-training and fine-tuning, side by side',
    body: 'Two stages: a huge, costly one that learns language, and a small, cheap one that learns your task.',
  },
];

/**
 * A course step: `video:<slug>` (a generated video, see demo/videos.mts), `html:<file>` (a lesson
 * above) or `note:<title>` (a starter text lesson from seed-data.ts).
 */
export type DemoStep = `video:${string}` | `html:${string}` | `note:${string}`;

export interface DemoCourse {
  title: string;
  /** The starter course (seed-data.ts) this one upgrades, when its title changed. */
  replaces?: string;
  field: string;
  description: string;
  steps: DemoStep[];
}

/**
 * Every learn area gets a course, and every course mixes videos, something to try or study, and
 * the short notes. Three upgrade the starter courses; two are new.
 */
export const demoCourses: DemoCourse[] = [
  {
    title: 'ML fundamentals: how models learn',
    replaces: 'ML fundamentals in four lessons',
    field: 'ML fundamentals',
    description: 'The training loop, gradient descent, softmax and overfitting. Each idea gets a short video and something to try or study.',
    steps: [
      'html:diagram-training-loop',
      'video:gradient-descent-one-step-at-a-time',
      'html:interactive-gradient-descent',
      'note:Gradient descent in one minute',
      'video:softmax-scores-to-probabilities',
      'html:interactive-softmax-temperature',
      'note:Softmax, step by step',
      'video:overfitting-in-two-curves',
      'html:diagram-overfitting-field-guide',
      'note:Overfitting, and how to spot it',
    ],
  },
  {
    title: 'Neural networks, visually',
    field: 'Deep learning',
    description: 'What one neuron computes, why activations matter, how backpropagation trains the whole network, and the shortcuts that keep deep ones trainable.',
    steps: [
      'video:what-a-neuron-computes',
      'html:interactive-build-a-neuron',
      'video:activation-functions-compared',
      'note:Neural networks as stacked functions',
      'video:backpropagation-and-the-chain-rule',
      'note:How backpropagation works',
      'html:diagram-training-loop',
      'video:why-deep-networks-need-shortcuts',
      'note:Why residual connections help',
    ],
  },
  {
    title: 'How vision models see',
    field: 'Computer vision',
    description: 'From a single convolution to a full network, and the residual connections behind most vision models.',
    steps: [
      'video:how-a-convolution-slides',
      'html:interactive-convolution-explorer',
      'note:Convolutions by hand',
      'html:diagram-cnn-pipeline',
      'video:why-deep-networks-need-shortcuts',
      'note:Why residual connections help',
      'html:diagram-overfitting-field-guide',
    ],
  },
  {
    title: 'Foundations for reading Transformer papers',
    field: 'Transformers',
    description: 'Softmax, attention and positional encoding: what the Transformer paper assumes you know, with a working attention head and the whole block drawn out.',
    steps: [
      'video:softmax-scores-to-probabilities',
      'note:Softmax, step by step',
      'video:attention-in-one-picture',
      'html:diagram-attention-head',
      'html:interactive-who-attends-to-whom',
      'note:What attention does',
      'video:positional-encoding-where-is-each-word',
      'note:Positional encoding in plain words',
      'html:diagram-transformer-block',
    ],
  },
  {
    title: 'How language models read text',
    field: 'LLMs',
    description: 'From a sentence to tokens to vectors, and the two training stages behind every large language model.',
    steps: [
      'video:how-text-becomes-tokens',
      'note:What a token is',
      'html:diagram-text-to-vectors',
      'video:words-as-points-in-space',
      'note:Word vectors and analogies',
      'html:diagram-pretrain-finetune',
      'note:Pre-training, then fine-tuning',
    ],
  },
];
