import type { LibraryPaper } from '../types';

export const bahdanau: LibraryPaper = {
  id: '01bbdee9-1f37-4d40-8847-cac3303b27ce',
  key: 'bahdanau',
  field: 'transformers',
  title: 'Neural Machine Translation by Jointly Learning to Align and Translate',
  authors: 'Dzmitry Bahdanau, Kyunghyun Cho, Yoshua Bengio',
  year: 2014,
  venue: 'ICLR 2015',
  published_on: '2014-09-01',
  paper_url: 'https://arxiv.org/abs/1409.0473',
  pdf_url: 'https://arxiv.org/pdf/1409.0473',
  code_url: null,
  arxiv_id: '1409.0473',
  cards: {
    en: {
      key_idea: [
        'Instead of squeezing the whole source sentence into one fixed vector, let the decoder look back at every source word each time it writes a target word, and learn how much attention to give each one. This soft alignment is the first attention mechanism in neural machine translation.',
      ],
      problem: [
        'Encoder-decoder translation networks compressed a sentence of any length into a single fixed-length vector, and their quality fell sharply on long sentences.',
      ],
      research_gap: [
        'Neural translation had only just begun to rival phrase-based systems, and every model used a fixed-length summary of the source. Alignment between source and target words was handled outside the network in traditional systems, not learned with it.',
      ],
      questions: [
        'Is the fixed-length vector the bottleneck that makes neural translation fail on long sentences?',
        'Can a network learn where to look in the source sentence while it translates?',
      ],
      contributions: [
        'An attention (alignment) model that scores how well each source position matches the next target word.',
        'A bidirectional recurrent encoder that gives every source word an annotation summarising the words on both sides of it.',
        'A decoder that builds a fresh context vector for every target word as a weighted sum of those annotations.',
        'Evidence that translation quality no longer collapses on long sentences, and alignments that match linguistic intuition.',
      ],
      method: [
        'Read the source sentence forwards and backwards with a bidirectional recurrent network, giving one annotation per word.',
        'For each target word, score every annotation with a small network that also sees the decoder\'s previous state.',
        'Turn the scores into weights with a softmax.',
        'Take the weighted sum of annotations as the context vector, and use it to predict the next word.',
        'Train the encoder, decoder and alignment model together to maximise the probability of the correct translation.',
      ],
      data: [
        'The WMT\'14 English-to-French parallel corpora, reduced to 348 million words, with the 30,000 most frequent words of each language. Models were trained on sentences of up to 30 or up to 50 words.',
      ],
      findings: [
        'The attention model (RNNsearch) beat the plain encoder-decoder at every sentence length, and its quality held up on long sentences. RNNsearch-50 reached 26.75 BLEU against 17.82, and on sentences without unknown words it came close to the phrase-based system Moses.',
      ],
      evaluation: [
        'BLEU scores on the newstest2014 test set, overall, on sentences with no unknown words, and as a function of sentence length, plus visualised alignment weights.',
      ],
      limitations: [
        'It still read the sentence with recurrent networks, so training was slow and sequential. Rare and unknown words remained a problem, and the score of every source word must be computed for every target word.',
      ],
      applications: [
        'Machine translation systems such as Google\'s neural translation used attention like this.',
        'The idea led directly to self-attention and the Transformer.',
        'Attention is used in speech recognition, image captioning and summarisation.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'The proposed model generating the t-th target word given a source sentence.' },
      explanation: {
        en: 'At the bottom, the source words are read in both directions to make one annotation per word. Arrows labelled with weights α connect every annotation to the decoder state at the top: the weights say how much each source word matters for the word being written now.',
      },
    },
    {
      label: 'Figure 2',
      page: null,
      sections: ['findings'],
      caption: { en: 'BLEU scores of the models against the length of the sentences.' },
      explanation: {
        en: 'The plain encoder-decoder models drop steeply as sentences get longer. RNNsearch-50, the attention model trained on sentences up to 50 words, stays high even past 50 words, which is the paper\'s main claim.',
      },
    },
    {
      label: 'Figure 3',
      page: null,
      sections: ['findings', 'limitations'],
      caption: { en: 'Four sample alignments found by RNNsearch-50.' },
      explanation: {
        en: 'Each grid has the English sentence along one side and the French translation along the other; a bright square means high attention. The alignment is mostly diagonal, but it bends where word order differs, for example "European Economic Area" becoming "zone économique européenne".',
      },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['attention-mechanism', 'recurrent-neural-networks'],
    applications: ['language'],
    classic: true,
    headline: { en: 'The paper that invented “attention” in AI', bn: 'যে পেপার AI-তে “অ্যাটেনশন” আবিষ্কার করল' },
    simple: 'When translating each word, let the model look back at the most relevant words of the original sentence.',
    why: 'Attention became the core of transformers and every modern language model.',
    problem: 'Squeezing a whole sentence into one fixed vector lost information on long sentences.',
    idea: 'Learn soft alignment weights over all source words for every output word.',
    method: ['Encode the source with a bidirectional RNN', 'Score each source position for the current output step', 'Use the weighted sum as context when decoding'],
    findings: 'Large gains on long sentences in English–French translation.',
    limitations: 'Still built on slow recurrent networks.',
  },
  prerequisites: [
    { topic: 'Word embeddings', why: 'Words enter the translator as vectors.', lesson: 'Word vectors and analogies' },
    { topic: 'Softmax', why: 'The attention weights are a softmax over alignment scores.', lesson: 'Softmax, step by step' },
  ],
  cites: [
    { paper: 'lstm', intent: 'background' },
  ],
};
