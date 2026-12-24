import type { LibraryPaper } from '../types';

export const alexnet: LibraryPaper = {
  id: '98a3c57b-1fa7-46e3-ac82-4d3ecb42e415',
  key: 'alexnet',
  field: 'computer-vision',
  title: 'ImageNet Classification with Deep Convolutional Neural Networks',
  authors: 'Alex Krizhevsky, Ilya Sutskever, Geoffrey E. Hinton',
  year: 2012,
  venue: 'NeurIPS 2012',
  published_on: null,
  paper_url: 'https://papers.nips.cc/paper/2012/hash/c399862d3b9d6b76c8436e924a68c45b-Abstract.html',
  pdf_url: 'https://papers.nips.cc/paper/2012/file/c399862d3b9d6b76c8436e924a68c45b-Paper.pdf',
  code_url: 'https://code.google.com/archive/p/cuda-convnet/',
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'Train a much larger and deeper convolutional network than anyone had before, on 1.2 million labelled photos, and make that possible with fast ReLU units, dropout and training on two GPUs.',
      ],
      problem: [
        'Recognising objects in real photographs, across 1,000 categories, was far beyond what small datasets and hand-designed features could handle. The best systems on ImageNet had stalled at about 26% top-5 error.',
      ],
      research_gap: [
        'Convolutional networks worked well on small images such as digits, but they had not been shown to scale to large, high-resolution photo collections. Training such a big network was thought too slow, and too likely to overfit.',
      ],
      questions: [
        'Can a large, deep convolutional network trained only with supervised learning win on a dataset as hard as ImageNet?',
        'Which design choices make a network of this size trainable without overfitting?',
      ],
      contributions: [
        'One of the largest convolutional networks of its time: 60 million parameters in five convolutional and three fully connected layers.',
        'A fast GPU implementation of 2-D convolution, released publicly, with the network split across two GPUs.',
        'ReLU activations instead of tanh, which made training several times faster.',
        'Dropout and data augmentation to keep a network this large from overfitting.',
        'A clear win in the ILSVRC-2012 competition, which started the deep learning boom in vision.',
      ],
      method: [
        'Resize images to 256×256 and take random 224×224 crops and horizontal flips as training inputs.',
        'Pass them through five convolutional layers, some followed by max pooling, and three fully connected layers ending in a 1,000-way softmax.',
        'Use ReLU after every layer, and local response normalisation after the first two.',
        'Apply dropout with probability 0.5 in the first two fully connected layers.',
        'Train with stochastic gradient descent and momentum for about a week on two GTX 580 GPUs.',
      ],
      data: [
        'ImageNet ILSVRC-2010 and ILSVRC-2012: about 1.2 million training images, 50,000 validation and 150,000 test images in 1,000 categories.',
      ],
      findings: [
        'On ILSVRC-2010 the network reached 37.5% top-1 and 17.0% top-5 error, far better than earlier results. In ILSVRC-2012 an ensemble reached 15.3% top-5 error, against 26.2% for the second-best entry.',
      ],
      evaluation: [
        'Top-1 and top-5 error rates on the ImageNet competition test sets, compared with the best previous methods and other entries.',
      ],
      limitations: [
        'The network needed huge labelled datasets and days of GPU time, and many of its choices were tuned by hand. Later networks such as VGG and ResNet were deeper, simpler and more accurate, and found that local response normalisation adds little.',
      ],
      applications: [
        'The starting point of modern image classification, detection and segmentation.',
        'Showed that GPUs make deep learning practical, which shaped how all large models are trained.',
        'Features from networks like it are reused for many vision tasks through transfer learning.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 2',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'The architecture of the network, split between two GPUs.' },
      explanation: {
        en: 'The network is drawn as two parallel streams: one GPU runs the top half of each layer and the other the bottom half, and they exchange results only at certain layers. Five convolutional layers shrink the image while adding feature maps, then three fully connected layers produce the 1,000 class scores.',
      },
    },
    {
      label: 'Figure 1',
      page: null,
      sections: ['method'],
      caption: { en: 'Training with ReLUs (solid line) against tanh units (dashed line) on CIFAR-10.' },
      explanation: {
        en: 'The curves show training error falling over epochs. The network with ReLUs reaches 25% training error about six times faster than the same network with tanh units, which is why ReLUs made such a large network practical to train.',
      },
    },
    {
      label: 'Figure 4',
      page: null,
      sections: ['findings'],
      caption: { en: 'Test images with the network\'s top-5 predictions, and images whose features are closest to them.' },
      explanation: {
        en: 'On the left, each test image is shown with the five labels the network ranked highest; most mistakes are reasonable, such as confusing similar breeds. On the right, the training images closest to a test image in the network\'s last layer show the same kind of object in very different poses, so the network has learned more than pixel similarity.',
      },
    },
  ],
  editorial: {
    difficulty: 'beginner',
    topics: ['convolutional-neural-networks', 'overfitting-and-regularisation'],
    applications: ['images'],
    classic: true,
    curious: true,
    headline: { en: 'The night two GPUs changed AI forever', bn: 'যে রাতে দুটি GPU চিরতরে AI বদলে দিল' },
    simple: 'A much bigger CNN, trained on two gaming graphics cards, recognised 1,000 kinds of objects far better than anything before it.',
    why: 'Its ImageNet win in 2012 started the deep-learning boom that led to today’s AI.',
    problem: 'Recognising objects in real photos at scale; older methods had stalled around 26% top-5 error.',
    idea: 'Go deep and big, and make it trainable with ReLU activations, dropout and GPU training.',
    method: ['Eight learned layers: five convolutional, three fully connected', 'ReLU activations for fast training; dropout against overfitting', 'Data augmentation and training split across two GPUs'],
    findings: '15.3% top-5 error on ImageNet 2012, against 26.2% for the runner-up.',
    limitations: 'Huge for its time, hand-tuned, and later beaten by deeper and simpler designs.',
  },
  prerequisites: [
    { topic: 'Convolutional neural networks', why: 'AlexNet is a much bigger CNN.', lesson: 'Convolutions by hand' },
    { topic: 'Overfitting and regularisation', why: 'Dropout and augmentation keep its 60 million weights from overfitting.', lesson: 'Overfitting, and how to spot it' },
  ],
  cites: [
    { paper: 'lenet', intent: 'supporting', influential: true },
  ],
};
