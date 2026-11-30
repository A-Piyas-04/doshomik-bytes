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

/** Short text lessons the demo courses use, added when missing and kept up to date (matched by title). */
export const demoNotes: { topic: string; title: string; body: string }[] = [
  {
    topic: 'Logistic regression',
    title: 'Logistic regression, in short',
    body: 'Multiply each feature by a weight, add a bias, and pass the total through the sigmoid: 1 / (1 + e^−z). The result is a probability between 0 and 1. Above 0.5 the model picks the positive class, so the decision boundary is where the weighted sum is 0. Training adjusts the weights to make the probabilities match the true labels (it minimises cross-entropy).',
  },
  {
    topic: 'Support vector machines',
    title: 'Support vector machines, in short',
    body: 'Of all the lines that separate two classes, an SVM picks the one with the widest margin: the widest empty street between them. Only the points on the edge of the street, the support vectors, decide where it goes. A kernel lets the boundary curve by comparing points as if they were mapped into more dimensions. SVMs do well with few examples and many features.',
  },
  {
    topic: 'Random forests',
    title: 'Random forests, in short',
    body: 'Train many decision trees (often 100 to 500). Each tree sees a random sample of the rows, drawn with replacement, and at every split it may only use a few randomly chosen features. To predict, the trees vote (or average, for numbers). Single trees overfit in different ways, so their errors cancel out in the vote. Random forests need little tuning and are a strong first choice for table data.',
  },
  {
    topic: 'Naive Bayes',
    title: 'Naive Bayes, in short',
    body: 'Count how often each word appears in each class, for example spam and normal mail. For a new message, multiply the class’s base rate by the chance of each word given that class, and pick the class with the bigger result. It is “naive” because it treats words as independent, which is rarely true, yet it trains in one pass over the data and works well for text.',
  },
  {
    topic: 'Principal component analysis',
    title: 'PCA, in short',
    body: 'Centre the data, then find the direction in which it varies most: the first principal component. The second is the direction of the next largest variation, at right angles to the first, and so on. Keeping only the first few components describes each example with far fewer numbers while keeping most of the variation. It is used to speed up models and to plot high-dimensional data in 2D.',
  },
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
      'video:rules-or-examples',
      'video:loss-functions-measuring-mistakes',
      'html:diagram-training-loop',
      'video:gradient-descent-one-step-at-a-time',
      'html:interactive-gradient-descent',
      'note:Gradient descent in one minute',
      'video:softmax-scores-to-probabilities',
      'html:interactive-softmax-temperature',
      'note:Softmax, step by step',
      'video:train-validation-test',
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
      'video:layers-and-the-forward-pass',
      'video:activation-functions-compared',
      'note:Neural networks as stacked functions',
      'video:backpropagation-and-the-chain-rule',
      'note:How backpropagation works',
      'html:diagram-training-loop',
      'video:why-deep-networks-need-shortcuts',
      'note:Why residual connections help',
      'video:dropout',
    ],
  },
  {
    title: 'How vision models see',
    field: 'Computer vision',
    description: 'From a single convolution to a full network, and the residual connections behind most vision models.',
    steps: [
      'video:images-as-numbers',
      'video:how-a-convolution-slides',
      'html:interactive-convolution-explorer',
      'note:Convolutions by hand',
      'html:diagram-cnn-pipeline',
      'video:feature-hierarchy',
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
      'video:queries-keys-values',
      'html:diagram-attention-head',
      'html:interactive-who-attends-to-whom',
      'note:What attention does',
      'video:positional-encoding-where-is-each-word',
      'note:Positional encoding in plain words',
      'html:diagram-transformer-block',
    ],
  },
  {
    // The videos are lesson cuts of styled reels 11–15 (demo/library/styled/course).
    title: 'The classic ML toolbox',
    field: 'ML fundamentals',
    description: 'Five models every beginner should know, one short video each: logistic regression, support vector machines, random forests, naive Bayes and PCA.',
    steps: [
      'video:logistic-regression',
      'html:interactive-logistic-regression',
      'note:Logistic regression, in short',
      'video:support-vector-machines',
      'note:Support vector machines, in short',
      'video:random-forests',
      'html:diagram-random-forest-vote',
      'note:Random forests, in short',
      'video:naive-bayes',
      'note:Naive Bayes, in short',
      'video:principal-component-analysis',
      'note:PCA, in short',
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
      'video:next-token-prediction',
      'video:words-as-points-in-space',
      'note:Word vectors and analogies',
      'html:diagram-pretrain-finetune',
      'note:Pre-training, then fine-tuning',
      'video:instruction-tuning-and-rlhf',
    ],
  },
  {
    // The ten archive lectures picked as course lessons (demo/library/lectures/course), each with
    // something to try or study and a note, as every course has.
    title: 'AI from zero: ten ideas to start with',
    field: 'ML fundamentals',
    description: 'Ten one-minute lectures, from how a machine learns at all to how a chatbot writes its answers. Start here if you are new.',
    steps: [
      'video:rules-or-examples',
      'video:loss-functions-measuring-mistakes',
      'html:interactive-gradient-descent',
      'video:train-validation-test',
      'html:diagram-overfitting-field-guide',
      'video:layers-and-the-forward-pass',
      'html:interactive-build-a-neuron',
      'note:Neural networks as stacked functions',
      'video:dropout',
      'note:Overfitting, and how to spot it',
      'video:images-as-numbers',
      'video:feature-hierarchy',
      'html:diagram-cnn-pipeline',
      'video:queries-keys-values',
      'html:interactive-who-attends-to-whom',
      'note:What attention does',
      'video:next-token-prediction',
      'note:What a token is',
      'video:instruction-tuning-and-rlhf',
      'html:diagram-pretrain-finetune',
      'note:Pre-training, then fine-tuning',
    ],
  },
];
