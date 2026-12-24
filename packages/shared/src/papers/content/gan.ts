import type { LibraryPaper } from '../types';

export const gan: LibraryPaper = {
  id: '288293f9-5e38-400c-86f8-23c0076d1d3c',
  key: 'gan',
  field: 'deep-learning',
  title: 'Generative Adversarial Networks',
  authors: 'Ian J. Goodfellow, Jean Pouget-Abadie, Mehdi Mirza, Bing Xu, David Warde-Farley, Sherjil Ozair, Aaron Courville, Yoshua Bengio',
  year: 2014,
  venue: 'NeurIPS 2014',
  published_on: '2014-06-10',
  paper_url: 'https://arxiv.org/abs/1406.2661',
  pdf_url: 'https://arxiv.org/pdf/1406.2661',
  code_url: 'https://github.com/goodfeli/adversarial',
  arxiv_id: '1406.2661',
  cards: {
    en: {
      key_idea: [
        'Train two networks against each other: a generator that turns random noise into samples, and a discriminator that tries to tell those samples from real data. As each improves against the other, the generator learns to produce data that looks real.',
      ],
      problem: [
        'Deep networks were good at classifying data but poor at generating it. Generative models of the time needed intractable probability calculations or slow Markov chain sampling.',
      ],
      research_gap: [
        'Restricted Boltzmann machines, deep belief networks and similar models had to approximate partition functions or run Markov chains, which mixed poorly and scaled badly. There was no generative model that could be trained with plain backpropagation and sampled in one forward pass.',
      ],
      questions: [
        'Can a generative model be trained with only backpropagation, by making it compete with a classifier?',
        'At the end of that game, does the generator recover the true data distribution?',
      ],
      contributions: [
        'The adversarial framework: a minimax game between a generator and a discriminator.',
        'A proof that the game\'s global optimum is reached when the generator\'s distribution equals the data distribution.',
        'A training algorithm that alternates gradient steps on the two networks, with no Markov chains or inference.',
        'Samples on MNIST, faces and CIFAR-10 showing the idea works with ordinary multilayer networks.',
      ],
      method: [
        'Sample random noise and pass it through the generator G to get fake samples.',
        'Train the discriminator D for a step to output 1 for real samples and 0 for fake ones.',
        'Train G for a step to make D output 1 on its samples (in practice, maximising log D(G(z))).',
        'Alternate the two steps throughout training.',
        'Estimate how well the model fits with Parzen windows fitted to generated samples.',
      ],
      data: [
        'MNIST handwritten digits, the Toronto Face Database and CIFAR-10 images.',
      ],
      findings: [
        'The generator produced recognisable digits and faces, and its estimated log-likelihood was competitive with other generative models of the time (225 on MNIST, 2057 on the Toronto Face Database).',
      ],
      evaluation: [
        'Gaussian Parzen-window estimates of test log-likelihood, compared with deep belief networks and other models, plus visual inspection of samples.',
      ],
      limitations: [
        'Training is unstable: the two networks must stay balanced, and the generator can collapse to producing only a few kinds of sample. The model gives no explicit probability for a sample, and the Parzen-window estimate used to evaluate it is weak.',
      ],
      applications: [
        'Generating realistic images, faces and artwork.',
        'Image-to-image translation, super-resolution and data augmentation.',
        'The adversarial idea is reused in domain adaptation and in training robust models.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'How the generator\'s distribution moves towards the data distribution during training.' },
      explanation: {
        en: 'Four panels, left to right. The black dots are the real data, the green curve what the generator produces and the blue dashed curve the discriminator\'s output. Each round the discriminator learns where the fake samples are, and the generator moves them towards the real data, until the two match and the discriminator can only answer one half everywhere.',
      },
    },
    {
      label: 'Figure 2',
      page: null,
      sections: ['findings'],
      caption: { en: 'Samples from the trained generators on MNIST, faces and CIFAR-10.' },
      explanation: {
        en: 'Each grid shows generated samples; the right-most column shows the closest real training example to the sample beside it. They differ, which shows the generator is producing new samples rather than copying its training data.',
      },
    },
    {
      label: 'Figure 3',
      page: null,
      sections: ['findings', 'limitations'],
      caption: { en: 'Digits generated while moving in a straight line through the noise space.' },
      explanation: {
        en: 'Each row changes the input noise a little at a time, and the generated digit changes smoothly from one digit into another. The generator has learned a continuous space of digits, not a list of memorised images.',
      },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['generative-models', 'neural-networks'],
    applications: ['images'],
    classic: true,
    curious: true,
    headline: { en: 'Two networks play forger and detective until fakes look real', bn: 'জালিয়াত আর গোয়েন্দার খেলায় নকলও আসল দেখায়' },
    simple: 'One network makes fake images, another tries to spot them. Both improve until the fakes are convincing.',
    why: 'It opened the era of AI-generated images and inspired deepfake research.',
    problem: 'Generating realistic data needed intractable probability calculations.',
    idea: 'A two-player game: generator against discriminator.',
    method: ['Generator turns random noise into samples', 'Discriminator learns real from fake', 'Train both in turns until they balance'],
    findings: 'Produced competitive samples on digits, faces and small images.',
    limitations: 'Unstable training and mode collapse (making only a few kinds of output).',
  },
  prerequisites: [
    { topic: 'Neural networks', why: 'Both players are ordinary neural networks.', lesson: 'But what is a neural network? (3Blue1Brown)' },
    { topic: 'Backpropagation', why: 'The generator learns from gradients passed back through the discriminator.', lesson: 'How backpropagation works' },
  ],
  cites: [
    { paper: 'alexnet', intent: 'background' },
  ],
};
