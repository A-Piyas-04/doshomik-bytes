// Demo Learn content (docs/prototype-2-implementation-notes.md §2.13, §2.18): the HTML lessons in
// apps/api/demo/artifacts (interactives, diagrams and worked-example boards) and the courses that
// weave them together with the lesson videos (apps/api/demo/media and demo/library).
// `seedDemoContent` puts it into a database. Never seeded in production.

/** An HTML lesson: its page is `demo/artifacts/<file>.html`. */
export interface DemoHtmlLesson {
  file: string;
  kind: 'interactive' | 'diagram' | 'board';
  topic: string;
  title: string;
  /**
   * What the lesson is, for lists and search. Shown above an interactive or diagram page as what to
   * try or look for; a board opens with its own question, so the app doesn't repeat it there.
   */
  body: string;
  /**
   * A board that replaces a text note: the note's title. The seed turns that note into this board
   * in place (same row, so course steps, completions and "Learn first" links keep pointing at it).
   */
  replaces?: string;
}

/**
 * Concepts the demo content needs beyond the starter set (seed-data.ts). The starter seed only adds
 * topics to an empty database, so these are added here, when missing, on every run.
 */
export const demoTopics: { field: string; name: string; summary: string }[] = [
  { field: 'ML fundamentals', name: 'Logistic regression', summary: 'A weighted sum passed through the sigmoid, giving the probability that an example belongs to a class.' },
  { field: 'ML fundamentals', name: 'Support vector machines', summary: 'Classifiers that pick the boundary with the widest margin between classes; kernels let the boundary curve.' },
  { field: 'ML fundamentals', name: 'Random forests', summary: 'Many decision trees, each trained on a random sample with random features, voting together.' },
  { field: 'ML fundamentals', name: 'Naive Bayes', summary: 'A classifier that multiplies per-feature probabilities, assuming the features are independent.' },
  { field: 'ML fundamentals', name: 'Principal component analysis', summary: 'Finds the directions where data varies most, so it can be described with fewer numbers.' },
  // Topics of the archive lectures and reels (apps/api/demo/library).
  { field: 'ML fundamentals', name: 'Machine learning basics', summary: 'Learning rules from labelled examples instead of writing them by hand, judged on data the model has never seen.' },
  { field: 'ML fundamentals', name: 'Linear regression', summary: 'Fitting a straight line, y = w·x + b, by shrinking the gaps between the line and the data.' },
  { field: 'ML fundamentals', name: 'Loss functions', summary: 'One number for how wrong a model is, such as mean squared error or cross-entropy; training pushes it down.' },
  { field: 'ML fundamentals', name: 'K-nearest neighbours', summary: 'Labels a new example by a vote of the k closest known examples.' },
  { field: 'ML fundamentals', name: 'Clustering', summary: 'Finding groups in data without labels, for example with k-means.' },
  { field: 'ML fundamentals', name: 'Decision trees', summary: 'A model that answers by asking yes-or-no questions about the features, one after another.' },
  { field: 'ML fundamentals', name: 'Reinforcement learning', summary: 'An agent learns which actions pay off from rewards and penalties, without being shown answers.' },
  { field: 'ML fundamentals', name: 'Model evaluation', summary: 'Measuring how good a model is: accuracy, precision, recall and the trade-offs between them.' },
  { field: 'Deep learning', name: 'Normalisation', summary: 'Rescaling activations inside a network, as batch norm and layer norm do, to keep training stable.' },
  { field: 'Deep learning', name: 'Generative models', summary: 'Models that create new data, such as GANs and diffusion models.' },
  { field: 'Deep learning', name: 'Recurrent neural networks', summary: 'Networks that read a sequence one step at a time, carrying a hidden state forward.' },
  { field: 'Deep learning', name: 'Autoencoders', summary: 'An encoder squeezes the input into a few numbers and a decoder rebuilds it from them.' },
  { field: 'Deep learning', name: 'Model compression', summary: 'Making models smaller and faster, by quantization or by distilling a big model into a small one.' },
  { field: 'Computer vision', name: 'Object detection', summary: 'Finding every object in an image and drawing a labelled box around each one.' },
  { field: 'Computer vision', name: 'Multimodal models', summary: 'Models that connect images and text in one shared space, such as CLIP.' },
  { field: 'LLMs', name: 'Language modelling', summary: 'Predicting the next token, again and again: how a language model reads, writes and is trained.' },
  { field: 'LLMs', name: 'Retrieval-augmented generation', summary: 'Finding relevant passages and putting them in the prompt, so answers come from real sources.' },
  { field: 'LLMs', name: 'AI agents', summary: 'A language model in a loop with tools: it thinks, acts, observes the result and repeats.' },
  { field: 'LLMs', name: 'Mixture of experts', summary: 'Layers of many expert networks where a router sends each token to only a few of them.' },
];

