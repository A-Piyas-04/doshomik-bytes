// Starter content for local testing: the five learn areas, concepts under them, short lessons,
// courses (ours and free outside ones), practice questions and a quiz, the paper library (twenty-one
// papers with whole Paper Cards, from @doshomik/shared/papers), Learn first links,
// lineage and one roadmap per area.
// `devActivity` is sample social and reading activity for the dev users; it is never seeded in
// production.

import { LIBRARY_FIELDS, PAPER_LIBRARY, libraryPaperByKey, type LibraryPaper } from '@doshomik/shared/papers';

/** The learn areas, in chip order. They are `fields`, shared by Research, Learn and Explore. */
export const fields = [
  { name: 'ML fundamentals', description: 'Core methods for learning from data: optimisation, generalisation and evaluation.', position: 1 },
  { name: 'Deep learning', description: 'Training many-layered neural networks, and what keeps them stable.', position: 2 },
  { name: 'Computer vision', description: 'Models that understand images and video.', position: 3 },
  { name: 'Transformers', description: 'Attention-based models for sequences, and now for images too.', position: 4 },
  { name: 'LLMs', description: 'Large language models: pre-training, fine-tuning and prompting.', position: 5 },
];

/** Concepts, each filed under one area. */
export const topics = [
  { field: 'ML fundamentals', name: 'Gradient descent', summary: "Repeatedly nudges a model's parameters in the direction that lowers the loss." },
  { field: 'ML fundamentals', name: 'Softmax', summary: 'Turns a list of scores into probabilities that sum to one.' },
  { field: 'ML fundamentals', name: 'Overfitting and regularisation', summary: 'When a model memorises its training data instead of learning patterns that carry over, and the tools that prevent it.' },
  { field: 'Deep learning', name: 'Neural networks', summary: 'Layers of weighted sums and non-linear functions, trained to map inputs to outputs.' },
  { field: 'Deep learning', name: 'Backpropagation', summary: 'The chain rule applied layer by layer to find how much each weight changed the loss.' },
  { field: 'Deep learning', name: 'Residual connections', summary: "Shortcuts that add a block's input to its output, so very deep networks stay trainable." },
  { field: 'Computer vision', name: 'Convolutional neural networks', summary: 'Networks that slide small learned filters over an image to find local patterns.' },
  { field: 'Transformers', name: 'Attention mechanism', summary: 'Weighs every input position by how relevant it is to the one being processed.' },
  { field: 'Transformers', name: 'Positional encoding', summary: 'Information added to each token so that attention, which ignores order, knows where the token sits.' },
  { field: 'Transformers', name: 'Transformers', summary: 'Sequence models built from stacked self-attention and feed-forward layers, without recurrence.' },
  { field: 'LLMs', name: 'Word embeddings', summary: 'Dense vectors that place words with similar meanings close together.' },
  { field: 'LLMs', name: 'Tokenisation', summary: 'Splitting text into the pieces (tokens) a language model reads and writes.' },
  { field: 'LLMs', name: 'Pre-training and fine-tuning', summary: 'Learn general skills from a large unlabelled corpus first, then adapt to one task with a little labelled data.' },
  { field: 'LLMs', name: 'In-context learning', summary: 'A model picking up a task from instructions and examples in its prompt, without any weight updates.' },
];

type LearnItemSeed =
  | { topic: string; title: string; kind: 'text'; body: string }
  | { topic: string; title: string; kind: 'video'; media_url: string; duration_seconds: number; body?: string };

