import type { LibraryPaper } from '../types';

export const attention: LibraryPaper = {
  id: '556a4ad0-3ff8-40b3-8839-e24f8828688c',
  key: 'attention',
  field: 'transformers',
  title: 'Attention Is All You Need',
  authors: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, Jakob Uszkoreit, Llion Jones, Aidan N. Gomez, Łukasz Kaiser, Illia Polosukhin',
  year: 2017,
  venue: 'NeurIPS 2017',
  published_on: '2017-06-12',
  paper_url: 'https://arxiv.org/abs/1706.03762',
  pdf_url: 'https://arxiv.org/pdf/1706.03762',
  code_url: 'https://github.com/tensorflow/tensor2tensor',
  arxiv_id: '1706.03762',
  cards: {
    en: {
      key_idea: [
        'The Transformer replaces recurrent layers with self-attention, so every position looks at every other position at once. Stacked multi-head attention and feed-forward layers, plus positional encodings, form an encoder and a decoder.',
      ],
      problem: [
        'Recurrent networks process one token after another, so training cannot be parallelised across a sentence, and links between distant words are hard to learn.',
      ],
      research_gap: [
        'Attention was already used together with recurrent or convolutional networks, but no model relied on attention alone. Recurrent layers still forced step-by-step computation, which limited parallel training on long sequences.',
      ],
      questions: [
        'Can a sequence model rely on attention alone, without recurrence or convolution?',
        'Does that train faster and translate better?',
      ],
      contributions: [
        'The Transformer, the first sequence-to-sequence model built entirely on attention.',
        'Scaled dot-product attention and multi-head attention.',
        'Sinusoidal positional encodings that give the model word order without recurrence.',
        'New best translation results at a fraction of the training cost.',
      ],
      method: [
        'Embed the input tokens and add positional encodings.',
        'In each encoder layer, apply multi-head self-attention and then a feed-forward network, each with a residual connection and layer normalisation.',
        'In each decoder layer, apply masked self-attention, then attention over the encoder output, then a feed-forward network.',
        'Compute attention as softmax(QKᵀ / √d_k) · V.',
        'Predict the next token with a linear layer and softmax.',
      ],
      data: [
        'WMT 2014 English–German (about 4.5 million sentence pairs) and English–French (about 36 million sentence pairs).',
      ],
      findings: [
        '28.4 BLEU on English–German and 41.8 on English–French, beating earlier models at a fraction of the training cost (3.5 days on 8 GPUs for the big model).',
      ],
      evaluation: [
        'BLEU on the WMT 2014 test sets and training cost, with ablations of heads, key size and model size.',
      ],
      limitations: [
        'Self-attention cost grows with the square of the sequence length. Experiments cover translation and English constituency parsing only.',
      ],
      applications: [
        'The base of large language models such as GPT, BERT and their successors.',
        'Machine translation, summarisation and question answering.',
        'Vision, speech and protein models that adapt the same architecture.',
      ],
    },
    bn: {
      key_idea: [
        'Transformer রিকারেন্ট লেয়ারের বদলে self-attention ব্যবহার করে, ফলে প্রতিটি অবস্থান একসাথে বাকি সব অবস্থানের দিকে তাকাতে পারে। Multi-head attention, feed-forward লেয়ার আর positional encoding মিলে তৈরি হয় encoder ও decoder।',
      ],
      problem: [
        'RNN একটার পর একটা টোকেন প্রসেস করে, তাই পুরো বাক্যে একসাথে ট্রেনিং চালানো যায় না, আর দূরের শব্দের সম্পর্ক শেখাও কঠিন।',
      ],
      research_gap: [
        'Attention আগে থেকেই RNN বা CNN-এর সাথে ব্যবহার হতো, কিন্তু শুধু attention-নির্ভর কোনো মডেল ছিল না। রিকারেন্ট লেয়ারের কারণে হিসাব একটার পর একটা করতে হতো, তাই লম্বা সিকোয়েন্সে সমান্তরাল ট্রেনিং সীমিত ছিল।',
      ],
      questions: [
        'রিকারেন্স বা কনভলিউশন ছাড়া শুধু attention দিয়েই কি একটি সিকোয়েন্স মডেল বানানো যায়?',
        'এতে কি ট্রেনিং দ্রুত হয় আর অনুবাদ আরও ভালো হয়?',
      ],
      contributions: [
        'Transformer: সম্পূর্ণ attention দিয়ে তৈরি প্রথম sequence-to-sequence মডেল।',
        'Scaled dot-product attention ও multi-head attention।',
        'Sinusoidal positional encoding, যা রিকারেন্স ছাড়াই শব্দের ক্রম জানায়।',
        'অনেক কম ট্রেনিং খরচে অনুবাদে নতুন সেরা ফলাফল।',
      ],
      method: [
        'ইনপুট টোকেনগুলোকে embedding-এ রূপান্তর করে তার সাথে positional encoding যোগ করা হয়।',
        'প্রতিটি encoder লেয়ারে multi-head self-attention, তারপর একটি feed-forward নেটওয়ার্ক; প্রতিটির সাথে residual connection ও layer normalisation।',
        'Decoder লেয়ারে প্রথমে masked self-attention, তারপর encoder-এর আউটপুটের ওপর attention, শেষে feed-forward নেটওয়ার্ক।',
        'Attention হিসাব করা হয় softmax(QKᵀ / √d_k) · V সূত্রে।',
        'শেষে একটি linear লেয়ার ও softmax দিয়ে পরের টোকেন অনুমান করা হয়।',
      ],
      data: [
        'WMT 2014 ইংরেজি–জার্মান (প্রায় 45 লাখ বাক্য-জোড়া) এবং ইংরেজি–ফরাসি (প্রায় 3.6 কোটি বাক্য-জোড়া)।',
      ],
      findings: [
        'ইংরেজি–জার্মানে 28.4 BLEU আর ইংরেজি–ফরাসিতে 41.8 BLEU: আগের মডেলগুলোর চেয়ে ভালো, আর ট্রেনিং খরচ অনেক কম (বড় মডেল 8টি GPU-তে 3.5 দিন)।',
      ],
      evaluation: [
        'WMT 2014 টেস্ট সেটে BLEU স্কোর ও ট্রেনিং খরচ; head-এর সংখ্যা, key-এর মাপ ও মডেলের আকার বদলে ablation।',
      ],
      limitations: [
        'Self-attention-এর খরচ সিকোয়েন্সের দৈর্ঘ্যের বর্গের হারে বাড়ে। পরীক্ষা শুধু অনুবাদ আর ইংরেজি constituency parsing-এ।',
      ],
      applications: [
        'GPT, BERT ও পরের বড় ভাষা মডেলগুলোর ভিত্তি।',
        'মেশিন অনুবাদ, সারাংশ তৈরি ও প্রশ্নোত্তর।',
        'একই কাঠামো মানিয়ে নেওয়া ভিশন, স্পিচ ও প্রোটিন মডেল।',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: 3,
      sections: ['key_idea', 'method'],
      caption: { en: 'The Transformer: an encoder stack (left) and a decoder stack (right).', bn: 'ট্রান্সফর্মার: বাঁয়ে এনকোডারের স্তূপ, ডানে ডিকোডারের স্তূপ।' },
      explanation: { en: 'Read it bottom to top. Words become vectors, a positional signal is added, and each block runs attention then a small feed-forward network. Every block has a shortcut around it (Add & Norm). The decoder also attends to the encoder\'s output, and its own attention is masked so it cannot peek at words it has not written yet.', bn: 'নিচ থেকে ওপরে পড়ুন। শব্দ ভেক্টর হয়, তাতে অবস্থানের সংকেত যোগ হয়, তারপর প্রতিটি ব্লকে আগে অ্যাটেনশন, পরে ছোট একটি ফিড-ফরওয়ার্ড নেটওয়ার্ক। প্রতিটি ব্লকের পাশে একটি শর্টকাট আছে (Add & Norm)। ডিকোডার এনকোডারের আউটপুটেও মনোযোগ দেয়, আর নিজের অ্যাটেনশন ঢাকা থাকে, যাতে এখনো না-লেখা শব্দ দেখতে না পায়।' },
    },
    {
      label: 'Figure 2',
      page: 4,
      sections: ['method'],
      caption: { en: 'Scaled dot-product attention (left) and multi-head attention (right).', bn: 'স্কেলড ডট-প্রোডাক্ট অ্যাটেনশন (বাঁয়ে) আর মাল্টি-হেড অ্যাটেনশন (ডানে)।' },
      explanation: { en: 'Left: compare each query with every key (MatMul), shrink the scores (Scale), turn them into weights (SoftMax) and take a weighted mix of the values. Right: do this h times in parallel with different learned projections, then join the results. Each head can look for a different kind of relationship.', bn: 'বাঁয়ে: প্রতিটি কোয়েরিকে প্রতিটি কি-র সঙ্গে মেলানো হয় (MatMul), স্কোর ছোট করা হয় (Scale), ওজনে রূপান্তর করা হয় (SoftMax), তারপর ভ্যালুগুলোর ওজনদার মিশ্রণ নেওয়া হয়। ডানে: আলাদা শেখা প্রজেকশন দিয়ে এটা h বার একসঙ্গে করা হয়, তারপর ফলগুলো জোড়া লাগে। প্রতিটি হেড আলাদা ধরনের সম্পর্ক খুঁজতে পারে।' },
    },
    {
      label: 'Table 2',
      page: 8,
      sections: ['findings'],
      caption: { en: 'Translation quality (BLEU) and training cost against earlier models.', bn: 'আগের মডেলের তুলনায় অনুবাদের মান (BLEU) আর প্রশিক্ষণের খরচ।' },
      explanation: { en: 'Higher BLEU is better; lower FLOPs means cheaper training. The big Transformer scores 28.4 on English-to-German and 41.8 on English-to-French, beating even ensembles of earlier models, while its training cost is a fraction of theirs.', bn: 'BLEU যত বেশি তত ভালো; FLOPs যত কম, প্রশিক্ষণ তত সস্তা। বড় ট্রান্সফর্মার ইংরেজি-জার্মানে ২৮.৪ আর ইংরেজি-ফরাসিতে ৪১.৮ পায়, আগের মডেলের এনসেম্বলকেও ছাড়িয়ে, অথচ খরচ তাদের অল্প একটা অংশ।' },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['transformers', 'attention-mechanism', 'positional-encoding'],
    applications: ['language'],
    classic: true,
    headline: { en: 'The 15-page paper behind ChatGPT', bn: 'ChatGPT-এর পেছনের 15 পৃষ্ঠার পেপার' },
    simple: 'Drop recurrence entirely. Let every word look at every other word at once (self-attention), which is faster and better.',
    why: 'The transformer is the architecture of GPT, BERT, ViT and almost every big model today.',
    problem: 'Recurrent models process words one by one: slow to train and weak at long-range links.',
    idea: 'Self-attention plus position encodings, with no recurrence or convolution.',
    method: ['Multi-head self-attention in stacked encoder and decoder blocks', 'Sinusoidal position encodings for word order', 'Train on English–German and English–French translation'],
    findings: 'New state of the art in translation at a fraction of the training cost.',
    limitations: 'Attention cost grows with the square of the sequence length.',
  },
  prerequisites: [
    { topic: 'Softmax', why: 'Attention weights are a softmax over similarity scores.', lesson: 'Softmax, step by step' },
    { topic: 'Attention mechanism', why: 'The paper builds the whole model out of it.', quiz: 'Attention basics' },
    { topic: 'Word embeddings', why: 'Tokens enter the model as vectors.' },
    { topic: 'Positional encoding', why: 'Explains how the model knows word order without recurrence.', lesson: 'Positional encoding in plain words' },
    { topic: 'Residual connections', why: 'Every sub-layer is wrapped in one.', lesson: 'Why residual connections help' },
  ],
  cites: [
    { paper: 'bahdanau', intent: 'supporting', influential: true },
    { paper: 'lstm', intent: 'background' },
    { paper: 'resnet', intent: 'supporting' },
    { paper: 'adam', intent: 'supporting' },
  ],
};
