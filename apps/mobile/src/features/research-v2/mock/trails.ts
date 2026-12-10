import type { TrailDef } from '../model';

/**
 * MOCK DATA for Research V2 (experimental). Not production content.
 *
 * Learning trails: an ordered path that builds understanding of one area step by step. Evolution
 * trails: selected historical milestones of one technology, in order. Milestones are chosen for the
 * story, not because each paper cites the one before it. Steps point at catalog keys
 * (mock/catalog.ts). The team's real roadmaps (`/v1/fields/:slug/roadmap`) are added to the learning
 * trails at run time (data.ts).
 */
export const MOCK_TRAILS: TrailDef[] = [
  // ---------- Learning trails ----------
  {
    id: 'learn-cv',
    kind: 'learning',
    source: 'mock',
    title: { en: 'Getting started with computer vision', bn: 'কম্পিউটার ভিশন শুরু করুন' },
    summary: 'From reading handwritten digits to transformers that see: the five papers that explain how machines understand images.',
    domain: 'computer-vision',
    difficulty: 'beginner',
    outcomes: ['Explain how a CNN turns pixels into features', 'Say why very deep networks needed shortcuts', 'Tell image classification from object detection', 'See how transformers reached vision'],
    steps: [
      { paper: 'lenet', note: 'Understanding digital images: pixels, filters and the first CNN' },
      { paper: 'alexnet', note: 'Introduction to deep CNNs: what scale and GPUs changed' },
      { paper: 'resnet', note: 'Image classification at depth: residual connections' },
      { paper: 'yolo', note: 'Object detection: finding many things in one image' },
      { paper: 'vit', note: 'Vision transformers: images as sequences of patches' },
    ],
  },
  {
    id: 'learn-ml',
    kind: 'learning',
    source: 'mock',
    title: { en: 'Your first machine learning papers', bn: 'আপনার প্রথম মেশিন লার্নিং পেপার' },
    summary: 'Short, readable classics on the models that still win on tables of data, plus the optimizer that trains neural networks.',
    domain: 'ml-fundamentals',
    difficulty: 'beginner',
    outcomes: ['Explain ensembles and why voting reduces errors', 'Compare bagging and boosting', 'Describe what a margin is', 'Know what an optimizer does'],
    steps: [
      { paper: 'randomforest', note: 'Ensembles: many trees voting' },
      { paper: 'xgboost', note: 'Boosting: each tree fixes the last one’s mistakes' },
      { paper: 'svm', note: 'Margins and kernels: a different way to separate classes' },
      { paper: 'adam', note: 'How models actually learn: adaptive gradient descent' },
    ],
  },
  {
    id: 'learn-dl',
    kind: 'learning',
    source: 'mock',
    title: { en: 'Training deep networks that actually work', bn: 'যে ডিপ নেটওয়ার্ক সত্যিই কাজ করে' },
    summary: 'The practical tricks every deep-learning engineer uses, in the order you meet them.',
    domain: 'deep-learning',
    difficulty: 'intermediate',
    outcomes: ['Recognise and fight overfitting', 'Explain normalisation layers', 'Choose an optimizer', 'Build intuition for skip connections and generative models'],
    steps: [
      { paper: 'dropout', note: 'Regularisation: stop memorising the training set' },
      { paper: 'batchnorm', note: 'Normalisation: stable, faster training' },
      { paper: 'adam', note: 'Optimizers: adaptive step sizes' },
      { paper: 'resnet', note: 'Depth: residual connections' },
      { paper: 'gan', note: 'Beyond classification: networks that generate' },
    ],
  },
  {
    id: 'learn-nlp',
    kind: 'learning',
    source: 'mock',
    title: { en: 'From words to transformers', bn: 'শব্দ থেকে ট্রান্সফর্মার' },
    summary: 'How computers went from treating words as symbols to understanding whole sentences.',
    domain: 'transformers',
    difficulty: 'intermediate',
    outcomes: ['Explain word embeddings', 'Describe attention in plain words', 'Draw a transformer block', 'Explain pre-training and fine-tuning'],
    steps: [
      { paper: 'word2vec', note: 'Words as vectors' },
      { paper: 'bahdanau', note: 'Attention: looking back at the right words' },
      { paper: 'attention', note: 'The transformer: attention only' },
      { paper: 'bert', note: 'Pre-training a reader of language' },
    ],
  },
  {
    id: 'learn-llm',
    kind: 'learning',
    source: 'mock',
    title: { en: 'How LLMs learned to follow you', bn: 'LLM যেভাবে আপনার কথা মানতে শিখল' },
    summary: 'From a giant text predictor to an assistant that reasons, follows instructions and looks things up.',
    domain: 'llms',
    difficulty: 'intermediate',
    outcomes: ['Explain in-context learning', 'Use chain-of-thought prompting', 'Describe RLHF', 'Know when to fine-tune and when to retrieve'],
    steps: [
      { paper: 'gpt3', note: 'Scale and few-shot prompting' },
      { paper: 'cot', note: 'Reasoning step by step' },
      { paper: 'instructgpt', note: 'Following instructions with human feedback' },
      { paper: 'lora', note: 'Cheap fine-tuning' },
      { paper: 'rag', note: 'Answering from documents' },
    ],
  },

  // ---------- Evolution trails ----------
  {
    id: 'evo-image',
    kind: 'evolution',
    source: 'mock',
    title: { en: 'Evolution of image classification', bn: 'ইমেজ ক্লাসিফিকেশনের বিবর্তন' },
    summary: 'Twenty-two years from reading postcodes to transformers that see.',
    domain: 'computer-vision',
    difficulty: 'beginner',
    outcomes: ['Place each milestone in time', 'Explain what each one changed', 'See why depth, data and compute mattered'],
    steps: [
      { paper: 'lenet', year: 1998, note: 'LeNet: a small CNN reads handwritten digits' },
      { paper: 'alexnet', year: 2012, note: 'AlexNet: GPUs, ReLU and dropout win ImageNet' },
      { paper: 'vgg', year: 2014, note: 'VGG: deeper, with tiny 3×3 filters' },
      { paper: 'resnet', year: 2015, note: 'ResNet: skip connections allow 152 layers' },
      { paper: 'vit', year: 2020, note: 'Vision Transformer: images as patches, no convolutions' },
    ],
  },
  {
    id: 'evo-language',
    kind: 'evolution',
    source: 'mock',
    title: { en: 'Evolution of language models', bn: 'ভাষা মডেলের বিবর্তন' },
    summary: 'How machines went from remembering a few words to holding a conversation.',
    domain: 'llms',
    difficulty: 'intermediate',
    outcomes: ['Trace the line from RNNs to chat assistants', 'Explain what attention replaced', 'See where scale and human feedback came in'],
    steps: [
      { paper: 'lstm', year: 1997, note: 'LSTM: memory that survives long sequences' },
      { paper: 'word2vec', year: 2013, note: 'Word2Vec: words become vectors' },
      { paper: 'bahdanau', year: 2014, note: 'Attention: align while translating' },
      { paper: 'attention', year: 2017, note: 'Transformer: attention is all you need' },
      { paper: 'bert', year: 2018, note: 'BERT: pre-train, then fine-tune' },
      { paper: 'gpt3', year: 2020, note: 'GPT-3: scale unlocks few-shot learning' },
      { paper: 'instructgpt', year: 2022, note: 'InstructGPT: tuned with human feedback' },
    ],
  },
  {
    id: 'evo-training',
    kind: 'evolution',
    source: 'mock',
    title: { en: 'How we learned to train deep networks', bn: 'ডিপ নেটওয়ার্ক ট্রেন করতে যেভাবে শিখলাম' },
    summary: 'The tricks that turned unstable experiments into reliable engineering.',
    domain: 'deep-learning',
    difficulty: 'intermediate',
    outcomes: ['Name the key training tricks', 'Explain the problem each one solved', 'Apply them in your own projects'],
    steps: [
      { paper: 'dropout', year: 2014, note: 'Dropout: regularise by switching neurons off' },
      { paper: 'adam', year: 2014, note: 'Adam: adaptive optimisation' },
      { paper: 'batchnorm', year: 2015, note: 'Batch norm: stable activations' },
      { paper: 'resnet', year: 2015, note: 'Residual learning: depth without collapse' },
      { paper: 'lora', year: 2021, note: 'LoRA: fine-tune giants cheaply' },
    ],
  },
];
