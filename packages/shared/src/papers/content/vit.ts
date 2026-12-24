import type { LibraryPaper } from '../types';

export const vit: LibraryPaper = {
  id: '3a5c570f-114c-4343-84ab-ecb305ec7d4d',
  key: 'vit',
  field: 'computer-vision',
  title: 'An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale',
  authors: 'Alexey Dosovitskiy, Lucas Beyer, Alexander Kolesnikov, Dirk Weissenborn, Xiaohua Zhai, Thomas Unterthiner, Mostafa Dehghani, Matthias Minderer, Georg Heigold, Sylvain Gelly, Jakob Uszkoreit, Neil Houlsby',
  year: 2020,
  venue: 'ICLR 2021',
  published_on: '2020-10-22',
  paper_url: 'https://arxiv.org/abs/2010.11929',
  pdf_url: 'https://arxiv.org/pdf/2010.11929',
  code_url: 'https://github.com/google-research/vision_transformer',
  arxiv_id: '2010.11929',
  cards: {
    en: {
      key_idea: [
        'Split an image into 16×16 patches, turn each into a vector, and feed the sequence of patch vectors to a standard Transformer encoder with a learnable class token. Pre-trained on enough data, it matches or beats strong CNNs.',
      ],
      problem: [
        'Attention had taken over language, but vision still relied on convolutional networks, and earlier attempts to use attention for images needed special designs that were hard to scale.',
      ],
      research_gap: [
        'Earlier attention models for images either kept convolutions or used special attention patterns that ran slowly on hardware. Nobody had shown that a standard Transformer, applied almost unchanged to images, could compete at scale.',
      ],
      questions: [
        'Can a plain Transformer, with no convolutions, classify images as well as CNNs?',
        'How much pre-training data does it need to get there?',
      ],
      contributions: [
        'The Vision Transformer: an image as a sequence of patch embeddings fed to a standard Transformer encoder.',
        'Evidence that large-scale pre-training makes up for the image-specific assumptions CNNs have built in.',
        'State-of-the-art transfer results with less pre-training compute than comparable CNNs.',
        'An analysis of what the model learns, such as attention distance and position embeddings.',
      ],
      method: [
        'Cut the image into fixed-size patches of 16×16 pixels.',
        'Flatten each patch and project it to an embedding with a linear layer.',
        'Put a learnable [class] token in front and add position embeddings.',
        'Run the sequence through a standard Transformer encoder.',
        'Classify from the [class] token\'s final state, and fine-tune at a higher resolution for each task.',
      ],
      data: [
        'Pre-training on ImageNet, ImageNet-21k (14M images) and JFT-300M; transfer to ImageNet, CIFAR-10 and CIFAR-100, Oxford Pets, Oxford Flowers and the VTAB suite.',
      ],
      findings: [
        'Pre-trained on JFT-300M, ViT-H/14 reached 88.55% top-1 accuracy on ImageNet, matching or beating the best CNNs with less pre-training compute. Trained on ImageNet alone, ViT trailed comparable ResNets.',
      ],
      evaluation: [
        'Top-1 accuracy after fine-tuning on each benchmark, and pre-training compute in TPUv3-core-days.',
      ],
      limitations: [
        'It needs very large pre-training datasets: with mid-sized data it does worse than CNNs, which have built-in assumptions about images. Only classification was tested.',
      ],
      applications: [
        'Image classification, and the backbone of modern detection and segmentation models.',
        'Image encoders in multimodal models such as CLIP.',
        'Medical and satellite image analysis, starting from large pre-trained models.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 3,
      sections: ['key_idea', 'method'],
      caption: { en: 'The Vision Transformer cuts an image into patches and reads them like words.' },
      explanation: { en: 'The image is split into fixed-size patches, each flattened and turned into a vector, with a position added. An extra learnable token joins the sequence, a standard Transformer encoder reads it, and that extra token\'s output decides the class.' },
    },
    {
      label: 'Table 2',
      page: 6,
      sections: ['findings'],
      caption: { en: 'Accuracy on image benchmarks against the best convolutional networks.' },
      explanation: { en: 'ViT pre-trained on the large JFT-300M dataset matches or beats ResNet-based models on most benchmarks. The last row is the point: it needs far fewer TPU core-days to pre-train.' },
    },
    {
      label: 'Figure 3',
      page: 7,
      sections: ['findings', 'limitations'],
      caption: { en: 'ImageNet accuracy as the pre-training dataset grows.' },
      explanation: { en: 'On the smallest dataset the convolutional networks (shaded) win. As the data grows the Transformers catch up and then pass them. With little data, ViT\'s lack of built-in image assumptions costs it.' },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['transformers', 'attention-mechanism', 'convolutional-neural-networks'],
    applications: ['images'],
    headline: { en: 'What if a picture is just a sentence of patches?', bn: 'ছবি যদি শুধু প্যাচ দিয়ে লেখা একটি বাক্য হয়?' },
    simple: 'Cut an image into 16×16 squares, treat them like words, and give them to a plain transformer. With enough data it beats CNNs.',
    why: 'It brought one architecture to text and images, the basis of today’s multimodal models.',
    problem: 'Can vision drop convolutions and use the transformer that won in language?',
    idea: 'Image patches become tokens; self-attention relates every patch to every other.',
    method: ['Split the image into fixed patches and embed each one', 'Add position embeddings and a class token', 'Pre-train on very large datasets, then fine-tune'],
    findings: 'Matched or beat the best CNNs while using less compute to pre-train.',
    limitations: 'Needs huge pre-training data; worse than CNNs on small datasets.',
  },
  prerequisites: [
    { topic: 'Transformers', why: 'ViT uses the Transformer encoder unchanged.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Attention mechanism', why: 'Every patch attends to every other patch.', quiz: 'Attention basics' },
    { topic: 'Convolutional neural networks', why: 'The paper is measured against CNNs, so know what it replaces.', lesson: 'Convolutions by hand' },
  ],
  cites: [
    { paper: 'attention', intent: 'supporting', influential: true },
    { paper: 'resnet', intent: 'background' },
    { paper: 'bert', intent: 'background' },
  ],
};
