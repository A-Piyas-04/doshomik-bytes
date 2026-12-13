import type { PaperBrief } from './types';

/**
 * InstructGPT in five sections: the prototype brief (owner, 13 Dec 2026). Every number was checked
 * against the paper itself (arXiv 2203.02155 v1). Pages are the PDF's own page numbers. The paper's
 * figures are not reproduced: the arXiv licence does not allow it, so the charts and the diagram are
 * redrawn from the numbers the paper prints, and each one links to its original.
 */
export const instructgptBrief: PaperBrief = {
  paperId: '2de5fa5f-6c51-47df-87f2-8089c74dfdd1',
  key: 'instructgpt',
  lang: 'en',
  checkedOn: '2026-12-13',
  checkedAgainst: 'arXiv v1, 4 Mar 2022',
  video: {
    status: 'coming',
    minutes: { min: 1, max: 2 },
    beats: ['Why GPT-3 ignored what people asked', 'The three rounds of human teaching', 'What got better, and what didn’t'],
  },
  sections: [
    {
      key: 'problem',
      lead: 'GPT-3 could write almost anything, just not reliably what you asked for.',
      blocks: [
        {
          kind: 'contrast',
          items: [
            {
              label: 'The problem',
              text: 'GPT-3 learned to predict the next word on web pages, not to **help the person asking**. So it often ignored instructions, made up facts or wrote toxic text.',
            },
            {
              label: 'Why it matters',
              text: 'Models like it already ran inside **hundreds of apps** through the OpenAI API, so every miss reached real users.',
            },
            {
              label: 'What was missing',
              text: 'Human feedback had trained models for narrow tasks such as summarising, not for the **broad mix of requests** real people send.',
            },
          ],
        },
        {
          kind: 'goals',
          title: 'What the authors set out to do',
          note: 'The paper states goals, not formal research questions.',
          items: [
            'Teach GPT-3 to follow many kinds of written instructions, using human feedback.',
            'Make it **helpful, honest and harmless**, as judged by people.',
            'Measure what this costs on standard NLP benchmarks.',
          ],
        },
      ],
    },
    {
      key: 'method',
      lead: 'Three rounds of human teaching, each building on the last.',
      blocks: [
        {
          kind: 'flow',
          title: 'From GPT-3 to InstructGPT',
          from: 'GPT-3, trained on web text',
          to: 'InstructGPT',
          steps: [
            {
              title: 'People show good answers',
              text: 'Labellers write ideal answers to prompts, and GPT-3 is fine-tuned to imitate them.',
              data: '≈13k prompts',
            },
            {
              title: 'People rank answers',
              text: 'Labellers rank 4 to 9 of the model’s answers per prompt. A **reward model** learns to predict which answer they prefer.',
              data: '≈33k prompts',
            },
            {
              title: 'The model practises against the scorer',
              text: 'The model answers new prompts, and the **PPO** reinforcement learning algorithm pushes it towards answers the reward model scores higher.',
              data: '≈31k prompts',
            },
          ],
          source: { label: 'Figure 2', page: 3 },
        },
        {
          kind: 'note',
          label: 'What’s new',
          text: 'The reward is **learned from human rankings** of real requests, not a fixed formula. A penalty stops the model drifting too far from its step-1 version, and the final model (**PPO-ptx**) also keeps training on GPT-3’s original data so it keeps its general skills.',
        },
      ],
    },
    {
      key: 'data',
      lead: 'Real requests from API customers, judged by trained people.',
      blocks: [
        {
          kind: 'stats',
          items: [
            { value: '40', label: 'labellers, hired after a screening test' },
            { value: '3', label: 'model sizes: 1.3B, 6B and 175B parameters' },
            { value: '>96%', label: 'of the prompts are in English' },
            { value: '72.6%', label: 'how often two labellers agree on the better answer' },
          ],
        },
        {
          kind: 'table',
          title: 'Training prompts per step',
          columns: [{ label: 'Step' }, { label: 'Prompts', numeric: true }, { label: 'Mainly by' }],
          rows: [
            ['1 · Answers', '12,725', 'Labellers'],
            ['2 · Rankings', '33,207', 'Customers'],
            ['3 · Practice', '31,144', 'Customers'],
          ],
          takeaway: 'Labellers wrote most step-1 prompts to get started. Later steps run mostly on real customer requests.',
          source: { label: 'Table 6', page: 33 },
        },
        {
          kind: 'bars',
          title: 'What people asked the API for',
          max: 50,
          items: [
            { label: 'Generation', value: 45.6, emphasis: true },
            { label: 'Open QA', value: 12.4 },
            { label: 'Brainstorming', value: 11.2, emphasis: true },
            { label: 'Chat', value: 8.4 },
            { label: 'Rewrite', value: 6.6 },
            { label: 'Summarization', value: 4.2 },
            { label: 'Classification', value: 3.5 },
            { label: 'Other', value: 3.5 },
            { label: 'Closed QA', value: 2.6 },
            { label: 'Extract', value: 1.9 },
          ],
          takeaway: 'Open-ended writing and brainstorming make up **about 57%**. Classification and question answering, the focus of most NLP benchmarks, are only **about 18%**.',
          source: { label: 'Table 1', page: 6 },
        },
        {
          kind: 'note',
          label: 'How it was tested',
          text: 'Labellers judged answers to prompts from **customers left out of training**. Baselines: GPT-3, GPT-3 with worked examples in the prompt, and GPT-3 tuned on the FLAN or T0 datasets. Public benchmarks covered truthfulness, toxicity and bias.',
        },
      ],
    },
    {
      key: 'results',
      lead: 'People clearly preferred InstructGPT, but not every problem went away.',
      blocks: [
        {
          kind: 'bars',
          title: 'How often people chose the 175B InstructGPT',
          max: 100,
          reference: { value: 50, label: 'Tie' },
          items: [
            { label: 'vs GPT-3', value: 85, plusMinus: 3, emphasis: true },
            { label: 'vs GPT-3 tuned on T0', value: 79, plusMinus: 4, emphasis: true },
            { label: 'vs GPT-3 tuned on FLAN', value: 78, plusMinus: 4, emphasis: true },
            { label: 'vs GPT-3 with worked examples', value: 71, plusMinus: 4, emphasis: true },
          ],
          takeaway: 'Above the 50% line, people picked InstructGPT more often than not. It won **all four** comparisons.',
          source: { label: 'Sections 1 and 4.1', page: 3 },
        },
        {
          kind: 'bars',
          title: 'Made-up facts on summaries and closed questions',
          max: 50,
          lowerIsBetter: true,
          items: [
            { label: 'GPT-3', value: 41 },
            { label: 'InstructGPT', value: 21, emphasis: true },
          ],
          takeaway: 'It invented information **about half as often**. On TruthfulQA its answers were truthful and informative about twice as often as GPT-3’s.',
          source: { label: 'Section 1 and Figure 4', page: 3 },
        },
        {
          kind: 'findings',
          items: [
            {
              value: '100×',
              head: 'Smaller, yet preferred',
              text: 'People preferred the 1.3B InstructGPT to the 175B GPT-3: better training beat 100 times more parameters.',
              gain: true,
            },
            {
              value: '≈25%',
              head: 'Less toxic, only when asked',
              text: 'Asked to be respectful, it wrote about 25% fewer toxic outputs. Without that request the gain vanished, and bias did not improve.',
            },
            {
              value: 'Cost',
              head: 'An “alignment tax”',
              text: 'Scores fell on some benchmarks (SQuAD, DROP, HellaSwag, French to English translation). PPO-ptx shrank the drop but did not remove it.',
            },
          ],
        },
      ],
    },
    {
      key: 'limits',
      lead: 'The authors are clear that this is a first step.',
      blocks: [
        {
          kind: 'points',
          role: 'limitations',
          title: 'Limitations',
          attribution: 'authors',
          source: { label: 'Section 5.3', page: 19 },
          items: [
            {
              head: 'Whose preferences?',
              text: 'About 40 labellers, mostly English speakers, shaped the model, not the many people it serves.',
            },
            {
              head: 'One judge per answer',
              text: 'To save cost, most comparisons had a single labeller, so disagreements stay hidden.',
            },
            {
              head: 'Still not safe',
              text: 'It still makes up facts and can write toxic or biased text. The biggest limitation, in the authors’ words: it follows harmful instructions too.',
            },
          ],
        },
        {
          kind: 'points',
          role: 'future',
          title: 'Future work',
          attribution: 'authors',
          source: { label: 'Section 5.4', page: 19 },
          items: [
            { head: 'Hunt for failures', text: 'Search for the worst outputs on purpose, and train on them.' },
            { head: 'Teach refusals', text: 'Train models to refuse certain harmful requests.' },
            { head: 'Richer feedback', text: 'Let people edit or critique answers, not only rank them.' },
            { head: 'Remove the tax', text: 'Keep benchmark skills without the drop that PPO-ptx only shrinks.' },
          ],
        },
      ],
    },
  ],
};
