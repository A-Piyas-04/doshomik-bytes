import type { LibraryPaper } from '../types';

export const lstm: LibraryPaper = {
  id: 'ff9fdca4-837c-4416-b35f-6b15a37ea0d0',
  key: 'lstm',
  field: 'deep-learning',
  title: 'Long Short-Term Memory',
  authors: 'Sepp Hochreiter, Jürgen Schmidhuber',
  year: 1997,
  venue: 'Neural Computation 1997',
  published_on: null,
  paper_url: 'https://doi.org/10.1162/neco.1997.9.8.1735',
  pdf_url: 'https://www.bioinf.jku.at/publications/older/2604.pdf',
  code_url: null,
  arxiv_id: null,
  cards: {
    en: {
      key_idea: [
        'Give a recurrent network memory cells whose state is carried forward unchanged from step to step (a "constant error carousel"), and let learned gates decide when to write into a cell and when to read from it. Error signals can then flow back over more than 1,000 time steps without vanishing.',
      ],
      problem: [
        'Recurrent networks could in principle remember past inputs, but in practice they failed to learn links between events more than about ten steps apart, because the error signal shrank or blew up as it travelled back in time.',
      ],
      research_gap: [
        'Hochreiter\'s earlier analysis had shown why gradients vanish or explode in backpropagation through time and real-time recurrent learning. Proposed fixes, such as time-delay networks, special weight initialisations or searching weights at random, only worked on some tasks or did not scale.',
      ],
      questions: [
        'Can a recurrent architecture keep its error signal constant over very long time lags?',
        'Can such a network learn tasks with long lags that earlier recurrent networks cannot learn at all?',
      ],
      contributions: [
        'The memory cell: a unit with a self-connection of weight 1.0 that holds its state, the constant error carousel.',
        'Multiplicative input and output gates that learn when to store information and when to use it.',
        'A training rule (truncated gradient) whose cost is constant per weight and time step.',
        'Experiments showing it learns tasks with time lags of over 1,000 steps that other recurrent methods fail.',
      ],
      method: [
        'Replace hidden units with memory blocks, each holding one or more memory cells.',
        'Feed each cell through an input gate that scales what is written into it.',
        'Keep the cell\'s state with a fixed self-connection, so stored values and their error do not decay.',
        'Pass the state out through an output gate that decides when the rest of the network sees it.',
        'Train with a truncated gradient that keeps the error flowing only through the cells\' carousels.',
      ],
      data: [
        'Synthetic sequence tasks built to need long memory: the embedded Reber grammar, long-lag sequences with and without noise, the adding problem, the multiplication problem and temporal-order problems.',
      ],
      findings: [
        'LSTM solved every task, including ones with lags of more than 1,000 steps that real-time recurrent learning, backpropagation through time and the other methods compared never learned, and it usually needed fewer training sequences.',
      ],
      evaluation: [
        'Success rate and the number of training sequences needed to solve each task, compared with other recurrent learning algorithms.',
      ],
      limitations: [
        'The original cell had no forget gate, so on long continuous input its state could grow without limit; the forget gate was added later by Gers and colleagues. The tests were synthetic tasks, and each block needs more weights than a plain recurrent unit.',
      ],
      applications: [
        'Speech recognition and handwriting recognition systems in the 2000s and 2010s.',
        'Machine translation and text generation before Transformers.',
        'Still used for time series, sensor data and on-device sequence models.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'The architecture of a memory cell and its gate units.' },
      explanation: {
        en: 'The input comes in at the bottom and is multiplied by the input gate before it reaches the cell. The cell loops back to itself with weight 1.0: that loop is the constant error carousel. The output gate multiplies what leaves the cell, so the network decides both when to store and when to read.',
      },
    },
    {
      label: 'Figure 2',
      page: null,
      sections: ['method'],
      caption: { en: 'An example network with memory cell blocks.' },
      explanation: {
        en: 'A small network with input units, output units and two blocks of two memory cells each. The cells in one block share their input and output gates, which saves weights; the gates and cells all receive the inputs and the other cells\' outputs.',
      },
    },
    {
      label: 'Figure 3',
      page: null,
      sections: ['data'],
      caption: { en: 'The transition diagram of the Reber grammar.' },
      explanation: {
        en: 'Strings are made by following arrows from the start node and writing the letter on each arrow. In the embedded version, the second symbol must be repeated just before the end, so the network has to remember it across the whole string in between.',
      },
    },
  ],
  editorial: {
    difficulty: 'advanced',
    topics: ['recurrent-neural-networks', 'backpropagation'],
    applications: ['language'],
    classic: true,
    headline: { en: 'How a network learned to remember what mattered', bn: 'যা জরুরি তা মনে রাখতে শিখল যে নেটওয়ার্ক' },
    simple: 'A memory cell with gates decides what to keep, what to forget and what to output, so information survives across long sequences.',
    why: 'It powered speech recognition and translation for two decades before transformers.',
    problem: 'Recurrent networks forget: gradients vanish over long time gaps.',
    idea: 'A constant error carousel protected by input and output gates.',
    method: ['Add a memory cell with a self-connection of weight one', 'Gate what enters and leaves the cell', 'Test on tasks with long time lags'],
    findings: 'Solved tasks with lags over 1,000 steps that other recurrent networks could not.',
    limitations: 'Sequential processing is slow; later beaten by attention.',
  },
  prerequisites: [
    { topic: 'Backpropagation', why: 'The paper is about error signals that vanish as they travel back in time.', lesson: 'How backpropagation works' },
    { topic: 'Neural networks', why: 'A memory cell is a unit with gates around it.', lesson: 'Neural networks as stacked functions' },
  ],
  cites: [],
};
