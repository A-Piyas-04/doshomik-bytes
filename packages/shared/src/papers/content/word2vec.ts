import type { LibraryPaper } from '../types';

export const word2vec: LibraryPaper = {
  id: '24adedba-8313-40a7-a478-938bafaa7d85',
  key: 'word2vec',
  field: 'llms',
  title: 'Efficient Estimation of Word Representations in Vector Space',
  authors: 'Tomas Mikolov, Kai Chen, Greg Corrado, Jeffrey Dean',
  year: 2013,
  venue: 'ICLR 2013 (workshop)',
  published_on: '2013-01-16',
  paper_url: 'https://arxiv.org/abs/1301.3781',
  pdf_url: 'https://arxiv.org/pdf/1301.3781',
  code_url: 'https://code.google.com/archive/p/word2vec/',
  arxiv_id: '1301.3781',
  cards: {
    en: {
      key_idea: [
        'Two shallow models, CBOW (predict a word from its neighbours) and Skip-gram (predict the neighbours from a word), learn word vectors much faster than earlier neural language models. The vectors capture relationships such as king − man + woman ≈ queen.',
      ],
      problem: [
        'Neural language models gave good word vectors but took weeks to train, so they could not use the billions of words available.',
      ],
      research_gap: [
        'Neural network language models learned useful word vectors, but their hidden layers made training too slow to use more than a few hundred million words. There was no cheap way to learn vectors from the billions of words available.',
      ],
      questions: [
        'Can high-quality word vectors be learned cheaply from billions of words?',
        'Do simple models capture syntactic and semantic relationships between words?',
      ],
      contributions: [
        'Two log-linear architectures, CBOW and Skip-gram, without the slow hidden layer.',
        'Word vectors trained on billions of words in under a day.',
        'A semantic and syntactic word-analogy test set for measuring vector quality.',
        'Evidence that simple vector arithmetic captures relationships between words.',
      ],
      method: [
        'Slide a window over the text.',
        'CBOW: combine the context word vectors and predict the centre word.',
        'Skip-gram: use the centre word to predict each context word.',
        'Use hierarchical softmax to keep training cheap on a large vocabulary.',
        'Test the vectors on analogy questions using vector arithmetic.',
      ],
      data: [
        'A Google News corpus of about 6 billion tokens, and a word-analogy test set built by the authors.',
      ],
      findings: [
        'The models trained in hours rather than weeks and beat earlier neural models on the analogy test. Skip-gram did best on semantic questions.',
      ],
      evaluation: [
        'Accuracy on semantic and syntactic analogy questions, plus training time.',
      ],
      limitations: [
        'One vector per word, so different meanings of a word are merged. Word order is ignored beyond the window.',
      ],
      applications: [
        'Word features for search, recommendation and text classification.',
        'Pre-trained embeddings that started many NLP models before Transformers.',
        'The same idea reused for products, songs and graph nodes (item2vec, node2vec).',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 5,
      sections: ['key_idea', 'method'],
      caption: { en: 'The two models: CBOW and Skip-gram.' },
      explanation: { en: 'CBOW sums the vectors of the surrounding words to predict the word in the middle. Skip-gram does the reverse: from the middle word it predicts each word around it. Neither has a hidden layer, which is why they train so fast.' },
    },
    {
      label: 'Table 1',
      page: 6,
      sections: ['data'],
      caption: { en: 'Examples from the word-analogy test set.' },
      explanation: { en: 'Each row is a type of relationship with two example pairs. A question asks: Athens is to Greece as Oslo is to what? The model answers with the word whose vector is nearest to Greece - Athens + Oslo.' },
    },
    {
      label: 'Table 3',
      page: 7,
      sections: ['findings'],
      caption: { en: 'The four architectures compared on the same data.' },
      explanation: { en: 'Skip-gram is best on semantic questions (55%) and CBOW on syntactic ones (64%), both well ahead of the older recurrent and feed-forward language models trained the same way.' },
    },
  ],
  editorial: {
    difficulty: 'beginner',
    topics: ['word-embeddings'],
    applications: ['language', 'everyday'],
    classic: true,
    curious: true,
    headline: { en: 'King − man + woman = queen: when words became numbers', bn: 'রাজা − পুরুষ + নারী = রানি: যখন শব্দ হলো সংখ্যা' },
    simple: 'Predict a word from its neighbours, and each word gets a list of numbers where similar words sit close together.',
    why: 'Word vectors are the ancestor of the embeddings inside every LLM.',
    problem: 'Computers treated words as unrelated symbols with no notion of meaning.',
    idea: 'Learn dense vectors with very simple, fast models on billions of words.',
    method: ['CBOW: predict a word from its context', 'Skip-gram: predict the context from a word', 'Test with analogy questions'],
    findings: 'Vectors capture meaning and analogies, trained in hours instead of weeks.',
    limitations: 'One vector per word, so “bank” (river) and “bank” (money) are mixed.',
  },
  prerequisites: [
    { topic: 'Word embeddings', why: 'The paper is a fast way to learn them.', lesson: 'Word vectors and analogies' },
    { topic: 'Neural networks', why: 'CBOW and Skip-gram are tiny neural networks.', lesson: 'But what is a neural network? (3Blue1Brown)' },
  ],
  cites: [],
};
