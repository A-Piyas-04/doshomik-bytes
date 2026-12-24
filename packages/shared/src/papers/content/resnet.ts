import type { LibraryPaper } from '../types';

export const resnet: LibraryPaper = {
  id: '1011a728-224f-4945-b123-ecba095904f4',
  key: 'resnet',
  field: 'computer-vision',
  title: 'Deep Residual Learning for Image Recognition',
  authors: 'Kaiming He, Xiangyu Zhang, Shaoqing Ren, Jian Sun',
  year: 2015,
  venue: 'CVPR 2016',
  published_on: '2015-12-10',
  paper_url: 'https://arxiv.org/abs/1512.03385',
  pdf_url: 'https://arxiv.org/pdf/1512.03385',
  code_url: 'https://github.com/KaimingHe/deep-residual-networks',
  arxiv_id: '1512.03385',
  cards: {
    en: {
      key_idea: [
        'Each block learns only the difference (residual) from its input, and a shortcut connection adds the input back. This made networks with over 100 layers trainable.',
      ],
      problem: [
        'Adding layers to a plain network made its training error go up, not down. This “degradation” was not overfitting: deeper networks were simply harder to optimise.',
      ],
      research_gap: [
        'Normalised initialisation and batch normalisation had fixed vanishing gradients at the start of training, yet deeper plain networks still trained worse. Nothing let a network at least keep the accuracy of a shallower one as layers were added.',
      ],
      questions: [
        'Why do deeper plain networks reach worse training error than shallower ones?',
        'Can very deep networks be trained by learning residual functions instead?',
      ],
      contributions: [
        'The residual learning framework: blocks learn a residual F(x) and add their input back through a shortcut.',
        'Evidence that residual networks avoid the degradation problem as depth grows.',
        'Bottleneck blocks that make 50, 101 and 152-layer networks affordable.',
        'First place in the ILSVRC and COCO 2015 classification, detection and segmentation tasks.',
      ],
      method: [
        'Group layers into blocks of two or three convolutions.',
        'Add an identity shortcut that carries each block\'s input to its output.',
        'Add the block output and the shortcut, then apply the activation.',
        'Stack many blocks, using bottleneck blocks for the 50, 101 and 152-layer models.',
      ],
      data: [
        'ImageNet (ILSVRC 2012) classification, CIFAR-10, and COCO for object detection.',
      ],
      findings: [
        'An ensemble of residual networks reached 3.57% top-5 error on ImageNet and won ILSVRC 2015 classification. Deeper residual networks trained better than plain networks of the same depth.',
      ],
      evaluation: [
        'Top-1 and top-5 error on ImageNet and error on CIFAR-10, compared with plain networks and earlier models.',
      ],
      limitations: [
        'A 1202-layer network on CIFAR-10 did worse than a 110-layer one, likely from overfitting. Why residuals help is shown mostly through experiments.',
      ],
      applications: [
        'The backbone of image classification, object detection and segmentation models.',
        'A feature extractor for transfer learning, for example in medical imaging.',
        'Residual connections in every Transformer layer, including large language models.',
      ],
    },
    bn: {
      key_idea: [
        'প্রতিটি ব্লক তার ইনপুট থেকে শুধু পার্থক্যটুকু (residual) শেখে, আর একটি shortcut connection ইনপুটকে আউটপুটের সাথে আবার যোগ করে দেয়। এতে 100-এর বেশি লেয়ারের নেটওয়ার্কও ট্রেন করা সম্ভব হয়।',
      ],
      problem: [
        'লেয়ার বাড়ালে সাধারণ নেটওয়ার্কের ট্রেনিং error কমার বদলে বেড়ে যাচ্ছিল। এটা overfitting নয়: গভীর নেটওয়ার্ককে optimise করাই কঠিন হয়ে পড়ছিল।',
      ],
      research_gap: [
        'Normalised initialisation আর batch normalisation ট্রেনিংয়ের শুরুতে vanishing gradient-এর সমস্যা মিটিয়েছিল, তবু গভীর plain নেটওয়ার্ক খারাপ ট্রেন হচ্ছিল। লেয়ার বাড়ালেও অগভীর নেটওয়ার্কের নির্ভুলতা অন্তত ধরে রাখার কোনো উপায় ছিল না।',
      ],
      questions: [
        'গভীর plain নেটওয়ার্কের ট্রেনিং error কেন অগভীর নেটওয়ার্কের চেয়েও বেশি হয়?',
        'Residual ফাংশন শেখালে কি অনেক গভীর নেটওয়ার্কও ট্রেন করা যায়?',
      ],
      contributions: [
        'Residual learning: প্রতিটি ব্লক residual F(x) শেখে, আর shortcut দিয়ে ইনপুট আবার যোগ হয়।',
        'প্রমাণ যে গভীরতা বাড়লেও residual নেটওয়ার্কে degradation সমস্যা হয় না।',
        'Bottleneck ব্লক, যাতে 50, 101 ও 152 লেয়ারের নেটওয়ার্ক কম খরচে চালানো যায়।',
        'ILSVRC ও COCO 2015-এর ক্লাসিফিকেশন, detection ও segmentation-এ প্রথম স্থান।',
      ],
      method: [
        'দুই বা তিনটি convolution লেয়ার নিয়ে একটি ব্লক তৈরি করা হয়।',
        'প্রতিটি ব্লকের ইনপুটকে সরাসরি আউটপুটে নিয়ে যেতে একটি identity shortcut যোগ করা হয়।',
        'ব্লকের আউটপুট আর shortcut যোগ করে তারপর activation প্রয়োগ করা হয়।',
        'অনেকগুলো ব্লক পরপর সাজানো হয়; 50, 101 ও 152 লেয়ারের মডেলে bottleneck ব্লক ব্যবহার করা হয়।',
      ],
      data: [
        'ImageNet (ILSVRC 2012) ক্লাসিফিকেশন, CIFAR-10, এবং object detection-এর জন্য COCO।',
      ],
      findings: [
        'Residual নেটওয়ার্কের একটি ensemble ImageNet-এ 3.57% top-5 error পেয়ে ILSVRC 2015 ক্লাসিফিকেশন জিতেছে। একই গভীরতায় residual নেটওয়ার্ক plain নেটওয়ার্কের চেয়ে ভালো ট্রেন হয়েছে।',
      ],
      evaluation: [
        'ImageNet-এ top-1 ও top-5 error এবং CIFAR-10-এ error, plain নেটওয়ার্ক ও আগের মডেলগুলোর সাথে তুলনা করে।',
      ],
      limitations: [
        'CIFAR-10-এ 1202 লেয়ারের নেটওয়ার্ক 110 লেয়ারেরটার চেয়ে খারাপ করেছে, সম্ভবত overfitting-এর কারণে। Residual কেন কাজ করে, তা মূলত পরীক্ষা দিয়ে দেখানো হয়েছে।',
      ],
      applications: [
        'ছবি ক্লাসিফিকেশন, object detection ও segmentation মডেলের মূল কাঠামো (backbone)।',
        'Transfer learning-এ feature extractor, যেমন মেডিক্যাল ইমেজিংয়ে।',
        'প্রতিটি Transformer লেয়ারে residual connection, বড় ভাষা মডেলসহ।',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 1,
      sections: ['problem'],
      caption: { en: 'Plain networks: the 56-layer one does worse than the 20-layer one.', bn: 'সাধারণ নেটওয়ার্ক: ৫৬ স্তরেরটা ২০ স্তরেরটার চেয়ে খারাপ করে।' },
      explanation: { en: 'Left is training error, right is test error, on CIFAR-10. The deeper network is worse on both, so this is not overfitting: the extra layers make the network harder to train. This is the degradation problem the paper sets out to solve.', bn: 'বাঁয়ে প্রশিক্ষণের ভুল, ডানে পরীক্ষার ভুল, CIFAR-10-এ। গভীর নেটওয়ার্কটি দুটোতেই খারাপ, তাই এটা ওভারফিটিং নয়: বাড়তি স্তর নেটওয়ার্ককে শেখানো কঠিন করে তোলে। এই ‘ডিগ্রেডেশন’ সমস্যাটিই পেপারটি সমাধান করতে চায়।' },
    },
    {
      label: 'Figure 2',
      page: 2,
      sections: ['method'],
      caption: { en: 'The residual block: two layers plus a shortcut that skips them.', bn: 'রেসিডুয়াল ব্লক: দুটি স্তর আর সেগুলো এড়িয়ে যাওয়া একটি শর্টকাট।' },
      explanation: { en: 'The input x goes through two weight layers to make F(x), and also jumps straight past them. The two are added: F(x) + x. The layers only have to learn the change to x, and if no change is needed they can learn zero, which is easy.', bn: 'ইনপুট x দুটি স্তরের ভেতর দিয়ে গিয়ে F(x) হয়, আবার সরাসরি পাশ কাটিয়েও যায়। দুটো যোগ হয়: F(x) + x। স্তরগুলোকে শুধু x-এর পরিবর্তনটুকু শিখতে হয়; কোনো পরিবর্তন না লাগলে শূন্য শিখলেই চলে, যা সহজ।' },
    },
    {
      label: 'Figure 4',
      page: 5,
      sections: ['findings'],
      caption: { en: 'Training on ImageNet: plain networks (left) against ResNets (right).', bn: 'ImageNet-এ প্রশিক্ষণ: সাধারণ নেটওয়ার্ক (বাঁয়ে) বনাম ResNet (ডানে)।' },
      explanation: { en: 'Thin lines are training error, bold lines are validation error. Without shortcuts the 34-layer network ends above the 18-layer one. With shortcuts the order flips: the 34-layer ResNet ends lowest, so depth finally helps.', bn: 'সরু রেখা প্রশিক্ষণের ভুল, মোটা রেখা যাচাইয়ের ভুল। শর্টকাট ছাড়া ৩৪ স্তরের নেটওয়ার্ক ১৮ স্তরেরটার ওপরে থামে। শর্টকাট দিলে উল্টে যায়: ৩৪ স্তরের ResNet সবচেয়ে নিচে থামে, অর্থাৎ গভীরতা অবশেষে কাজে লাগে।' },
    },
  ],
  editorial: {
    difficulty: 'beginner',
    topics: ['residual-connections', 'convolutional-neural-networks'],
    applications: ['images', 'health'],
    classic: true,
    headline: { en: 'One shortcut let networks grow 152 layers deep', bn: 'একটি শর্টকাটে নেটওয়ার্ক হলো 152 স্তর গভীর' },
    simple: 'Each block adds its input back to its output, so a layer only has to learn a small correction. Very deep networks finally train well.',
    why: 'Skip connections are now in almost every deep model, including transformers.',
    problem: 'Adding layers made networks worse, even on training data: depth was hard to optimise.',
    idea: 'Learn the residual (the change) and pass the input through a shortcut.',
    method: ['Wrap layer pairs in identity shortcut connections', 'Train plain and residual networks of 18 to 152 layers', 'Compare on ImageNet and COCO'],
    findings: 'Won ImageNet 2015 with 3.57% top-5 error; deeper residual networks kept improving.',
    limitations: 'Explains less of why it works than how; very deep versions are costly to run.',
  },
  prerequisites: [
    { topic: 'Convolutional neural networks', why: 'ResNet is built from stacks of convolutions.', lesson: 'Convolutions by hand' },
    { topic: 'Backpropagation', why: 'The paper is about gradients that fail to flow through deep stacks.', lesson: 'How backpropagation works' },
    { topic: 'Residual connections', why: 'The one idea the whole paper rests on.', lesson: 'Why residual connections help' },
  ],
  cites: [
    { paper: 'batchnorm', intent: 'supporting', influential: true },
    { paper: 'alexnet', intent: 'background' },
  ],
};
