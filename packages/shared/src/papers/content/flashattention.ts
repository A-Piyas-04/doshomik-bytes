import type { LibraryPaper } from '../types';

export const flashattention: LibraryPaper = {
  id: '873767a5-69a8-4b99-9a15-f9189f56f014',
  key: 'flashattention',
  field: 'transformers',
  title: 'FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness',
  authors: 'Tri Dao, Daniel Y. Fu, Stefano Ermon, Atri Rudra, Christopher Ré',
  year: 2022,
  venue: 'NeurIPS 2022',
  published_on: '2022-05-27',
  paper_url: 'https://arxiv.org/abs/2205.14135',
  pdf_url: 'https://arxiv.org/pdf/2205.14135',
  code_url: 'https://github.com/Dao-AILab/flash-attention',
  arxiv_id: '2205.14135',
  cards: {
    en: {
      key_idea: [
        'Attention is slow mainly because of memory traffic, not arithmetic. FlashAttention computes exactly the same attention in small tiles that stay in the GPU\'s fast on-chip memory, never writing the full attention matrix to slow memory, and recomputes it in the backward pass instead of storing it.',
      ],
      problem: [
        'Self-attention takes time and memory that grow with the square of the sequence length, which made long contexts slow and often impossible to fit on a GPU.',
      ],
      research_gap: [
        'Approximate attention methods cut the number of operations but often gave little real speed-up, because they ignored the cost of reading and writing GPU memory. No exact attention method was designed around the memory hierarchy.',
      ],
      questions: [
        'Can exact attention be made faster and lighter by reducing reads and writes to GPU memory?',
        'Does that speed-up let models use longer contexts and improve?',
      ],
      contributions: [
        'FlashAttention: an IO-aware exact attention algorithm using tiling and recomputation.',
        'An analysis showing it needs far fewer memory accesses than standard attention, and is optimal for a range of on-chip memory sizes.',
        'Block-sparse FlashAttention, an approximate version that is faster still.',
        'Faster training of BERT and GPT-2, and the first Transformers to do better than chance on the very long Path-X and Path-256 tasks.',
      ],
      method: [
        'Split the query, key and value matrices into blocks that fit in on-chip SRAM.',
        'Load one block at a time, compute its part of the attention scores and softmax there, and accumulate the output.',
        'Keep running softmax statistics so the blocks combine into exactly the same result as full attention.',
        'Fuse all these steps into one GPU kernel, so the full attention matrix is never written to slow memory.',
        'In the backward pass, recompute the attention from the saved statistics instead of reading a stored matrix.',
      ],
      data: [
        'BERT-large trained on Wikipedia, GPT-2 small and medium trained on OpenWebText, the Long-Range Arena benchmark, long-document classification (MIMIC-III and ECtHR), and the Path-X and Path-256 tasks.',
      ],
      findings: [
        'Training was 15% faster for BERT-large than the MLPerf 1.1 record, 3 times faster for GPT-2 and 2.4 times faster on Long-Range Arena. Memory grew only linearly with sequence length, and longer contexts improved GPT-2\'s perplexity and long-document classification.',
      ],
      evaluation: [
        'Wall-clock training time and memory against standard PyTorch attention, Megatron, HuggingFace and approximate attention methods, plus model quality on the downstream tasks.',
      ],
      limitations: [
        'Each new attention variant needs its own hand-written GPU kernel in a low-level language, and the first version targeted specific NVIDIA GPUs. The work is mostly within one GPU; spreading attention across many GPUs was left for later.',
      ],
      applications: [
        'Built into PyTorch and most libraries for training and serving large language models.',
        'Makes long context windows of modern language models affordable.',
        'Shows that designing algorithms around memory access can matter more than counting operations.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 1',
      page: null,
      sections: ['key_idea', 'method'],
      caption: { en: 'Tiling over the GPU memory hierarchy, and the speed-up over PyTorch attention on GPT-2.' },
      explanation: {
        en: 'Left: the GPU\'s memories, from small and very fast on-chip SRAM to large and slow HBM. Middle: FlashAttention loops over blocks of keys and values, and for each over blocks of queries, so the work happens in SRAM. Right: on GPT-2 the attention step runs several times faster than PyTorch\'s, because the slow memory reads and writes are gone.',
      },
    },
    {
      label: 'Algorithm 1',
      page: null,
      sections: ['method'],
      caption: { en: 'The FlashAttention forward pass.' },
      explanation: {
        en: 'Two nested loops over blocks. Inside, each block of scores is computed, its row maximum and sum are kept, and the running output is rescaled so that the final result equals an ordinary softmax over all keys, without ever holding the whole matrix.',
      },
    },
    {
      label: 'Table 2',
      page: null,
      sections: ['findings'],
      caption: { en: 'GPT-2 training time with FlashAttention against HuggingFace and Megatron.' },
      explanation: {
        en: 'For GPT-2 small and medium on OpenWebText, each row reaches the same perplexity, so only the training time differs. FlashAttention cuts the time by up to three times against HuggingFace and clearly against Megatron.',
      },
    },
  ],
  editorial: {
    difficulty: 'advanced',
    topics: ['attention-mechanism', 'transformers'],
    applications: ['language', 'everyday'],
    headline: { en: 'Same maths, 3× faster: rethinking attention for the chip', bn: 'একই গণিত, তিনগুণ দ্রুত: চিপের কথা ভেবে অ্যাটেনশন' },
    simple: 'Compute attention in small tiles that fit in the GPU’s fast memory, so far less data moves back and forth.',
    why: 'It made long-context LLMs practical and is built into most training libraries.',
    problem: 'Attention is limited by memory traffic, not arithmetic.',
    idea: 'Tile the computation and recompute on the fly to avoid writing the huge attention matrix.',
    method: ['Split queries, keys and values into blocks in on-chip memory', 'Use an online softmax across blocks', 'Recompute attention in the backward pass instead of storing it'],
    findings: 'Up to 3× faster GPT-2 training and longer contexts with exact results.',
    limitations: 'Needs custom GPU kernels for each hardware generation.',
  },
  prerequisites: [
    { topic: 'Attention mechanism', why: 'It computes the same attention, only faster.', lesson: 'What attention does' },
    { topic: 'Softmax', why: 'The trick is computing the softmax block by block.', lesson: 'Softmax, step by step' },
  ],
  cites: [
    { paper: 'attention', intent: 'supporting', influential: true },
    { paper: 'bert', intent: 'background' },
    { paper: 'gpt3', intent: 'background' },
  ],
};