/** Short lessons. Text ones are ours; the two videos are free outside lessons we link to. */
export const learnItems: LearnItemSeed[] = [
  {
    topic: 'Gradient descent',
    kind: 'text',
    title: 'Gradient descent in one minute',
    body: 'Picture the loss as a hilly landscape. The gradient points uphill, so each step moves the parameters a little downhill: new weight = old weight − learning rate × gradient. Too large a learning rate overshoots; too small crawls.',
  },
  {
    topic: 'Backpropagation',
    kind: 'text',
    title: 'How backpropagation works',
    body: 'Run the network forward and measure the loss. Then walk backwards through the layers, using the chain rule to pass the gradient from each layer to the one before it. Every weight ends up with its own gradient for gradient descent to use.',
  },
  {
    topic: 'Softmax',
    kind: 'text',
    title: 'Softmax, step by step',
    body: 'Take each score, raise e to that power, and divide by the sum of all of them. Larger scores get larger shares, every output is between 0 and 1, and the outputs add up to 1.',
  },
  {
    topic: 'Attention mechanism',
    kind: 'text',
    title: 'What attention does',
    body: 'Each token makes a query and compares it with every token’s key. Softmax turns those similarity scores into weights, and the output is the weighted sum of the tokens’ values. So each token gathers information from the tokens that matter most to it.',
  },
  {
    topic: 'Overfitting and regularisation',
    kind: 'text',
    title: 'Overfitting, and how to spot it',
    body: 'Overfitting is when training error keeps falling but error on new data stops falling, or rises. The model is memorising noise. Watch both curves: when they split, stop training earlier, collect more data, or add regularisation such as weight decay or dropout.',
  },
  {
    topic: 'Neural networks',
    kind: 'text',
    title: 'Neural networks as stacked functions',
    body: 'A layer multiplies its input by a weight matrix, adds a bias and applies a non-linear function such as ReLU. Stack layers and you get a function that can bend to fit complicated data. Training means finding weights that make the final output match the labels.',
  },
  {
    topic: 'Residual connections',
    kind: 'text',
    title: 'Why residual connections help',
    body: 'A residual block computes output = F(x) + x. If the best thing a block can do is nothing, it only has to push F(x) towards zero, which is easy. And the + x gives gradients a direct path back to early layers, so they do not fade away in deep stacks.',
  },
  {
    topic: 'Convolutional neural networks',
    kind: 'text',
    title: 'Convolutions by hand',
    body: 'Slide a small grid of weights (say 3×3) over the image. At each position, multiply the overlapping pixels by the weights and add them up: that is one output pixel. The same filter is reused everywhere, so it finds the same pattern, such as an edge, wherever it appears.',
  },
  {
    topic: 'Positional encoding',
    kind: 'text',
    title: 'Positional encoding in plain words',
    body: 'Attention compares every token with every other, but on its own it has no idea which token came first. So before the first layer, each token gets a position vector added to it, built from sine and cosine waves of different frequencies. Now “dog bites man” and “man bites dog” look different.',
  },
  {
    topic: 'Tokenisation',
    kind: 'text',
    title: 'What a token is',
    body: 'Models read tokens, not letters or whole words. A tokenizer splits text into frequent pieces: common words stay whole, rare words break into parts. Languages the tokenizer saw less of, Bangla among them, often need more tokens for the same sentence.',
  },
  {
    topic: 'Pre-training and fine-tuning',
    kind: 'text',
    title: 'Pre-training, then fine-tuning',
    body: 'First, train on a huge amount of unlabelled text with a simple goal, such as predicting hidden or next words. The model learns grammar and facts along the way. Then train it a little more on a small labelled set for your task. The second step is cheap because the first did most of the work.',
  },
  {
    topic: 'Word embeddings',
    kind: 'text',
    title: 'Word vectors and analogies',
    body: 'Give every word a list of numbers and train them so that words used in similar contexts get similar vectors. Directions in that space start to mean something: the step from “man” to “woman” is close to the step from “king” to “queen”.',
  },
  {
    topic: 'Neural networks',
    kind: 'video',
    title: 'But what is a neural network? (3Blue1Brown)',
    media_url: 'https://www.youtube.com/watch?v=aircAruvnKk',
    duration_seconds: 1119,
  },
  {
    topic: 'Transformers',
    kind: 'video',
    title: 'Attention in transformers, step by step (3Blue1Brown)',
    media_url: 'https://www.youtube.com/watch?v=eMlx5fFNoYc',
    duration_seconds: 1570,
  },
];

/** Our own courses: ordered learn items. */
export const courses = [
  {
    field: 'Transformers',
    title: 'Foundations for reading Transformer papers',
    description: 'Five short lessons that cover what the Transformer paper assumes you know.',
    items: ['Gradient descent in one minute', 'How backpropagation works', 'Softmax, step by step', 'What attention does', 'Positional encoding in plain words'],
  },
  {
    field: 'ML fundamentals',
    title: 'ML fundamentals in four lessons',
    description: 'How models learn, how they turn scores into answers, and how to tell when they are fooling you.',
    items: ['Neural networks as stacked functions', 'Gradient descent in one minute', 'Softmax, step by step', 'Overfitting, and how to spot it'],
  },
  {
    field: 'Computer vision',
    title: 'How vision models see',
    description: 'From a single convolution to the residual networks behind most vision models.',
    items: ['Convolutions by hand', 'Why residual connections help', 'Overfitting, and how to spot it'],
  },
];

