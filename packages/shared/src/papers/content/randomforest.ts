import type { LibraryPaper } from '../types';

export const randomforest: LibraryPaper = {
  id: '39d6d0bd-e220-4fc2-912a-a8c17789ad91',
  key: 'randomforest',
  field: 'ml-fundamentals',
  title: 'Random Forests',
  authors: 'Leo Breiman',
  year: 2001,
  venue: 'Machine Learning 2001',
  published_on: null,
  paper_url: 'https://doi.org/10.1023/A:1010933404324',
  pdf_url: 'https://www.stat.berkeley.edu/~breiman/randomforest2001.pdf',
  code_url: null,
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'Grow many decision trees, each on a bootstrap sample of the data and each choosing its splits from a small random subset of the features, then let them vote. The randomness keeps the trees different, so their errors cancel out.',
      ],
      problem: [
        'A single decision tree is easy to train and understand, but it is unstable: a small change in the data can change the whole tree, and its accuracy is often poor.',
      ],
      research_gap: [
        'Bagging and boosting already combined many trees and helped, but boosting could be hurt by noisy labels and there was no theory explaining when random tree ensembles work. Breiman set out to give such ensembles a theory and a simple, robust recipe.',
      ],
      questions: [
        'Does adding more random trees ever make the forest overfit?',
        'What makes a forest accurate, and can the forest estimate its own error without a test set?',
      ],
      contributions: [
        'Random forests: bagging combined with a random choice of features at every split.',
        'A proof that the forest\'s error converges as trees are added, so more trees do not cause overfitting.',
        'A bound showing that the error depends on how strong each tree is and how correlated the trees are.',
        'Out-of-bag estimates of error, strength and correlation, computed from the samples each tree did not see.',
        'Measures of variable importance, found by randomly permuting one feature and watching the error rise.',
      ],
      method: [
        'Draw a bootstrap sample of the training set for each tree.',
        'At each node, pick a small random subset of the features and choose the best split among them only.',
        'Grow each tree to full size without pruning.',
        'Classify a new example by majority vote of all the trees.',
        'Use the examples left out of each bootstrap sample to estimate the forest\'s error.',
      ],
      data: [
        'About twenty benchmark datasets, most from the UCI repository (such as breast cancer, diabetes, sonar, glass, letters and satellite images), plus synthetic datasets such as waveform and twonorm.',
      ],
      findings: [
        'Random forests were as accurate as AdaBoost on most datasets, and sometimes better, while being faster. With 5% of the labels deliberately corrupted they were far more robust than AdaBoost.',
      ],
      evaluation: [
        'Test-set error on each dataset, compared with AdaBoost and with a single tree, with and without added label noise.',
      ],
      limitations: [
        'A forest of hundreds of trees is much harder to interpret than one tree. The theory gives a bound, not an exact error, and the method was tested on small and medium tabular datasets.',
      ],
      applications: [
        'A strong default model for tabular data in medicine, finance and ecology.',
        'Ranking which features matter most through variable importance.',
        'Detecting fraud and predicting customer churn.',
      ],
    },
  },
  figures: [
    {
      label: 'Table 1',
      page: null,
      sections: ['data'],
      caption: { en: 'A summary of the datasets used.' },
      explanation: {
        en: 'For each dataset the table gives the number of training examples, test examples, input features and classes. They range from small medical datasets with a few hundred rows to the larger letters and satellite-image sets.',
      },
    },
    {
      label: 'Table 2',
      page: null,
      sections: ['findings'],
      caption: { en: 'Test-set error of AdaBoost and random forests on each dataset.' },
      explanation: {
        en: 'Each row is a dataset and each column a method: AdaBoost, a forest choosing among a few random features, a forest using one random feature per split, and a single tree. Lower is better. The forests match or beat AdaBoost on most rows, and even one random feature per split works surprisingly well.',
      },
    },
  ],
  editorial: {
    difficulty: 'beginner',
    topics: ['random-forests', 'decision-trees'],
    applications: ['health', 'everyday'],
    classic: true,
    headline: { en: 'Why a crowd of weak guessers beats one expert', bn: 'একজন বিশেষজ্ঞের চেয়ে অনেক সাধারণ অনুমানকারী কেন ভালো' },
    simple: 'Grow many decision trees, each on a random slice of the data and features, then let them vote.',
    why: 'Still one of the best tools for tables of data in health, finance and science.',
    problem: 'A single decision tree overfits and changes wildly with small data changes.',
    idea: 'Average many de-correlated trees built with random sampling.',
    method: ['Bootstrap-sample the training data for each tree', 'Pick a random subset of features at each split', 'Combine the trees by majority vote'],
    findings: 'Accurate, resistant to overfitting, and gives feature importance for free.',
    limitations: 'Hard to interpret as a whole; large forests are slow to predict.',
  },
  prerequisites: [
    { topic: 'Overfitting and regularisation', why: 'A single tree overfits; the forest is the cure.', lesson: 'Overfitting, and how to spot it' },
  ],
  cites: [],
};
