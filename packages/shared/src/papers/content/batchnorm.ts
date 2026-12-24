import type { LibraryPaper } from '../types';

export const batchnorm: LibraryPaper = {
  id: 'a2887f71-2151-4295-8aee-fc6d35c293fa',
  key: 'batchnorm',
  field: 'deep-learning',
  title: 'Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift',
  authors: 'Sergey Ioffe, Christian Szegedy',
  year: 2015,
  venue: 'ICML 2015',
  published_on: '2015-02-11',
  paper_url: 'https://arxiv.org/abs/1502.03167',
  pdf_url: 'https://arxiv.org/pdf/1502.03167',
  code_url: null,
  arxiv_id: '1502.03167',
  cards: {
    en: {
      key_idea: [
        'Normalise the inputs of each layer, using the mean and variance of the current mini-batch, then let the network rescale and shift them with two learned parameters. Training becomes faster and much less sensitive to the learning rate and initialisation.',
      ],
      problem: [
        'Deep networks trained slowly: they needed small learning rates and careful initialisation, and saturating activations such as sigmoids easily got stuck.',
      ],
      research_gap: [
        'Whitening the network\'s inputs was known to speed up training, but nothing did the same for the inputs of every inner layer, whose distribution keeps changing as earlier layers learn. Doing it outside the gradient step did not work, because the optimiser would undo the normalisation.',
      ],
      questions: [
        'Can normalising each layer\'s inputs inside the network make deep networks train faster?',
        'Does that normalisation also allow higher learning rates and act as a regulariser?',
      ],
      contributions: [
        'Batch normalisation: a layer that standardises activations with mini-batch statistics and then applies a learned scale and shift.',
        'A way to backpropagate through the normalisation, so it is part of the model rather than a separate step.',
        'An inference rule that uses population statistics, so the trained network gives one fixed output per input.',
        'Batch-normalised Inception networks that matched the original accuracy in 14 times fewer training steps and set a new ImageNet record as an ensemble.',
      ],
      method: [
        'For each feature in a mini-batch, compute its mean and variance.',
        'Subtract the mean and divide by the standard deviation (plus a small constant).',
        'Multiply by a learned scale γ and add a learned shift β, so the layer can still represent the identity.',
        'Insert this transform before the non-linearity of each layer and train everything with backpropagation.',
        'At test time, replace the batch statistics with running averages collected during training.',
      ],
      data: [
        'MNIST for a small fully connected network, and ImageNet (ILSVRC-2012) for Inception networks with and without batch normalisation.',
      ],
      findings: [
        'With batch normalisation, Inception reached its original accuracy in 14 times fewer steps, and trained even with sigmoid units. An ensemble of batch-normalised networks reached 4.9% top-5 validation error on ImageNet.',
      ],
      evaluation: [
        'Validation accuracy against training steps for each variant, and top-5 error of the ensemble compared with the best published results.',
      ],
      limitations: [
        'It depends on mini-batch statistics, so very small batches make it noisy, and it behaves differently in training and testing. It is awkward to apply to recurrent networks, and later work questioned whether reducing "internal covariate shift" is really why it helps.',
      ],
      applications: [
        'A standard layer in convolutional networks such as ResNet.',
        'Lets practitioners use higher learning rates and train deep models faster.',
        'Inspired layer normalisation and group normalisation, used in Transformers and small-batch training.',
      ],
    },
  },
  figures: [
    {
      label: 'Algorithm 1',
      page: null,
      sections: ['method'],
      caption: { en: 'The batch normalising transform, applied to one activation over a mini-batch.' },
      explanation: {
        en: 'Four lines: compute the mini-batch mean, compute the mini-batch variance, normalise each value with them, then scale by γ and shift by β. The last step matters: it lets the network undo the normalisation if that is what works best.',
      },
    },
    {
      label: 'Figure 1',
      page: null,
      sections: ['problem', 'findings'],
      caption: { en: 'A small network on MNIST trained with and without batch normalisation.' },
      explanation: {
        en: 'Left: test accuracy rises faster and higher with batch normalisation. Right: the distribution of one sigmoid\'s input over training, shown by its 15th, 50th and 85th percentiles. Without batch normalisation it drifts a lot; with it, it stays stable, which is the effect the paper set out to achieve.',
      },
    },
    {
      label: 'Figure 2',
      page: null,
      sections: ['findings'],
      caption: { en: 'ImageNet validation accuracy of Inception and its batch-normalised variants against training steps.' },
      explanation: {
        en: 'Each curve is one network. The batch-normalised versions, especially those with a higher learning rate, climb to the original Inception\'s final accuracy in a small fraction of the steps, and go past it.',
      },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['normalisation', 'neural-networks'],
    applications: ['everyday'],
    classic: true,
    headline: { en: 'The fix that made training deep networks 14× faster', bn: 'যে কৌশলে ডিপ নেটওয়ার্কের ট্রেনিং 14 গুণ দ্রুত হলো' },
    simple: 'Re-centre and re-scale each layer’s inputs for every mini-batch. Training becomes faster and less fragile.',
    why: 'Normalisation layers are in nearly every modern network.',
    problem: 'Layer inputs keep shifting during training, so learning rates had to stay tiny.',
    idea: 'Normalise activations per mini-batch, then let the network learn a scale and shift.',
    method: ['Compute mean and variance over each mini-batch', 'Normalise, then apply learned γ and β', 'Measure training speed on ImageNet'],
    findings: 'Reached the same accuracy in 14 times fewer steps and beat the previous best.',
    limitations: 'Behaves badly with very small batches; the original explanation is disputed.',
  },
  prerequisites: [
    { topic: 'Neural networks', why: 'It normalises the inputs of each layer.', lesson: 'Neural networks as stacked functions' },
    { topic: 'Gradient descent', why: 'Its point is faster, steadier gradient descent.', lesson: 'Gradient descent in one minute' },
  ],
  cites: [
    { paper: 'dropout', intent: 'background' },
  ],
};
