import type { LibraryPaper } from '../types';

export const xgboost: LibraryPaper = {
  id: 'a32d9eaf-5013-4ad9-b506-dd24ef7a4dd8',
  key: 'xgboost',
  field: 'ml-fundamentals',
  title: 'XGBoost: A Scalable Tree Boosting System',
  authors: 'Tianqi Chen, Carlos Guestrin',
  year: 2016,
  venue: 'KDD 2016',
  published_on: '2016-03-09',
  paper_url: 'https://arxiv.org/abs/1603.02754',
  pdf_url: 'https://arxiv.org/pdf/1603.02754',
  code_url: 'https://github.com/dmlc/xgboost',
  arxiv_id: '1603.02754',
  cards: {
    en: {
      key_idea: [
        'Build an ensemble of trees one at a time, each fitting what the previous ones got wrong, with a regularised objective and a second-order approximation of the loss. Then engineer every part of the system, from missing values to memory access, so it scales to billions of examples.',
      ],
      problem: [
        'Gradient tree boosting gave excellent results on tabular data, but existing implementations were slow, ran out of memory on large datasets and handled sparse or missing data poorly.',
      ],
      research_gap: [
        'Earlier boosting libraries used exact split finding that does not fit in memory, ignored sparsity, and did not use the computer\'s caches, disk or many machines well. No single system combined a sound regularised objective with all of these.',
      ],
      questions: [
        'How can tree boosting scale to billions of examples on few machines?',
        'How should a tree split when values are missing or the data is sparse?',
      ],
      contributions: [
        'A regularised learning objective for tree boosting that penalises the number of leaves and the size of leaf weights.',
        'A sparsity-aware split algorithm that learns a default direction for missing values.',
        'A weighted quantile sketch that proposes good candidate splits on very large data.',
        'Cache-aware access, compressed column blocks and sharding, for fast in-memory and out-of-core training.',
        'An open-source system used in most winning solutions of machine learning competitions at the time.',
      ],
      method: [
        'Add trees one at a time; each new tree fits the gradients and second-order gradients of the loss on the current predictions.',
        'Score a candidate tree structure with a closed-form formula from those gradients and the regularisation terms.',
        'Grow each tree greedily, choosing the split with the largest gain from exact or sketched candidate splits.',
        'Send examples with missing values down a default branch learned from the data.',
        'Store data in sorted column blocks, prefetch it into cache and compress or shard it on disk when it does not fit in memory.',
      ],
      data: [
        'Allstate insurance claims (10 million rows), Higgs boson physics events (10 million), the Yahoo! learning-to-rank challenge and Criteo click logs (1.7 billion rows).',
      ],
      findings: [
        'Of 29 winning solutions on Kaggle in 2015, 17 used XGBoost. The sparsity-aware algorithm was over 50 times faster than a naive one, the exact greedy algorithm was more than ten times faster than scikit-learn, and the system trained on 1.7 billion examples on a small cluster.',
      ],
      evaluation: [
        'Training time and accuracy against scikit-learn, R\'s gbm and distributed systems such as Spark MLlib and H2O, on one machine, out of core and on clusters.',
      ],
      limitations: [
        'Trees still need hand-made features and do not learn from raw images, audio or text the way neural networks do. The model has many hyperparameters to tune, and a large ensemble is hard to interpret.',
      ],
      applications: [
        'Winning many tabular machine learning competitions.',
        'Credit scoring, click-through prediction and ranking in industry.',
        'A fast, strong baseline before trying deep learning on structured data.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea'],
      caption: { en: 'A tree ensemble model predicting whether someone likes computer games.' },
      explanation: {
        en: 'Two small trees each give every person a score: one splits on age and gender, the other on daily computer use. A person\'s final prediction is the sum of the scores from both trees, which is how every boosted tree ensemble predicts.',
      },
    },
    {
      label: 'Figure 4',
      page: null,
      sections: ['method'],
      caption: { en: 'A tree with default directions for missing values.' },
      explanation: {
        en: 'Each split has one branch marked as the default. An example whose feature is missing goes down that branch, and which branch is the default was learned from the training data, so missing values need no special filling in.',
      },
    },
    {
      label: 'Figure 5',
      page: null,
      sections: ['findings'],
      caption: { en: 'The effect of the sparsity-aware algorithm on Allstate data.' },
      explanation: {
        en: 'Time per tree against the number of threads, for the basic algorithm and the sparsity-aware one. The data is sparse because of one-hot encoding, and visiting only the present values makes the sparsity-aware version more than 50 times faster.',
      },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['decision-trees', 'model-evaluation'],
    applications: ['everyday'],
    headline: { en: 'The secret weapon behind most Kaggle wins', bn: 'Kaggle জয়ের গোপন অস্ত্র' },
    simple: 'Build trees one after another, each fixing the mistakes of the ones before, and make it fast on big data.',
    why: 'It dominates real-world prediction on tabular data.',
    problem: 'Gradient boosting was accurate but slow and memory-hungry at scale.',
    idea: 'Regularised boosting plus systems engineering: sparse-aware splits and cache-friendly blocks.',
    method: ['Add trees that fit the gradient of the loss', 'Penalise complex trees', 'Parallelise split finding across cores and machines'],
    findings: 'Ten times faster than existing tools; used in most winning Kaggle solutions of 2015.',
    limitations: 'Many hyperparameters; not suited to images or raw text.',
  },
  prerequisites: [
    { topic: 'Gradient descent', why: 'Each new tree follows the gradient of the loss.', lesson: 'Gradient descent in one minute' },
    { topic: 'Overfitting and regularisation', why: 'Its objective adds a penalty that keeps trees small.', quiz: 'Overfitting check' },
  ],
  cites: [
    { paper: 'randomforest', intent: 'background' },
  ],
};