/** Free outside courses, shown as cards that open the link. */
export const externalCourses = [
  {
    field: 'ML fundamentals',
    title: 'Machine Learning Specialization (DeepLearning.AI, Stanford)',
    description: 'Andrew Ng’s beginner series on supervised learning, neural networks and practical advice. Free to audit on Coursera.',
    external_url: 'https://www.coursera.org/specializations/machine-learning-introduction',
  },
  {
    field: 'Deep learning',
    title: 'Practical Deep Learning for Coders (fast.ai)',
    description: 'A free, hands-on course that starts with working models and explains the theory along the way.',
    external_url: 'https://course.fast.ai/',
  },
  {
    field: 'Deep learning',
    title: 'Neural Networks: Zero to Hero (Andrej Karpathy)',
    description: 'Build neural networks from scratch in code, from backpropagation to a small GPT. Free on YouTube.',
    external_url: 'https://karpathy.ai/zero-to-hero.html',
  },
  {
    field: 'Computer vision',
    title: 'CS231n: Deep Learning for Computer Vision (Stanford)',
    description: 'Stanford’s course notes and assignments on CNNs, training tricks and modern vision models.',
    external_url: 'https://cs231n.stanford.edu/',
  },
  {
    field: 'Transformers',
    title: 'Hugging Face LLM Course',
    description: 'How Transformer models work and how to use, fine-tune and share them with the Hugging Face libraries. Free.',
    external_url: 'https://huggingface.co/learn/llm-course',
  },
  {
    field: 'LLMs',
    title: "Let's build GPT: from scratch, in code (Andrej Karpathy)",
    description: 'A two-hour walk through writing a small GPT, following “Attention Is All You Need”. Free on YouTube.',
    external_url: 'https://www.youtube.com/watch?v=kCc8FmEb1nY',
  },
];

export type SeedQuestion =
  | { topic: string; kind: 'mcq'; prompt: string; options: string[]; answer: string; explanation: string }
  | { topic: string; kind: 'short'; prompt: string; answer: string; explanation: string };

export const questions: SeedQuestion[] = [
  {
    topic: 'Gradient descent',
    kind: 'mcq',
    prompt: 'In gradient descent, which way are the parameters moved?',
    options: ['Along the gradient', 'Against the gradient', 'In a random direction', 'Towards zero'],
    answer: 'Against the gradient',
    explanation: 'The gradient points towards the steepest increase in loss, so stepping the opposite way reduces it.',
  },
  {
    topic: 'Backpropagation',
    kind: 'short',
    prompt: 'Which rule from calculus does backpropagation apply?',
    answer: 'Chain rule',
    explanation: 'The gradient of each layer is the product of the local derivative and the gradient from the layer after it.',
  },
  {
    topic: 'Softmax',
    kind: 'short',
    prompt: 'What do the outputs of a softmax always add up to?',
    answer: '1',
    explanation: 'Each output is its exponential divided by the sum of all exponentials, so together they sum to one.',
  },
  {
    topic: 'Attention mechanism',
    kind: 'mcq',
    prompt: 'In scaled dot-product attention, what are the scores divided by?',
    options: ['The number of heads', 'The square root of the key dimension', 'The sequence length', 'The vocabulary size'],
    answer: 'The square root of the key dimension',
    explanation: 'Dividing by √d_k keeps the dot products from growing so large that softmax saturates.',
  },
  {
    topic: 'Attention mechanism',
    kind: 'mcq',
    prompt: 'In self-attention, where do the queries, keys and values come from?',
    options: ['All from the same sequence', 'Queries from the decoder, keys from a lookup table', 'From a fixed dictionary', 'From the previous step’s gradients'],
    answer: 'All from the same sequence',
    explanation: 'Self-attention projects the same input sequence three ways, so every token can attend to every other token of that sequence.',
  },
  {
    topic: 'Overfitting and regularisation',
    kind: 'mcq',
    prompt: 'A model scores 99% on its training data and 70% on new data. What is this called?',
    options: ['Underfitting', 'Overfitting', 'Normalisation', 'Convergence'],
    answer: 'Overfitting',
    explanation: 'A large gap between training and test performance means the model memorised the training set instead of learning patterns that generalise.',
  },
  {
    topic: 'Overfitting and regularisation',
    kind: 'mcq',
    prompt: 'What does dropout do during training?',
    options: ['Randomly switches off units', 'Removes layers that do not help', 'Lowers the learning rate', 'Drops the hardest training examples'],
    answer: 'Randomly switches off units',
    explanation: 'Each unit is dropped with some probability on every training case, so the network cannot rely on any single unit.',
  },
  {
    topic: 'Convolutional neural networks',
    kind: 'mcq',
    prompt: 'In a convolutional layer, what slides over the image?',
    options: ['A small learned filter', 'A fully connected layer', 'A softmax', 'The loss function'],
    answer: 'A small learned filter',
    explanation: 'The same small grid of weights is applied at every position, so it detects the same pattern anywhere in the image.',
  },
  {
    topic: 'Residual connections',
    kind: 'mcq',
    prompt: 'What does a residual block add to its output?',
    options: ['Its own input', 'Random noise', 'The class label', 'The learning rate'],
    answer: 'Its own input',
    explanation: 'A residual block computes F(x) + x: the shortcut carries the input past the block and adds it back.',
  },
  {
    topic: 'Positional encoding',
    kind: 'mcq',
    prompt: 'Why does a Transformer need positional encoding?',
    options: ['Self-attention on its own ignores word order', 'To make the model smaller', 'To replace softmax', 'To speed up tokenisation'],
    answer: 'Self-attention on its own ignores word order',
    explanation: 'Attention treats its input as a set. Adding position information lets the model tell “dog bites man” from “man bites dog”.',
  },
  {
    topic: 'Word embeddings',
    kind: 'short',
    prompt: 'In word2vec, the vector for king − man + woman is closest to which word?',
    answer: 'queen',
    explanation: 'Directions in the embedding space capture relationships, so the gender step from man to woman also leads from king to queen.',
  },
  {
    topic: 'In-context learning',
    kind: 'mcq',
    prompt: 'What does GPT-3 do with the examples placed in its prompt?',
    options: ['Uses them in context, without changing its weights', 'Fine-tunes its weights on them', 'Ignores them', 'Saves them for the next user'],
    answer: 'Uses them in context, without changing its weights',
    explanation: 'In-context learning happens entirely in the forward pass: the examples steer the output, but no gradient step is taken.',
  },
];

