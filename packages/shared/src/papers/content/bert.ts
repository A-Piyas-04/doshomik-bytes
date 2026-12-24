import type { LibraryPaper } from '../types';

export const bert: LibraryPaper = {
  id: '9d9b8388-d9b7-47c0-b520-231c8b957bc1',
  key: 'bert',
  field: 'llms',
  title: 'BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding',
  authors: 'Jacob Devlin, Ming-Wei Chang, Kenton Lee, Kristina Toutanova',
  year: 2018,
  venue: 'NAACL 2019',
  published_on: '2018-10-11',
  paper_url: 'https://arxiv.org/abs/1810.04805',
  pdf_url: 'https://arxiv.org/pdf/1810.04805',
  code_url: 'https://github.com/google-research/bert',
  arxiv_id: '1810.04805',
  cards: {
    en: {
      key_idea: [
        'BERT pre-trains a Transformer encoder by hiding random words and predicting them from both sides, and by predicting whether two sentences follow each other. One extra output layer then fine-tunes it for each task.',
      ],
      problem: [
        'Earlier pre-trained language models read text in one direction only, which limits how well they understand a word in its full context.',
      ],
      research_gap: [
        'Pre-trained models such as OpenAI GPT read text left to right, and ELMo only joined two one-directional models. No fine-tuned model had deeply bidirectional pre-training, which hurts tasks like question answering that need context from both sides.',
      ],
      questions: [
        'Can a language model be pre-trained to use context from both sides of a word?',
        'Can one pre-trained model be fine-tuned for many tasks with little change?',
      ],
      contributions: [
        'Masked language modelling, which lets a Transformer encoder pre-train on context from both sides.',
        'Next sentence prediction, for tasks about pairs of sentences.',
        'One pre-trained model fine-tuned for many tasks with a single extra output layer.',
        'New best results on eleven NLP benchmarks, with ablations of each design choice.',
      ],
      method: [
        'Split text into WordPiece tokens and pack sentence pairs with [CLS] and [SEP] markers.',
        'Mask 15% of tokens and train the encoder to predict them.',
        'Also train it to predict whether sentence B follows sentence A.',
        'For each task, add one output layer and fine-tune all the weights.',
      ],
      data: [
        'BooksCorpus (800M words) and English Wikipedia (2,500M words) for pre-training; GLUE, SQuAD and SWAG for evaluation.',
      ],
      findings: [
        'New best results on eleven NLP tasks, including a GLUE score of 80.5 and SQuAD v1.1 test F1 of 93.2.',
      ],
      evaluation: [
        'Scores on GLUE, SQuAD v1.1 and v2.0, and SWAG, with ablations of the pre-training tasks and model size.',
      ],
      limitations: [
        'Pre-training is expensive. The [MASK] token never appears during fine-tuning. The encoder is not designed to generate text.',
      ],
      applications: [
        'Search engines ranking results by what a query means.',
        'Question answering, text classification and named-entity recognition.',
        'Domain models trained the same way, such as BioBERT and SciBERT.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 3,
      sections: ['key_idea', 'method'],
      caption: { en: 'Pre-training once, then fine-tuning the same model for each task.' },
      explanation: { en: 'Left: BERT learns from unlabelled text by filling in masked words (Mask LM) and guessing whether one sentence follows another (NSP). Right: the same weights are copied into each task, such as question answering, and trained a little more with that task\'s labels.' },
    },
    {
      label: 'Figure 2',
      page: 5,
      sections: ['method', 'data'],
      caption: { en: 'How a pair of sentences becomes BERT\'s input.' },
      explanation: { en: 'Each word piece\'s vector is the sum of three parts: which token it is, which sentence it belongs to (A or B), and where it sits. [CLS] starts every input and [SEP] closes each sentence.' },
    },
    {
      label: 'Table 1',
      page: 6,
      sections: ['findings'],
      caption: { en: 'Scores on the GLUE language-understanding tasks.' },
      explanation: { en: 'Each column is one task, with its training-set size beneath the name. BERT-Large has the best score on every task and lifts the average from 75.1 (OpenAI GPT) to 82.1.' },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['pre-training-and-fine-tuning', 'transformers', 'tokenisation'],
    applications: ['language', 'everyday'],
    headline: { en: 'Fill in the blanks, and a model learns to understand language', bn: 'শূন্যস্থান পূরণ করেই ভাষা বুঝতে শিখল মডেল' },
    simple: 'Hide some words and train a transformer to guess them from both sides. Then fine-tune it quickly for any task.',
    why: 'It made pre-train-then-fine-tune the standard and powers Google Search.',
    problem: 'Language models read in one direction only, missing context on the other side.',
    idea: 'Masked language modelling with a bidirectional transformer encoder.',
    method: ['Mask 15% of tokens and predict them', 'Also predict whether two sentences follow each other', 'Fine-tune with one extra layer per task'],
    findings: 'New records on eleven language-understanding benchmarks.',
    limitations: 'Not built to generate text; pre-training is costly.',
  },
  prerequisites: [
    { topic: 'Transformers', why: 'BERT is the encoder half of a Transformer.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Attention mechanism', why: 'Bidirectional context comes from self-attention.', lesson: 'What attention does' },
    { topic: 'Pre-training and fine-tuning', why: 'The two-stage recipe the paper made standard.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'Tokenisation', why: 'BERT reads WordPiece tokens.', lesson: 'What a token is' },
  ],
  cites: [
    { paper: 'attention', intent: 'supporting', influential: true },
    { paper: 'word2vec', intent: 'background' },
    { paper: 'adam', intent: 'supporting' },
  ],
};
