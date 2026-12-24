import type { LibraryPaper } from '../types';

export const t5: LibraryPaper = {
  id: 'f9e9c2f6-afbe-4f98-bef1-df6b81ac3af1',
  key: 't5',
  field: 'transformers',
  title: 'Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer',
  authors: 'Colin Raffel, Noam Shazeer, Adam Roberts, Katherine Lee, Sharan Narang, Michael Matena, Yanqi Zhou, Wei Li, Peter J. Liu',
  year: 2019,
  venue: 'JMLR 2020',
  published_on: '2019-10-23',
  paper_url: 'https://arxiv.org/abs/1910.10683',
  pdf_url: 'https://arxiv.org/pdf/1910.10683',
  code_url: 'https://github.com/google-research/text-to-text-transfer-transformer',
  arxiv_id: '1910.10683',
  cards: {
    en: {
      key_idea: [
        'Treat every language task as turning one piece of text into another: translation, classification, question answering and summarisation all take text in and give text out. With one model, one loss and one decoding method, the authors could compare transfer-learning choices fairly, then scale up the best ones.',
      ],
      problem: [
        'Transfer learning in NLP moved fast, but papers differed in model, data, objective and size all at once, so it was hard to tell which choices actually mattered.',
      ],
      research_gap: [
        'BERT-style models needed a different output layer for each task, and no study had compared pre-training objectives, architectures, datasets and fine-tuning strategies under one controlled setup at large scale.',
      ],
      questions: [
        'Which pre-training objectives, architectures, datasets and training strategies work best for transfer learning?',
        'How far can the best combination go when scaled to billions of parameters?',
      ],
      contributions: [
        'The text-to-text framework: every task written as a text input with a task prefix and a text output.',
        'C4, the Colossal Clean Crawled Corpus: about 750 GB of cleaned English web text.',
        'A systematic study comparing architectures, objectives, datasets, transfer methods and scale.',
        'T5 models up to 11 billion parameters with state-of-the-art results on many benchmarks, released with code and data.',
      ],
      method: [
        'Write each task as text with a prefix, such as "translate English to German:" or "summarize:".',
        'Pre-train an encoder-decoder Transformer to fill in random spans of text that were replaced by sentinel tokens.',
        'Compare the alternatives one at a time from a fixed baseline: architectures, objectives, datasets, fine-tuning and multi-task training.',
        'Combine the best choices and scale the model and the training data up.',
        'Fine-tune on each downstream task, reading the answer from the generated text.',
      ],
      data: [
        'C4 for pre-training, and GLUE, SuperGLUE, SQuAD, CNN/Daily Mail summarisation and WMT English to German, French and Romanian translation for evaluation.',
      ],
      findings: [
        'The encoder-decoder with a span-corruption objective worked best, and clean, large pre-training data mattered. The 11-billion-parameter T5 reached state-of-the-art results on GLUE, SuperGLUE, SQuAD and CNN/Daily Mail, with a SuperGLUE score close to the human baseline.',
      ],
      evaluation: [
        'Scores on each benchmark\'s standard metric (accuracy, F1, ROUGE, BLEU), for every variant in the study and for the final scaled models against the best published results.',
      ],
      limitations: [
        'The largest models are very expensive to train and run. The study covered English only, and in translation T5 did not beat the best systems trained with back-translation. Each choice was tested from one baseline, so combinations were not all explored.',
      ],
      applications: [
        'A common base model for summarisation, question answering and classification.',
        'C4 became a standard pre-training dataset.',
        'The text-to-text format influenced instruction-tuned models such as Flan-T5.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea'],
      caption: { en: 'The text-to-text framework: every task as text in, text out.' },
      explanation: {
        en: 'Inputs on the left, each starting with a task prefix: translate, judge grammaticality, score sentence similarity, summarise. All go into the same model, and every answer comes out as text, even a number such as a similarity score of "3.8".',
      },
    },
    {
      label: 'Figure 2',
      page: null,
      sections: ['method'],
      caption: { en: 'The span-corruption pre-training objective.' },
      explanation: {
        en: 'Some words of the sentence are dropped and each dropped span is replaced by a sentinel such as <X> or <Y>. The model has to output only the missing spans, each after its sentinel, which is shorter and cheaper than rewriting the whole sentence.',
      },
    },
    {
      label: 'Figure 4',
      page: null,
      sections: ['method', 'findings'],
      caption: { en: 'The Transformer variants compared: encoder-decoder, language model and prefix language model.' },
      explanation: {
        en: 'Blocks are layers and lines show what each position can attend to. The encoder-decoder reads the whole input at once and then writes the output; the language model reads and writes left to right; the prefix model sees its whole input but writes left to right. The encoder-decoder did best in the study.',
      },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['transformers', 'pre-training-and-fine-tuning'],
    applications: ['language'],
    headline: { en: 'Every language task is just text in, text out', bn: 'সব ভাষার কাজই শুধু লেখা ঢোকাও, লেখা পাও' },
    simple: 'Translation, summaries, questions: frame them all as turning one text into another, and train one model for everything.',
    why: 'Its careful comparison of training choices guided how later language models were built.',
    problem: 'Transfer learning methods were hard to compare: different tasks, formats and data.',
    idea: 'One text-to-text format and a huge clean dataset (C4) to test choices systematically.',
    method: ['Cast every task as text-to-text with a task prefix', 'Pre-train on the C4 web corpus', 'Compare objectives, sizes and training strategies'],
    findings: 'The 11B model set records on GLUE, SuperGLUE and summarisation.',
    limitations: 'Very expensive; English-centred.',
  },
  prerequisites: [
    { topic: 'Transformers', why: 'T5 is a Transformer encoder-decoder.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Pre-training and fine-tuning', why: 'The paper is a study of exactly this recipe.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'Tokenisation', why: 'Every task goes in and comes out as tokens.', lesson: 'What a token is' },
  ],
  cites: [
    { paper: 'attention', intent: 'supporting', influential: true },
    { paper: 'bert', intent: 'supporting' },
  ],
};