/** Named question sets, by prompt, in order. */
export const quizzes = [
  {
    topic: 'Attention mechanism',
    title: 'Attention basics',
    questions: [
      'What do the outputs of a softmax always add up to?',
      'In self-attention, where do the queries, keys and values come from?',
      'In scaled dot-product attention, what are the scores divided by?',
    ],
  },
  {
    topic: 'Overfitting and regularisation',
    title: 'Overfitting check',
    questions: ['A model scores 99% on its training data and 70% on new data. What is this called?', 'What does dropout do during training?'],
  },
];

/** A Learn first row: a concept, why it matters, and at most one link (a learn item title or a quiz title). */
interface PrerequisiteSeed {
  topic: string;
  why: string;
  label?: string;
  lesson?: string;
  quiz?: string;
}

/**
 * The papers are the app's paper library (packages/shared/src/papers): metadata, the whole card in
 * every language written, and the figures described in words, each under a fixed public id that the
 * app uses too. The seed adds what only the server needs: the Learn first rows below.
 */
export interface PaperSeed extends LibraryPaper {
  /** The area's name, as `fields` above names it. */
  field_name: string;
  prerequisites: PrerequisiteSeed[];
}

/** Learn first rows, by library key. Every library paper has some (seed-data.test checks). */
export const prerequisites: Record<string, PrerequisiteSeed[]> = {
  randomforest: [
    { topic: 'Overfitting and regularisation', why: 'A single tree overfits; the forest is the cure.', lesson: 'Overfitting, and how to spot it' },
  ],
  adam: [{ topic: 'Gradient descent', why: 'Adam is a smarter way to take gradient descent steps.', lesson: 'Gradient descent in one minute' }],
  xgboost: [
    { topic: 'Gradient descent', why: 'Each new tree follows the gradient of the loss.', lesson: 'Gradient descent in one minute' },
    { topic: 'Overfitting and regularisation', why: 'Its objective adds a penalty that keeps trees small.', quiz: 'Overfitting check' },
  ],
  studentdropout: [
    { topic: 'Overfitting and regularisation', why: 'Cross-validation tests the model on students it never saw.', lesson: 'Overfitting, and how to spot it' },
  ],
  dqn: [
    { topic: 'Convolutional neural networks', why: 'The agent sees the screen through a CNN.', lesson: 'Convolutions by hand' },
    { topic: 'Gradient descent', why: 'Q-values are learned by gradient steps towards their targets.', lesson: 'Gradient descent in one minute' },
  ],
  lstm: [
    { topic: 'Backpropagation', why: 'The paper is about error signals that vanish as they travel back in time.', lesson: 'How backpropagation works' },
    { topic: 'Neural networks', why: 'A memory cell is a unit with gates around it.', lesson: 'Neural networks as stacked functions' },
  ],
  dropout: [
    { topic: 'Neural networks', why: 'Dropout switches off units inside a network, so know what a unit is.', lesson: 'But what is a neural network? (3Blue1Brown)' },
    { topic: 'Overfitting and regularisation', why: 'Overfitting is the problem this paper solves.', lesson: 'Overfitting, and how to spot it' },
  ],
  batchnorm: [
    { topic: 'Neural networks', why: 'It normalises the inputs of each layer.', lesson: 'Neural networks as stacked functions' },
    { topic: 'Gradient descent', why: 'Its point is faster, steadier gradient descent.', lesson: 'Gradient descent in one minute' },
  ],
  gan: [
    { topic: 'Neural networks', why: 'Both players are ordinary neural networks.', lesson: 'But what is a neural network? (3Blue1Brown)' },
    { topic: 'Backpropagation', why: 'The generator learns from gradients passed back through the discriminator.', lesson: 'How backpropagation works' },
  ],
  lenet: [
    { topic: 'Convolutional neural networks', why: 'This is the paper that made them work.', lesson: 'Convolutions by hand' },
    { topic: 'Backpropagation', why: 'Every layer is trained end to end with it.', lesson: 'How backpropagation works' },
  ],
  alexnet: [
    { topic: 'Convolutional neural networks', why: 'AlexNet is a much bigger CNN.', lesson: 'Convolutions by hand' },
    { topic: 'Overfitting and regularisation', why: 'Dropout and augmentation keep its 60 million weights from overfitting.', lesson: 'Overfitting, and how to spot it' },
  ],
  resnet: [
    { topic: 'Convolutional neural networks', why: 'ResNet is built from stacks of convolutions.', lesson: 'Convolutions by hand' },
    { topic: 'Backpropagation', why: 'The paper is about gradients that fail to flow through deep stacks.', lesson: 'How backpropagation works' },
    { topic: 'Residual connections', why: 'The one idea the whole paper rests on.', lesson: 'Why residual connections help' },
  ],
  vit: [
    { topic: 'Transformers', why: 'ViT uses the Transformer encoder unchanged.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Attention mechanism', why: 'Every patch attends to every other patch.', quiz: 'Attention basics' },
    { topic: 'Convolutional neural networks', why: 'The paper is measured against CNNs, so know what it replaces.', lesson: 'Convolutions by hand' },
  ],
  bahdanau: [
    { topic: 'Word embeddings', why: 'Words enter the translator as vectors.', lesson: 'Word vectors and analogies' },
    { topic: 'Softmax', why: 'The attention weights are a softmax over alignment scores.', lesson: 'Softmax, step by step' },
  ],
  attention: [
    { topic: 'Softmax', why: 'Attention weights are a softmax over similarity scores.', lesson: 'Softmax, step by step' },
    { topic: 'Attention mechanism', why: 'The paper builds the whole model out of it.', quiz: 'Attention basics' },
    { topic: 'Word embeddings', why: 'Tokens enter the model as vectors.' },
    { topic: 'Positional encoding', why: 'Explains how the model knows word order without recurrence.', lesson: 'Positional encoding in plain words' },
    { topic: 'Residual connections', why: 'Every sub-layer is wrapped in one.', lesson: 'Why residual connections help' },
  ],
  t5: [
    { topic: 'Transformers', why: 'T5 is a Transformer encoder-decoder.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Pre-training and fine-tuning', why: 'The paper is a study of exactly this recipe.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'Tokenisation', why: 'Every task goes in and comes out as tokens.', lesson: 'What a token is' },
  ],
  flashattention: [
    { topic: 'Attention mechanism', why: 'It computes the same attention, only faster.', lesson: 'What attention does' },
    { topic: 'Softmax', why: 'The trick is computing the softmax block by block.', lesson: 'Softmax, step by step' },
  ],
  word2vec: [
    { topic: 'Word embeddings', why: 'The paper is a fast way to learn them.', lesson: 'Word vectors and analogies' },
    { topic: 'Neural networks', why: 'CBOW and Skip-gram are tiny neural networks.', lesson: 'But what is a neural network? (3Blue1Brown)' },
  ],
  bert: [
    { topic: 'Transformers', why: 'BERT is the encoder half of a Transformer.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Attention mechanism', why: 'Bidirectional context comes from self-attention.', lesson: 'What attention does' },
    { topic: 'Pre-training and fine-tuning', why: 'The two-stage recipe the paper made standard.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'Tokenisation', why: 'BERT reads WordPiece tokens.', lesson: 'What a token is' },
  ],
  gpt3: [
    { topic: 'Transformers', why: 'GPT-3 is a very large Transformer decoder.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Pre-training and fine-tuning', why: 'The paper asks whether the fine-tuning step can be skipped.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'In-context learning', why: "The paper's main claim is about learning from the prompt." },
  ],
  instructgpt: [
    { topic: 'Pre-training and fine-tuning', why: 'It fine-tunes a pre-trained GPT-3, twice.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'In-context learning', why: 'It starts from what prompting GPT-3 could and could not do.' },
  ],
};

const FIELD_NAME = new Map(LIBRARY_FIELDS.map((field) => [field.slug, field.name]));

export const papers: PaperSeed[] = PAPER_LIBRARY.map((paper) => ({
  ...paper,
  field_name: FIELD_NAME.get(paper.field)!,
  prerequisites: prerequisites[paper.key] ?? [],
}));

/** A library paper's title by its key, for the lists below. */
const T = (key: string): string => {
  const paper = libraryPaperByKey(key);
  if (!paper) throw new Error(`No library paper "${key}"`);
  return paper.title;
};


/** Citations between papers in the library: citing → cited, with the citation's intent. */
export const edges: { citing: string; cited: string; intent: 'background' | 'supporting'; influential?: boolean }[] = [
  { citing: T('xgboost'), cited: T('randomforest'), intent: 'background' },
  { citing: T('dqn'), cited: T('alexnet'), intent: 'background' },
  { citing: T('dqn'), cited: T('lenet'), intent: 'background' },
  { citing: T('dropout'), cited: T('alexnet'), intent: 'background' },
  { citing: T('batchnorm'), cited: T('dropout'), intent: 'background' },
  { citing: T('gan'), cited: T('alexnet'), intent: 'background' },
  { citing: T('alexnet'), cited: T('lenet'), intent: 'supporting', influential: true },
  { citing: T('resnet'), cited: T('batchnorm'), intent: 'supporting', influential: true },
  { citing: T('resnet'), cited: T('alexnet'), intent: 'background' },
  { citing: T('bahdanau'), cited: T('lstm'), intent: 'background' },
  { citing: T('attention'), cited: T('bahdanau'), intent: 'supporting', influential: true },
  { citing: T('attention'), cited: T('lstm'), intent: 'background' },
  { citing: T('attention'), cited: T('resnet'), intent: 'supporting' },
  { citing: T('attention'), cited: T('adam'), intent: 'supporting' },
  { citing: T('bert'), cited: T('attention'), intent: 'supporting', influential: true },
  { citing: T('bert'), cited: T('word2vec'), intent: 'background' },
  { citing: T('bert'), cited: T('adam'), intent: 'supporting' },
  { citing: T('vit'), cited: T('attention'), intent: 'supporting', influential: true },
  { citing: T('vit'), cited: T('resnet'), intent: 'background' },
  { citing: T('vit'), cited: T('bert'), intent: 'background' },
  { citing: T('t5'), cited: T('attention'), intent: 'supporting', influential: true },
  { citing: T('t5'), cited: T('bert'), intent: 'supporting' },
  { citing: T('gpt3'), cited: T('attention'), intent: 'supporting', influential: true },
  { citing: T('gpt3'), cited: T('bert'), intent: 'background' },
  { citing: T('gpt3'), cited: T('t5'), intent: 'background' },
  { citing: T('flashattention'), cited: T('attention'), intent: 'supporting', influential: true },
  { citing: T('flashattention'), cited: T('bert'), intent: 'background' },
  { citing: T('flashattention'), cited: T('gpt3'), intent: 'background' },
  { citing: T('instructgpt'), cited: T('gpt3'), intent: 'supporting', influential: true },
  { citing: T('studentdropout'), cited: T('randomforest'), intent: 'supporting', influential: true },
  { citing: T('studentdropout'), cited: T('xgboost'), intent: 'background' },
];

/** One starting roadmap per area, in reading order. A roadmap may use papers from other areas. */
export const roadmaps: Record<string, { paper: string; note: string }[]> = {
  'ML fundamentals': [
    { paper: T('randomforest'), note: 'Many voting trees beat one.' },
    { paper: T('xgboost'), note: 'Trees that fix each other’s mistakes.' },
    { paper: T('adam'), note: 'How most models are trained today.' },
    { paper: T('dropout'), note: 'The classic fix for overfitting.' },
    { paper: T('dqn'), note: 'Learning from rewards alone, straight from pixels.' },
  ],
  'Deep learning': [
    { paper: T('lstm'), note: 'Memory that lasts over long sequences.' },
    { paper: T('dropout'), note: 'Keeping big networks from memorising.' },
    { paper: T('adam'), note: 'The optimiser behind most deep networks.' },
    { paper: T('batchnorm'), note: 'Steadier and much faster training.' },
    { paper: T('resnet'), note: 'Why very deep networks became trainable.' },
    { paper: T('gan'), note: 'Networks that generate, not only classify.' },
    { paper: T('attention'), note: 'Attention replaces recurrence.' },
  ],
  'Computer vision': [
    { paper: T('lenet'), note: 'Where convolutional networks began.' },
    { paper: T('alexnet'), note: 'The 2012 result that started the boom.' },
    { paper: T('resnet'), note: 'The backbone of most vision models.' },
    { paper: T('vit'), note: 'Transformers arrive in vision.' },
  ],
  Transformers: [
    { paper: T('bahdanau'), note: 'Attention first appears, in translation.' },
    { paper: T('attention'), note: 'The architecture itself.' },
    { paper: T('bert'), note: 'Pre-train the encoder, then fine-tune.' },
    { paper: T('t5'), note: 'Every task as text in, text out.' },
    { paper: T('vit'), note: 'The same model reads images as patches.' },
    { paper: T('flashattention'), note: 'Making attention fast enough for long inputs.' },
  ],
  LLMs: [
    { paper: T('word2vec'), note: 'Start with how words become vectors.' },
    { paper: T('attention'), note: 'The architecture behind modern language models.' },
    { paper: T('bert'), note: 'Pre-train once, then fine-tune for each task.' },
    { paper: T('gpt3'), note: 'Scale makes prompting work.' },
    { paper: T('instructgpt'), note: 'Teaching the model to follow instructions.' },
  ],
};

// ---------------------------------------------------------------------------------------------
// Dev activity: sample social and reading activity for the seeded dev accounts. Never in production.
// ---------------------------------------------------------------------------------------------

export const devProfiles: Record<string, { display_name: string; bio: string }> = {
  admin: { display_name: 'Doshomik team', bio: 'We write the paper cards, courses and quizzes.' },
  learner1: { display_name: 'Tanvir Ahmed', bio: 'CSE student. Reading my way into LLMs.' },
  learner2: { display_name: 'Ayesha Rahman', bio: 'কম্পিউটার ভিশন নিয়ে পড়ছি। ছবি থেকে শেখা মডেল ভালো লাগে।' },
};

/** follower → following, all accepted. learner2 doesn't follow learner1, so suggestions have someone. */
export const devFollows: [string, string][] = [
  ['admin', 'learner1'],
  ['admin', 'learner2'],
  ['learner1', 'admin'],
  ['learner1', 'learner2'],
  ['learner2', 'admin'],
];

/** Text posts, newest last. `hoursAgo` spreads them over the last few days. */
export const devPosts: { key: string; author: string; topic: string; hoursAgo: number; caption: string }[] = [
  { key: 'backprop', author: 'admin', topic: 'Backpropagation', hoursAgo: 96, caption: 'Backprop is the chain rule, applied from the loss back to every weight. Our two-minute note in Learn walks through it.' },
  { key: 'pe', author: 'learner2', topic: 'Positional encoding', hoursAgo: 80, caption: 'Positional encodings: sine and cosine waves at different frequencies, added to each token so attention knows the order.' },
  { key: 'tokens', author: 'learner1', topic: 'Tokenisation', hoursAgo: 70, caption: 'Tokenizer-এর কারণে বাংলা টেক্সট ইংরেজির চেয়ে বেশি টোকেন খায়। তাই একই prompt বাংলায় লিখলে খরচ বেশি।' },
  { key: 'icl', author: 'admin', topic: 'In-context learning', hoursAgo: 60, caption: "GPT-3's trick isn't new weights, it's the prompt: give it a few examples and it adapts in context." },
  { key: 'residual', author: 'learner2', topic: 'Residual connections', hoursAgo: 50, caption: 'Residual block = output + input. That one addition is why 152-layer networks train at all.' },
  { key: 'bert', author: 'learner1', topic: 'Pre-training and fine-tuning', hoursAgo: 40, caption: 'Reading BERT this week. Masked language modelling is such a simple idea: hide 15% of the tokens and predict them from both sides.' },
  { key: 'lr', author: 'admin', topic: 'Gradient descent', hoursAgo: 30, caption: 'If your loss explodes in the first few steps, lower the learning rate before you change anything else.' },
  { key: 'overfit', author: 'learner2', topic: 'Overfitting and regularisation', hoursAgo: 22, caption: 'Training accuracy 99%, validation 71%. ক্লাসিক overfitting। Dropout 0.5 দিয়ে আবার চালাচ্ছি।' },
  { key: 'w2v', author: 'learner1', topic: 'Word embeddings', hoursAgo: 14, caption: 'word2vec still amazes me. king − man + woman ≈ queen, learned from nothing but predicting neighbouring words.' },
  { key: 'card', author: 'admin', topic: 'Transformers', hoursAgo: 8, caption: 'New in Research: the Attention Is All You Need card is now in Bangla too. Open Learn first if softmax is still fuzzy.' },
  { key: 'conv', author: 'learner2', topic: 'Convolutional neural networks', hoursAgo: 5, caption: 'আজ হাতে-কলমে convolution করলাম। 3×3 filter একটা 5×5 ছবির ওপর সরালে আউটপুট হয় 3×3; padding না দিলে ছবি ছোট হতে থাকে।' },
  { key: 'sqrt', author: 'learner1', topic: 'Attention mechanism', hoursAgo: 2, caption: 'Finally understood why attention divides by √d_k: without it the dot products grow with the dimension, softmax saturates and the gradients nearly vanish.' },
];

/** user → post keys they like. */
export const devLikes: Record<string, string[]> = {
  admin: ['sqrt', 'conv', 'w2v', 'overfit', 'bert', 'residual', 'tokens', 'pe'],
  learner1: ['card', 'lr', 'icl', 'backprop', 'conv', 'residual'],
  learner2: ['card', 'sqrt', 'lr', 'w2v', 'icl'],
};

/** Post comments; `replies` are answers to that comment. */
export const devComments: { post: string; author: string; body: string; replies?: { author: string; body: string }[] }[] = [
  {
    post: 'sqrt',
    author: 'learner2',
    body: 'Same here. The softmax lesson in Learn made it click for me.',
    replies: [{ author: 'learner1', body: 'Yes! The Attention basics quiz is a good check too.' }],
  },
  { post: 'sqrt', author: 'admin', body: 'Nicely put. Section 3.2.1 of the paper has the one-line reason in a footnote.' },
  {
    post: 'overfit',
    author: 'learner1',
    body: 'Try early stopping as well. Watch the validation loss and keep the best checkpoint.',
    replies: [{ author: 'learner2', body: 'ধন্যবাদ! validation loss দেখে থামালে অনেক ভালো হলো।' }],
  },
  { post: 'card', author: 'learner2', body: 'বাংলা কার্ডটা দারুণ। ResNet-এরটাও পড়লাম।' },
];

/** The paper discussion under "Attention Is All You Need". */
export const devPaperDiscussion: { author: string; body: string; replies?: { author: string; body: string }[] }[] = [
  {
    author: 'learner2',
    body: "Why is the decoder's self-attention masked?",
    replies: [{ author: 'admin', body: 'So each position can only look at earlier tokens: when the model generates text, the later tokens do not exist yet.' }],
  },
  { author: 'learner1', body: 'The ablation table on the number of heads is worth reading closely. One head is clearly worse, but too many hurts too.' },
];

export const devTrails: {
  author: string;
  title: string;
  description: string;
  lang: 'en' | 'bn';
  field: string;
  publish: boolean;
  steps: { paper: string; note: string }[];
}[] = [
  {
    author: 'learner1',
    title: 'From word vectors to GPT-3',
    description: 'Four papers that explain how today’s language models came to be.',
    lang: 'en',
    field: 'LLMs',
    publish: true,
    steps: [
      { paper: 'Efficient Estimation of Word Representations in Vector Space', note: 'Words become vectors.' },
      { paper: 'Attention Is All You Need', note: 'Attention replaces recurrence.' },
      { paper: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding', note: 'Pre-train once, fine-tune for every task.' },
      { paper: 'Language Models are Few-Shot Learners', note: 'Skip fine-tuning: prompt a much bigger model.' },
    ],
  },
  {
    author: 'learner2',
    title: 'ছবির জন্য ট্রান্সফর্মার',
    description: 'ResNet থেকে ViT: ভিশন মডেল কীভাবে বদলাল, তিনটি পেপারে।',
    lang: 'bn',
    field: 'Computer vision',
    publish: true,
    steps: [
      { paper: 'Deep Residual Learning for Image Recognition', note: 'গভীর নেটওয়ার্ক কীভাবে ট্রেন হয়, এখান থেকে শুরু।' },
      { paper: 'Attention Is All You Need', note: 'Transformer-এর মূল নকশা।' },
      { paper: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale', note: 'ছবিকে প্যাচের বাক্য হিসেবে পড়া।' },
    ],
  },
  {
    author: 'admin',
    title: 'Optimisation essentials',
    description: 'Two papers on making training work. Still a draft.',
    lang: 'en',
    field: 'ML fundamentals',
    publish: false,
    steps: [
      { paper: 'Adam: A Method for Stochastic Optimization', note: 'The default optimiser.' },
      { paper: 'Dropout: A Simple Way to Prevent Neural Networks from Overfitting', note: 'The default regulariser.' },
    ],
  },
];

/** Each dev user's research state: interests, saved papers, reading steps, known topics and finished lessons. */
export const devReading: Record<
  string,
  {
    interests: string[];
    saves: string[];
    reading: { paper: string; step: 1 | 2 | 3; note?: string }[];
    known: string[];
    completed: string[];
    course?: { title: string; position: number };
  }
> = {
  admin: {
    interests: ['Transformers', 'LLMs'],
    saves: ['Language Models are Few-Shot Learners', 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale', 'Attention Is All You Need'],
    reading: [
      { paper: 'Attention Is All You Need', step: 2, note: 'Re-read 3.2 on multi-head attention. Check why d_k = d_model / h.' },
      { paper: 'Adam: A Method for Stochastic Optimization', step: 1 },
    ],
    known: ['Softmax'],
    completed: ['Gradient descent in one minute'],
    course: { title: 'Foundations for reading Transformer papers', position: 2 },
  },
  learner1: {
    interests: ['LLMs'],
    saves: ['BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding'],
    reading: [{ paper: 'Efficient Estimation of Word Representations in Vector Space', step: 3 }],
    known: [],
    completed: [],
  },
};

/** Notifications for the default dev user (admin), as the actions above would have created them. */
export const devNotifications: { to: string; actor: string; type: 'follow' | 'like' | 'comment' | 'reply'; post?: string; read: boolean; hoursAgo: number }[] = [
  { to: 'admin', actor: 'learner2', type: 'follow', read: true, hoursAgo: 100 },
  { to: 'admin', actor: 'learner1', type: 'like', post: 'lr', read: true, hoursAgo: 20 },
  { to: 'admin', actor: 'learner2', type: 'like', post: 'card', read: false, hoursAgo: 6 },
  { to: 'admin', actor: 'learner2', type: 'comment', post: 'card', read: false, hoursAgo: 4 },
  { to: 'admin', actor: 'learner1', type: 'like', post: 'card', read: false, hoursAgo: 3 },
];
