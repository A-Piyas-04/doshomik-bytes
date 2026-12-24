import type { LibraryPaper } from '../types';

export const adam: LibraryPaper = {
  id: 'e439f46e-470d-4e19-a389-7d6551de70a7',
  key: 'adam',
  field: 'ml-fundamentals',
  title: 'Adam: A Method for Stochastic Optimization',
  authors: 'Diederik P. Kingma, Jimmy Ba',
  year: 2014,
  venue: 'ICLR 2015',
  published_on: '2014-12-22',
  paper_url: 'https://arxiv.org/abs/1412.6980',
  pdf_url: 'https://arxiv.org/pdf/1412.6980',
  code_url: null,
  arxiv_id: '1412.6980',
  cards: {
    en: {
      key_idea: [
        'Adam keeps running averages of each parameter\'s gradient and squared gradient, corrects their bias towards zero early in training, and uses their ratio to set a separate step size for every parameter.',
      ],
      problem: [
        'Plain stochastic gradient descent uses one learning rate for every parameter, which is slow when gradients are noisy or some parameters are rarely updated.',
      ],
      research_gap: [
        'Earlier adaptive methods each solved part of the problem: AdaGrad handled sparse gradients but its steps shrank towards zero over time, and RMSProp handled noisy, changing objectives but had no bias correction and no convergence analysis. No single method did both with little tuning.',
      ],
      questions: [
        'Can one optimiser give every parameter its own step size using only first-order gradients?',
        'Can it stay efficient on large, noisy and sparse problems?',
      ],
      contributions: [
        'Adam, an optimiser that sets each parameter\'s step from running averages of the gradient and its square.',
        'Bias correction for both averages, which keeps the first steps from being too small.',
        'A regret bound showing convergence on convex online problems.',
        'AdaMax, a variant based on the infinity norm.',
        'Experiments showing that its default settings work on logistic regression, multilayer networks and CNNs.',
      ],
      method: [
        'Compute the gradient of the loss on a mini-batch.',
        'Update a moving average of the gradient (first moment).',
        'Update a moving average of the squared gradient (second moment).',
        'Correct both averages for their bias towards zero in early steps.',
        'Move each parameter by the corrected first moment divided by the square root of the corrected second moment.',
      ],
      data: [
        'Logistic regression on MNIST and IMDB, multilayer networks on MNIST, and convolutional networks on CIFAR-10.',
      ],
      findings: [
        'Adam converged as fast as or faster than SGD with momentum, AdaGrad and RMSProp on the tested models, with little tuning of its defaults.',
      ],
      evaluation: [
        'Training loss curves against other optimisers on the same models and data.',
      ],
      limitations: [
        'The convergence proof assumes convex problems. Later work showed Adam can fail to converge in some cases and may generalise worse than SGD on some tasks.',
      ],
      applications: [
        'The default optimiser for most deep learning models, from image classifiers to language models.',
        'Training on sparse data such as text features and recommendation signals.',
        'Quick prototyping, since its default hyperparameters usually work without tuning.',
      ],
    },
    bn: {
      key_idea: [
        'Adam প্রতিটি প্যারামিটারের gradient আর gradient-এর বর্গের চলমান গড় রাখে, শুরুর দিকের শূন্য-ঘেঁষা bias ঠিক করে, তারপর এই দুইয়ের অনুপাত দিয়ে প্রতিটি প্যারামিটারের আলাদা step size ঠিক করে।',
      ],
      problem: [
        'সাধারণ SGD সব প্যারামিটারের জন্য একই learning rate ব্যবহার করে, তাই gradient noisy হলে বা কিছু প্যারামিটার কম আপডেট হলে ট্রেনিং ধীর হয়ে যায়।',
      ],
      research_gap: [
        'আগের adaptive পদ্ধতিগুলো সমস্যার একেকটা অংশ সমাধান করত: AdaGrad sparse gradient সামলাত কিন্তু সময়ের সাথে step প্রায় শূন্যে নেমে যেত, আর RMSProp noisy ও বদলাতে থাকা লক্ষ্য সামলাত কিন্তু তাতে bias correction বা convergence বিশ্লেষণ ছিল না।',
      ],
      questions: [
        'শুধু first-order gradient ব্যবহার করে কি প্রতিটি প্যারামিটারকে আলাদা step size দেওয়া যায়?',
        'বড়, noisy আর sparse সমস্যাতেও কি এটি দক্ষ থাকে?',
      ],
      contributions: [
        'Adam: gradient আর তার বর্গের চলমান গড় দিয়ে প্রতিটি প্যারামিটারের step ঠিক করা একটি optimiser।',
        'দুই গড়ের bias correction, যাতে শুরুর step খুব ছোট না হয়।',
        'Convex online সমস্যায় convergence দেখানো একটি regret bound।',
        'Infinity norm-ভিত্তিক একটি রূপ, AdaMax।',
      ],
      method: [
        'একটি mini-batch-এ loss-এর gradient হিসাব করা হয়।',
        'Gradient-এর চলমান গড় (first moment) আপডেট করা হয়।',
        'Gradient-এর বর্গের চলমান গড় (second moment) আপডেট করা হয়।',
        'শুরুর দিকের bias দূর করতে দুটি গড়ই সংশোধন করা হয়।',
        'সংশোধিত first moment-কে second moment-এর বর্গমূল দিয়ে ভাগ করে প্রতিটি প্যারামিটার সরানো হয়।',
      ],
      data: [
        'MNIST ও IMDB-তে logistic regression, MNIST-এ multilayer নেটওয়ার্ক, আর CIFAR-10-এ convolutional নেটওয়ার্ক।',
      ],
      findings: [
        'পরীক্ষিত সব মডেলে Adam momentum-সহ SGD, AdaGrad ও RMSProp-এর সমান বা তার চেয়ে দ্রুত converge করেছে, default সেটিং প্রায় না বদলেই।',
      ],
      evaluation: [
        'একই মডেল ও ডেটায় অন্য optimiser-গুলোর সাথে training loss-এর কার্ভ তুলনা।',
      ],
      limitations: [
        'Convergence-এর প্রমাণ শুধু convex সমস্যার জন্য। পরে দেখা গেছে কিছু ক্ষেত্রে Adam converge করে না, আর কিছু কাজে SGD-র চেয়ে কম ভালোভাবে generalise করে।',
      ],
      applications: [
        'ছবি থেকে ভাষা পর্যন্ত বেশিরভাগ ডিপ লার্নিং মডেল ট্রেন করার default optimiser।',
        'টেক্সট ফিচার বা রেকমেন্ডেশনের মতো sparse ডেটায় মডেল ট্রেন।',
        'দ্রুত প্রোটোটাইপ, কারণ default hyperparameter সাধারণত না বদলেই কাজ করে।',
      ],
    },
  },
  figures: [
    {
      label: 'Algorithm 1',
      page: 2,
      sections: ['method'],
      caption: { en: 'The Adam update, line by line.', bn: 'Adam-এর হালনাগাদ, লাইন ধরে ধরে।' },
      explanation: { en: 'At each step: take the gradient, update a running mean of it (m) and of its square (v), correct both for starting at zero, then move each parameter by the mean divided by the square root of v. Parameters with noisy, large gradients take smaller steps.', bn: 'প্রতিটি ধাপে: গ্রেডিয়েন্ট নিন, তার চলমান গড় (m) আর বর্গের চলমান গড় (v) হালনাগাদ করুন, শূন্য থেকে শুরুর জন্য দুটোকেই সংশোধন করুন, তারপর প্রতিটি প্যারামিটারকে m ভাগ v-এর বর্গমূল পরিমাণ সরান। যেসব প্যারামিটারের গ্রেডিয়েন্ট বড় ও অস্থির, তারা ছোট পা ফেলে।' },
    },
    {
      label: 'Figure 1',
      page: 6,
      sections: ['findings'],
      caption: { en: 'Training cost of logistic regression on MNIST and IMDB.', bn: 'MNIST আর IMDB-তে লজিস্টিক রিগ্রেশনের প্রশিক্ষণ খরচ।' },
      explanation: { en: 'Lower is better. Adam falls as fast as the best other method on both: as fast as SGD with Nesterov momentum on MNIST, and as fast as Adagrad on the sparse IMDB features.', bn: 'যত নিচে তত ভালো। দুটোতেই Adam সেরা অন্য পদ্ধতির সমান দ্রুত নামে: MNIST-এ নেস্টেরভ মোমেন্টামসহ SGD-র মতো, আর বিরল IMDB ফিচারে Adagrad-এর মতো।' },
    },
    {
      label: 'Figure 3',
      page: 7,
      sections: ['findings', 'limitations'],
      caption: { en: 'Training cost of a convolutional network on CIFAR-10.', bn: 'CIFAR-10-এ একটি কনভলিউশনাল নেটওয়ার্কের প্রশিক্ষণ খরচ।' },
      explanation: { en: 'Left: the first three epochs. Right: 45 epochs. Adam and SGD end lowest, while Adagrad stalls. Adam\'s lead over SGD is small here, a reminder that its advantage depends on the problem.', bn: 'বাঁয়ে প্রথম তিন ইপক, ডানে ৪৫ ইপক। Adam আর SGD সবচেয়ে নিচে থামে, Adagrad আটকে যায়। এখানে SGD-র চেয়ে Adam-এর এগিয়ে থাকা সামান্য, যা মনে করিয়ে দেয় তার সুবিধা সমস্যার ওপর নির্ভর করে।' },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['gradient-descent', 'loss-functions'],
    applications: ['everyday'],
    classic: true,
    headline: { en: 'The optimizer almost every AI model uses to learn', bn: 'যে অপটিমাইজার দিয়ে প্রায় সব AI শেখে' },
    simple: 'Gradient descent with a memory: it averages recent gradients and adapts each weight’s step size on its own.',
    why: 'It is the default way to train neural networks, from small projects to LLMs.',
    problem: 'Picking a learning rate that works for every parameter is hard.',
    idea: 'Keep running averages of the gradient and its square, and scale each update by them.',
    method: ['Track first and second moment estimates', 'Correct their bias early in training', 'Compare with other optimizers on several models'],
    findings: 'Fast, robust convergence with little tuning.',
    limitations: 'Can generalise worse than tuned SGD; the original proof had a flaw.',
  },
  prerequisites: [
    { topic: 'Gradient descent', why: 'Adam is a smarter way to take gradient descent steps.', lesson: 'Gradient descent in one minute' },
  ],
  cites: [],
};
