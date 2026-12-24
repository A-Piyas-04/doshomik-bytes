import type { LibraryPaper } from '../types';

export const gpt3: LibraryPaper = {
  id: '1644b2a8-c913-4d6b-b04a-431377c22aee',
  key: 'gpt3',
  field: 'llms',
  title: 'Language Models are Few-Shot Learners',
  authors: 'Tom B. Brown, Benjamin Mann, Nick Ryder, Melanie Subbiah, Jared Kaplan, Prafulla Dhariwal, Arvind Neelakantan, et al.',
  year: 2020,
  venue: 'NeurIPS 2020',
  published_on: '2020-05-28',
  paper_url: 'https://arxiv.org/abs/2005.14165',
  pdf_url: 'https://arxiv.org/pdf/2005.14165',
  code_url: null,
  arxiv_id: '2005.14165',
  cards: {
    en: {
      key_idea: [
        'GPT-3 is a 175-billion-parameter decoder-only Transformer trained to predict the next token. Given a task description and a few examples in the prompt, it performs the task without any weight updates: in-context learning.',
      ],
      problem: [
        'Pre-trained models still needed a fine-tuning set of thousands of labelled examples for every new task, while people can pick up a task from a few examples.',
      ],
      research_gap: [
        'Pre-trained language models still needed a fine-tuning set for every task. Earlier tests of learning from the prompt alone used smaller models and gave weak results, so it was unclear whether scale would change that.',
      ],
      questions: [
        'Can a large enough language model do new tasks from a few examples in its prompt, with no fine-tuning?',
        'How does this ability change as the model grows?',
      ],
      contributions: [
        'GPT-3, a 175-billion-parameter language model, and seven smaller models trained the same way.',
        'A systematic test of zero-, one- and few-shot learning on over two dozen tasks.',
        'Evidence that in-context learning improves smoothly as models grow.',
        'A study of training-data contamination, and of the model\'s biases and social impact.',
      ],
      method: [
        'Train eight model sizes, from 125 million to 175 billion parameters, on the same data.',
        'Use a decoder-only Transformer with alternating dense and sparse attention layers.',
        'At test time, put a task description and zero, one or a few examples in the prompt.',
        'Let the model complete the prompt, with no gradient updates.',
      ],
      data: [
        'About 300 billion tokens drawn from filtered Common Crawl, WebText2, two book corpora and English Wikipedia.',
      ],
      findings: [
        'Few-shot performance rose steadily with model size. GPT-3 was competitive with fine-tuned systems on some tasks, such as TriviaQA, and wrote news articles people struggled to tell from human-written ones, but it lagged on others, such as natural language inference.',
      ],
      evaluation: [
        'Zero-, one- and few-shot results on over two dozen NLP benchmarks, with checks for test data that leaked into the training set.',
      ],
      limitations: [
        'Very expensive to train and run. It still makes factual and reasoning mistakes, can repeat biases in its training data, and some benchmark data overlapped with the training data.',
      ],
      applications: [
        'Generating, drafting and summarising text from a prompt.',
        'Prototyping NLP features by writing a few examples instead of collecting a dataset.',
        'The starting point for chat assistants and code-writing models.',
      ],
    },
  },
  figures: [
    {
      label: 'Figure 2.1',
      page: 7,
      sections: ['key_idea', 'method'],
      caption: { en: 'Zero-shot, one-shot and few-shot prompting, against fine-tuning.' },
      explanation: { en: 'On the left the model gets only a task description, then one example, then a few, all inside the prompt; its weights never change. On the right, fine-tuning updates the weights after every example. GPT-3 is tested only the left way.' },
    },
    {
      label: 'Figure 1.3',
      page: 5,
      sections: ['findings'],
      caption: { en: 'Average accuracy over 42 benchmarks as the model grows.' },
      explanation: { en: 'The horizontal axis is model size, from 0.1 to 175 billion parameters. All three settings improve with size, and the gap between zero-shot and few-shot widens: larger models make better use of examples in the prompt.' },
    },
    {
      label: 'Table 2.2',
      page: 9,
      sections: ['data'],
      caption: { en: 'The text GPT-3 was trained on.' },
      explanation: { en: 'Most tokens come from filtered Common Crawl, but the mix is not proportional to size: the smaller, higher-quality sets such as Wikipedia and WebText2 are sampled more often, so they are seen several times during training.' },
    },
  ],
  editorial: {
    difficulty: 'intermediate',
    topics: ['in-context-learning', 'language-modelling'],
    applications: ['language', 'everyday'],
    curious: true,
    headline: { en: 'Make a model big enough and it learns from examples in the prompt', bn: 'মডেল যথেষ্ট বড় হলে প্রম্পটের উদাহরণ থেকেই শেখে' },
    simple: 'A 175-billion-parameter model can do a new task after seeing a few examples in its prompt, with no retraining.',
    why: 'It showed what scale could do and led directly to ChatGPT.',
    problem: 'Every new task needed its own labelled data and fine-tuning.',
    idea: 'Scale a decoder-only transformer and use in-context learning.',
    method: ['Train eight sizes up to 175B parameters', 'Test zero-, one- and few-shot by prompt only', 'Measure across dozens of benchmarks'],
    findings: 'Few-shot performance rose sharply with scale, sometimes matching fine-tuned systems.',
    limitations: 'Makes things up, repeats biases, and costs a lot to train and run.',
  },
  prerequisites: [
    { topic: 'Transformers', why: 'GPT-3 is a very large Transformer decoder.', lesson: 'Attention in transformers, step by step (3Blue1Brown)' },
    { topic: 'Pre-training and fine-tuning', why: 'The paper asks whether the fine-tuning step can be skipped.', lesson: 'Pre-training, then fine-tuning' },
    { topic: 'In-context learning', why: "The paper's main claim is about learning from the prompt." },
  ],
  cites: [
    { paper: 'attention', intent: 'supporting', influential: true },
    { paper: 'bert', intent: 'background' },
    { paper: 't5', intent: 'background' },
  ],
};