export const demoHtmlLessons: DemoHtmlLesson[] = [
  {
    file: 'interactive-logistic-regression',
    kind: 'interactive',
    topic: 'Logistic regression',
    title: 'Logistic regression: move the boundary',
    body: 'Move the weight and the bias. Watch the sigmoid and the boundary shift, and find the setting that labels the most emails right.',
  },
  {
    file: 'diagram-random-forest-vote',
    kind: 'diagram',
    topic: 'Random forests',
    title: 'How a random forest votes',
    body: 'Random samples, random features, one tree each, then a vote: the four steps behind a random forest.',
  },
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
  // Worked-example boards (demo/boards): every former text note, plus loss functions.
  { file: 'board-softmax', kind: 'board', topic: 'Softmax', title: 'Softmax, step by step', replaces: 'Softmax, step by step', body: 'Three scores become three chances that add up to 1: raise e to each, add them up, divide.' },
  { file: 'board-gradient-descent', kind: 'board', topic: 'Gradient descent', title: 'Gradient descent, step by step', replaces: 'Gradient descent in one minute', body: 'Feel the slope, step against it, repeat: the update rule worked on a real curve, and what the learning rate does.' },
  { file: 'board-loss', kind: 'board', topic: 'Loss functions', title: 'Loss functions, worked through', body: 'Mean squared error and cross-entropy worked by hand, and why a confident wrong answer costs the most.' },
  { file: 'board-overfitting', kind: 'board', topic: 'Overfitting and regularisation', title: 'Overfitting, measured', replaces: 'Overfitting, and how to spot it', body: 'The gap between training and validation loss, the epoch to stop at, and the numbers behind weight decay and dropout.' },
  { file: 'board-forward-pass', kind: 'board', topic: 'Neural networks', title: 'A forward pass, by hand', replaces: 'Neural networks as stacked functions', body: 'A tiny network worked from input to answer: weighted sums, ReLU, and why the bends matter.' },
  { file: 'board-backpropagation', kind: 'board', topic: 'Backpropagation', title: 'Backpropagation, by hand', replaces: 'How backpropagation works', body: 'The chain rule on one neuron with real numbers: forward, backward, then one update that cuts the loss.' },
  { file: 'board-residual', kind: 'board', topic: 'Residual connections', title: 'Residual connections, in numbers', replaces: 'Why residual connections help', body: 'Why a gradient fades through a plain deep stack, and how the shortcut y = F(x) + x keeps it alive.' },
  { file: 'board-convolution', kind: 'board', topic: 'Convolutional neural networks', title: 'A convolution, by hand', replaces: 'Convolutions by hand', body: 'One 3×3 filter on a patch of pixels, multiplied and summed, and the size of the map it makes.' },
  { file: 'board-attention', kind: 'board', topic: 'Attention mechanism', title: 'Attention, worked through', replaces: 'What attention does', body: 'One word’s query against three keys: scale, softmax, then a weighted mix of the values.' },
  { file: 'board-positional-encoding', kind: 'board', topic: 'Positional encoding', title: 'Positional encoding, worked through', replaces: 'Positional encoding in plain words', body: 'The sine and cosine formula worked for the first positions, and how it makes one word look different in each place.' },
  { file: 'board-tokens', kind: 'board', topic: 'Tokenisation', title: 'Tokens, counted', replaces: 'What a token is', body: 'How text splits into tokens, the rules of thumb for counting them, and what they cost.' },
  { file: 'board-word-vectors', kind: 'board', topic: 'Word embeddings', title: 'Word vectors, worked through', replaces: 'Word vectors and analogies', body: 'Cosine similarity by hand, and king minus man plus woman landing on queen.' },
  { file: 'board-pretraining', kind: 'board', topic: 'Pre-training and fine-tuning', title: 'Pre-training and fine-tuning, in numbers', replaces: 'Pre-training, then fine-tuning', body: 'The next-token loss worked through, and the scale of the two training stages side by side.' },
  { file: 'board-logistic-regression', kind: 'board', topic: 'Logistic regression', title: 'Logistic regression, by hand', replaces: 'Logistic regression, in short', body: 'One email through a weighted sum and the sigmoid: a probability, a decision and its loss.' },
  { file: 'board-svm', kind: 'board', topic: 'Support vector machines', title: 'Support vector machines, by hand', replaces: 'Support vector machines, in short', body: 'The margin 2 / ‖w‖ worked out, which points break the rule, and how a kernel lets the boundary bend.' },
  { file: 'board-random-forest', kind: 'board', topic: 'Random forests', title: 'Random forests, in numbers', replaces: 'Random forests, in short', body: 'Why each tree sees about 63% of the rows, how many features a split gets, and how much a vote helps.' },
  { file: 'board-naive-bayes', kind: 'board', topic: 'Naive Bayes', title: 'Naive Bayes, by hand', replaces: 'Naive Bayes, in short', body: 'A message scored as spam or not: base rates times word chances, normalised, and the fix for unseen words.' },
  { file: 'board-pca', kind: 'board', topic: 'Principal component analysis', title: 'PCA, worked through', replaces: 'PCA, in short', body: 'Centre a few points, find the direction they spread along most, and keep one number instead of two.' },
];

