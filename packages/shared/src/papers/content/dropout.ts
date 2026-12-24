import type { LibraryPaper } from '../types';

export const dropout: LibraryPaper = {
  id: '65bca83a-af39-40fc-9d8a-4655d84a2b0a',
  key: 'dropout',
  field: 'deep-learning',
  title: 'Dropout: A Simple Way to Prevent Neural Networks from Overfitting',
  authors: 'Nitish Srivastava, Geoffrey Hinton, Alex Krizhevsky, Ilya Sutskever, Ruslan Salakhutdinov',
  year: 2014,
  venue: 'JMLR 2014',
  published_on: null,
  paper_url: 'https://jmlr.org/papers/v15/srivastava14a.html',
  pdf_url: 'https://jmlr.org/papers/volume15/srivastava14a/srivastava14a.pdf',
  code_url: null,
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'During training, each unit is dropped with some probability, so the network cannot rely on any single unit. At test time all units are used with their weights scaled down, which approximates averaging an exponential number of thinned networks.',
      ],
      problem: [
        'Large networks overfit small datasets, and averaging many separately trained networks is too slow to be practical.',
      ],
      research_gap: [
        'Averaging the predictions of many different networks reduces overfitting, but training and running many large networks is too expensive. Existing regularisers such as weight decay and early stopping helped less as networks grew.',
      ],
      questions: [
        'Can randomly switching off neurons during training stop large networks from overfitting?',
      ],
      contributions: [
        'Dropout: randomly removing units during training so they cannot co-adapt.',
        'A test-time rule that scales the weights, so one network approximates the average of exponentially many thinned networks.',
        'Evidence across vision, speech, text and computational biology that dropout improves generalisation.',
        'An analysis of its effect on learned features and sparsity, and its pairing with max-norm regularisation.',
      ],
      method: [
        'For each training case, keep each unit with probability p (often 0.5 for hidden units).',
        'Train the thinned network with backpropagation as usual.',
        'At test time, use the full network and multiply each unit\'s outgoing weights by p.',
        'Optionally combine it with a max-norm limit on the weights.',
      ],
      data: [
        'MNIST, SVHN, CIFAR-10 and CIFAR-100, ImageNet, TIMIT speech, Reuters news text and a gene-splicing dataset.',
      ],
      findings: [
        'Dropout lowered test error on vision, speech, text and biology tasks, and set new best results on several benchmarks of the time.',
      ],
      evaluation: [
        'Test error of the same architectures with and without dropout, and against other regularisers.',
      ],
      limitations: [
        'Training takes two to three times longer, because the gradients become noisier.',
      ],
      applications: [
        'Regularising fully connected and convolutional networks trained on limited data.',
        'Still used inside Transformers and large language models during training.',
        'Monte Carlo dropout: keeping dropout on at test time to estimate a model\'s uncertainty.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 2,
      sections: ['key_idea', 'method'],
      caption: { en: 'A full network (left) and the same network after dropout (right).' },
      explanation: { en: 'During training each unit is switched off at random (the crossed circles), so every step trains a different thinned network. No unit can rely on a particular partner, which stops units from co-adapting.' },
    },
    {
      label: 'Figure 2',
      page: 3,
      sections: ['method'],
      caption: { en: 'A unit at training time (left) and at test time (right).' },
      explanation: { en: 'In training the unit is present with probability p. At test time it is always present, but its outgoing weights are multiplied by p, so the expected input to the next layer stays the same. One network then stands in for the average of all the thinned ones.' },
    },
    {
      label: 'Table 2',
      page: 8,
      sections: ['findings'],
      caption: { en: 'Test error on MNIST for networks with and without dropout.' },
      explanation: { en: 'Plain networks reach about 1.6% error. Dropout brings this down to about 1.25%, and with max-norm constraints and larger networks to 0.95%. With pre-trained deep Boltzmann machines it reaches 0.79%.' },
    },
  ],
  editorial: {
    difficulty: 'beginner',
    topics: ['overfitting-and-regularisation', 'neural-networks'],
    applications: ['everyday'],
    classic: true,
    headline: { en: 'Why randomly switching off neurons makes AI smarter', bn: 'এলোমেলোভাবে নিউরন বন্ধ করলে AI কেন আরও বুদ্ধিমান হয়' },
    simple: 'During training, turn off random neurons each step. The network can’t rely on any single one, so it learns sturdier patterns.',
    why: 'A one-line trick that is still the simplest defence against overfitting.',
    problem: 'Big networks memorise their training data and fail on new data.',
    idea: 'Train many thinned networks at once by dropping units at random.',
    method: ['Drop each unit with probability p during training', 'Use the full network, scaled, at test time', 'Test on vision, speech and text benchmarks'],
    findings: 'Clear gains across tasks, including record results on several benchmarks.',
    limitations: 'Slower training; less useful in some modern architectures with normalisation.',
  },
  prerequisites: [
    { topic: 'Neural networks', why: 'Dropout switches off units inside a network, so know what a unit is.', lesson: 'But what is a neural network? (3Blue1Brown)' },
    { topic: 'Overfitting and regularisation', why: 'Overfitting is the problem this paper solves.', lesson: 'Overfitting, and how to spot it' },
  ],
  cites: [
    { paper: 'alexnet', intent: 'background' },
  ],
};
