import type { LibraryPaper } from '../types';

export const lenet: LibraryPaper = {
  id: '9ee709a7-d198-40bd-8305-aed403fd9f71',
  key: 'lenet',
  field: 'computer-vision',
  title: 'Gradient-Based Learning Applied to Document Recognition',
  authors: 'Yann LeCun, Léon Bottou, Yoshua Bengio, Patrick Haffner',
  year: 1998,
  venue: 'Proceedings of the IEEE 1998',
  published_on: null,
  paper_url: 'https://doi.org/10.1109/5.726791',
  pdf_url: 'http://yann.lecun.com/exdb/publis/pdf/lecun-98.pdf',
  code_url: null,
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'Instead of hand-designing features, let a network learn them: small filters with shared weights slide over the image (convolution), pooling layers shrink the result, and the whole system is trained end to end with gradient descent.',
      ],
      problem: [
        'Reading handwritten characters needed a hand-built feature extractor for every new task. Those features were slow to design, brittle when writing styles changed, and limited how accurate the classifier after them could be.',
      ],
      research_gap: [
        'Fully connected networks could learn from raw pixels, but they had too many weights, ignored the 2-D layout of an image and were not robust to small shifts and distortions. There was also no way to train a whole document reader, from segmentation to recognition, as one system.',
      ],
      questions: [
        'Can a network learn its own features straight from pixels and beat hand-designed ones?',
        'Can a complete document-reading system be trained end to end with gradients?',
      ],
      contributions: [
        'LeNet-5: a convolutional network of convolution, subsampling and fully connected layers that learns features from raw pixels.',
        'MNIST: a cleaned database of 70,000 handwritten digits that became the standard benchmark for years.',
        'A comparison of many classifiers on MNIST, from linear models and k-nearest neighbours to support vector machines and convolutional networks.',
        'Graph Transformer Networks: a way to train multi-module systems such as segmentation plus recognition globally with gradients.',
        'A cheque-reading system built on these ideas and deployed commercially.',
      ],
      method: [
        'Normalise each digit image to 32×32 pixels.',
        'Apply learned 5×5 convolution filters with shared weights to find local strokes and edges.',
        'Subsample (pool) the feature maps to make the features tolerant to small shifts.',
        'Repeat convolution and subsampling, then classify with fully connected layers.',
        'Train every layer together with backpropagation on the labelled examples.',
      ],
      data: [
        'MNIST: 60,000 training and 10,000 test images of handwritten digits, built from NIST Special Databases 1 and 3. The cheque reader was also tested on real bank cheques.',
      ],
      findings: [
        'LeNet-5 reached 0.95% test error on MNIST, and 0.8% when trained on artificially distorted digits, beating the hand-engineered and classical methods compared. The cheque-reading system based on it read several million cheques a day.',
      ],
      evaluation: [
        'Test-set error on MNIST for each method, with training time, memory and speed of recognition compared as well.',
      ],
      limitations: [
        'The networks were small and worked on small grey-scale images. Scaling the idea to large colour photos had to wait for much more data and faster hardware.',
      ],
      applications: [
        'Reading postcodes, bank cheques and handwritten forms.',
        'The template for every convolutional network used in vision since.',
        'MNIST is still the first dataset many people train a model on.',
      ],
    },
  },
  figures: [
    {
      label: 'Fig. 2',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'The architecture of LeNet-5, a convolutional network for recognising digits.' },
      explanation: {
        en: 'Read it left to right. A 32×32 image goes through a convolution layer (6 feature maps), a subsampling layer, another convolution layer (16 maps) and another subsampling layer, then three fully connected layers end in 10 outputs, one per digit. Each feature map is one learned filter slid over the whole image.',
      },
    },
    {
      label: 'Fig. 4',
      page: null,
      sections: ['data'],
      caption: { en: 'Examples of digits from the MNIST test set.' },
      explanation: {
        en: 'The digits vary a lot in thickness, slant and style, because they were written by many different people. Each was size-normalised and centred, which is why the whole set can be fed to a network of one fixed input size.',
      },
    },
    {
      label: 'Fig. 9',
      page: null,
      sections: ['findings'],
      caption: { en: 'Test error rates of the classifiers compared on MNIST.' },
      explanation: {
        en: 'Each bar is one method; shorter is better. Linear classifiers sit near 8–12% error, k-nearest neighbours and support vector machines near 1%, and the convolutional networks (LeNet-1, LeNet-4, LeNet-5 and the boosted LeNet-4) are among the lowest, below 1%.',
      },
    },
  ],
  editorial: {
    difficulty: 'beginner',
    topics: ['convolutional-neural-networks', 'backpropagation'],
    applications: ['images', 'everyday'],
    classic: true,
    headline: { en: 'The tiny network that taught computers to read handwriting', bn: 'যে ছোট্ট নেটওয়ার্ক কম্পিউটারকে হাতের লেখা পড়তে শেখাল' },
    simple: 'A small network looks at an image through little sliding windows, learns which strokes matter, and reads handwritten digits on bank cheques.',
    why: 'It is the blueprint of every image model since: convolution, pooling and learning from examples instead of hand-written rules.',
    problem: 'Hand-designed features for reading characters were brittle and slow to build for each new task.',
    idea: 'Let the network learn its own features with shared filters that slide across the image (convolution).',
    method: ['Stack convolution and pooling layers to build features from strokes to shapes', 'Train the whole network end to end with backpropagation', 'Read digits from the US postal and cheque datasets'],
    findings: 'LeNet-5 beat hand-engineered systems on MNIST and was deployed to read millions of cheques a day.',
    limitations: 'Small, grey-scale images only; computers of the time could not scale it to photos.',
  },
  prerequisites: [
    { topic: 'Convolutional neural networks', why: 'This is the paper that made them work.', lesson: 'Convolutions by hand' },
    { topic: 'Backpropagation', why: 'Every layer is trained end to end with it.', lesson: 'How backpropagation works' },
  ],
  cites: [],
};