/** A course step: `video:<slug>` (a lesson video in a manifest) or `html:<file>` (a lesson above). */
export type DemoStep = `video:${string}` | `html:${string}`;

export interface DemoCourse {
  title: string;
  /** The title this course had before, when it changed; the seed renames that course. */
  replaces?: string;
  field: string;
  description: string;
  steps: DemoStep[];
}

/**
 * The courses, rebuilt on 5 Dec 2026 (owner: no text steps; quick, visual, with a hook). A course is
 * a run of chapters, one idea each, and the app heads a chapter wherever the concept changes. A
 * chapter goes: watch (the video), work it through (the board), then try it or see it whole (the
 * interactive or diagram). No step is plain text.
 */
export const demoCourses: DemoCourse[] = [
  {
    title: 'ML fundamentals: how models learn',
    replaces: 'ML fundamentals in four lessons',
    field: 'ML fundamentals',
    description: 'Five chapters on how a model learns: from examples, by measuring its mistakes, by gradient descent, with softmax for its answers, and without overfitting. Each one: watch, work it through, try it.',
    steps: [
      'video:rules-or-examples',
      'video:loss-functions-measuring-mistakes',
      'html:board-loss',
      'video:gradient-descent-one-step-at-a-time',
      'html:board-gradient-descent',
      'html:interactive-gradient-descent',
      'html:diagram-training-loop',
      'video:softmax-scores-to-probabilities',
      'html:board-softmax',
      'html:interactive-softmax-temperature',
      'video:train-validation-test',
      'video:overfitting-in-two-curves',
      'html:board-overfitting',
      'html:diagram-overfitting-field-guide',
    ],
  },
  {
    title: 'Neural networks, visually',
    field: 'Deep learning',
    description: 'Build a neuron, run a network by hand, then see how backpropagation trains it and the shortcuts that keep deep ones learning.',
    steps: [
      'video:what-a-neuron-computes',
      'html:interactive-build-a-neuron',
      'video:layers-and-the-forward-pass',
      'html:board-forward-pass',
      'video:activation-functions-compared',
      'video:backpropagation-and-the-chain-rule',
      'html:board-backpropagation',
      'html:diagram-training-loop',
      'video:why-deep-networks-need-shortcuts',
      'html:board-residual',
      'video:dropout',
      'html:board-overfitting',
    ],
  },
  {
    title: 'How vision models see',
    field: 'Computer vision',
    description: 'Pixels as numbers, a convolution worked by hand, a full network from pixels to label, and the shortcuts behind most vision models.',
    steps: [
      'video:images-as-numbers',
      'video:how-a-convolution-slides',
      'html:board-convolution',
      'html:interactive-convolution-explorer',
      'html:diagram-cnn-pipeline',
      'video:feature-hierarchy',
      'video:why-deep-networks-need-shortcuts',
      'html:board-residual',
      'html:diagram-overfitting-field-guide',
    ],
  },
  {
    title: 'Foundations for reading Transformer papers',
    field: 'Transformers',
    description: 'Softmax, attention and positional encoding, each worked by hand, then the whole Transformer block: what the paper assumes you know.',
    steps: [
      'video:softmax-scores-to-probabilities',
      'html:board-softmax',
      'html:interactive-softmax-temperature',
      'video:attention-in-one-picture',
      'video:queries-keys-values',
      'html:board-attention',
      'html:interactive-who-attends-to-whom',
      'html:diagram-attention-head',
      'video:positional-encoding-where-is-each-word',
      'html:board-positional-encoding',
      'html:diagram-transformer-block',
    ],
  },
  {
    // The videos are lesson cuts of styled reels 11–15 (demo/library/styled/course).
    title: 'The classic ML toolbox',
    field: 'ML fundamentals',
    description: 'Five models every beginner should know, one chapter each: logistic regression, support vector machines, random forests, naive Bayes and PCA, each with a short video and a worked example.',
    steps: [
      'video:logistic-regression',
      'html:board-logistic-regression',
      'html:interactive-logistic-regression',
      'video:support-vector-machines',
      'html:board-svm',
      'video:random-forests',
      'html:board-random-forest',
      'html:diagram-random-forest-vote',
      'video:naive-bayes',
      'html:board-naive-bayes',
      'video:principal-component-analysis',
      'html:board-pca',
    ],
  },
  {
    title: 'How language models read text',
    field: 'LLMs',
    description: 'From a sentence to tokens to vectors, word meaning as geometry, and the two training stages behind every large language model.',
    steps: [
      'video:how-text-becomes-tokens',
      'html:board-tokens',
      'html:diagram-text-to-vectors',
      'video:words-as-points-in-space',
      'html:board-word-vectors',
      'html:diagram-pretrain-finetune',
      'html:board-pretraining',
    ],
  },
  {
    // Ten chapters, one idea each, mostly built on the archive lectures (demo/library/lectures).
    title: 'AI from zero: ten ideas to start with',
    field: 'ML fundamentals',
    description: 'Ten one-minute ideas, from how a machine learns at all to how a language model reads your words. Each chapter: watch, work it through, try it. Start here if you are new.',
    steps: [
      'video:rules-or-examples',
      'video:loss-functions-measuring-mistakes',
      'html:board-loss',
      'video:gradient-descent-one-step-at-a-time',
      'html:interactive-gradient-descent',
      'video:layers-and-the-forward-pass',
      'html:board-forward-pass',
      'html:interactive-build-a-neuron',
      'video:train-validation-test',
      'video:dropout',
      'html:diagram-overfitting-field-guide',
      'video:images-as-numbers',
      'video:feature-hierarchy',
      'html:diagram-cnn-pipeline',
      'video:softmax-scores-to-probabilities',
      'html:board-softmax',
      'video:queries-keys-values',
      'html:board-attention',
      'html:interactive-who-attends-to-whom',
      'video:how-text-becomes-tokens',
      'html:board-tokens',
      'html:diagram-pretrain-finetune',
      'html:board-pretraining',
    ],
  },
];
