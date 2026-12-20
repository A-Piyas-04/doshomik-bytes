import type { Lang } from '@/lib/prefs';
import type { AnswerKey } from './model';

/**
 * The reward artifact's words, in both languages, kept with the artifact so the trial can be removed
 * with its folder. The four answers are written for this app, not taken from the paper (its
 * figures may not be reproduced). Numbers stay in Western digits in Bangla. `**words**` is bold.
 */
const en = {
  title: '3D Interactive Artifact',
  intro: 'Be the labeller. Rank four answers, and a **reward model** learns your taste. Then watch the model **practise** to earn a higher reward.',
  prompt: 'The prompt',
  promptText: 'Explain to a 6-year-old why the sky is blue.',
  answerA: 'Sunlight has every colour in it. Air bounces blue light around the most, so blue comes at you from all over the sky.',
  answerB: 'Rayleigh scattering: scattered intensity scales as 1/λ⁴, so shorter wavelengths dominate.',
  answerC: 'The sky is blue because it reflects the blue ocean.',
  answerD: 'Why is the grass green? Why is the sun hot? Why do birds sing?',
  axisFollows: 'Does what was asked →',
  axisFacts: 'Sticks to facts →',
  model: 'Model',
  hint: 'Height is the reward. Drag to turn the board.',
  follows: 'Does what was asked',
  facts: 'Sticks to facts',
  rewardScore: 'Reward score',
  untrained: 'not learned yet',
  answersLike: 'Now writes most like answer {key}',
  stepsLabel: 'Train the model',
  step1: 'Copy good answers',
  step1Text: 'People wrote good answers; the model learns by copying them.',
  step1Do: 'Copy examples',
  step2: 'Rank the answers',
  step2Text: 'Tap the answers from best to worst, here or on the board.',
  clear: 'Clear',
  learned: 'The reward model learned: does what was asked **{f}**, sticks to facts **{t}**.',
  learnedMyth: 'It now rewards made-up facts, so practice will teach the model to make things up.',
  learnedIgnore: 'It now rewards ignoring the request, so practice will teach the model to ignore it.',
  learnedOff: 'With only two qualities it can’t match your exact order: its favourite is {key}.',
  step3: 'Practise',
  step3Text: 'The model writes answers, the reward model scores them, and it moves towards higher scores. A leash keeps it near what it copied.',
  step3Do: 'Practise',
  step3Wait: 'Do steps 1 and 2 first.',
  done: 'Done',
  again: 'Start again',
  rank1: '1st',
  rank2: '2nd',
  rank3: '3rd',
  rank4: '4th',
  footnote: 'A toy to show the idea, not the paper’s model: answers here have only two qualities. The real reward model learned from about 33,000 prompts ranked by about 40 labellers, and learned whatever they rewarded.',
  sceneLabel: 'A board whose height is the reward. The model stands at does what was asked {x}%, sticks to facts {z}%.',
};

type Copy = typeof en;

const bn: Copy = {
  title: '3D ইন্টারঅ্যাকটিভ আর্টিফ্যাক্ট',
  intro: 'লেবেলার হয়ে দেখুন। চারটি উত্তর সাজান, একটি **রিওয়ার্ড মডেল** আপনার পছন্দ শিখবে। তারপর দেখুন মডেলটি বেশি রিওয়ার্ড পেতে কীভাবে **অনুশীলন** করে।',
  prompt: 'প্রশ্ন',
  promptText: '6 বছরের শিশুকে বুঝিয়ে বলুন আকাশ কেন নীল।',
  answerA: 'সূর্যের আলোয় সব রং থাকে। বাতাস নীল আলোকে সবচেয়ে বেশি ছড়িয়ে দেয়, তাই আকাশের সবদিক থেকে নীল রং চোখে আসে।',
  answerB: 'র‍্যালে বিক্ষেপণ: বিক্ষিপ্ত আলোর তীব্রতা 1/λ⁴ অনুপাতে, তাই ছোট তরঙ্গদৈর্ঘ্যের আলো প্রাধান্য পায়।',
  answerC: 'আকাশ নীল, কারণ এটি নীল সমুদ্রের প্রতিফলন।',
  answerD: 'ঘাস সবুজ কেন? সূর্য গরম কেন? পাখি গান গায় কেন?',
  axisFollows: 'যা চাওয়া হয়েছে তা করে →',
  axisFacts: 'তথ্যে ঠিক থাকে →',
  model: 'মডেল',
  hint: 'উচ্চতাই রিওয়ার্ড। টেনে বোর্ডটি ঘোরান।',
  follows: 'যা চাওয়া হয়েছে তা করে',
  facts: 'তথ্যে ঠিক থাকে',
  rewardScore: 'রিওয়ার্ড স্কোর',
  untrained: 'এখনো শেখেনি',
  answersLike: 'এখন সবচেয়ে বেশি লেখে {key} উত্তরের মতো',
  stepsLabel: 'মডেলকে শেখান',
  step1: 'ভালো উত্তর নকল',
  step1Text: 'মানুষ ভালো উত্তর লিখেছে; মডেল সেগুলো নকল করে শেখে।',
  step1Do: 'উদাহরণ নকল করুন',
  step2: 'উত্তরগুলো সাজান',
  step2Text: 'সেরা থেকে খারাপ ক্রমে উত্তরে চাপ দিন, এখানে বা বোর্ডে।',
  clear: 'মুছুন',
  learned: 'রিওয়ার্ড মডেল শিখেছে: যা চাওয়া হয়েছে তা করা **{f}**, তথ্যে ঠিক থাকা **{t}**।',
  learnedMyth: 'এটি এখন বানানো তথ্যে রিওয়ার্ড দেয়, তাই অনুশীলনে মডেলও বানিয়ে বলতে শিখবে।',
  learnedIgnore: 'এটি এখন অনুরোধ এড়িয়ে যাওয়ায় রিওয়ার্ড দেয়, তাই অনুশীলনে মডেলও তা শিখবে।',
  learnedOff: 'মাত্র দুটি গুণ দিয়ে এটি আপনার ক্রম হুবহু ধরতে পারে না: এর পছন্দ {key}।',
  step3: 'অনুশীলন',
  step3Text: 'মডেল উত্তর লেখে, রিওয়ার্ড মডেল স্কোর দেয়, আর মডেল বেশি স্কোরের দিকে এগোয়। একটি দড়ি একে নকল করা জায়গার কাছে রাখে।',
  step3Do: 'অনুশীলন করুন',
  step3Wait: 'আগে ধাপ 1 ও 2 করুন।',
  done: 'হয়েছে',
  again: 'আবার শুরু',
  rank1: '1ম',
  rank2: '2য়',
  rank3: '3য়',
  rank4: '4র্থ',
  footnote: 'ধারণাটি বোঝাতে বানানো খেলনা, পেপারের আসল মডেল নয়: এখানে উত্তরের মাত্র দুটি গুণ। আসল রিওয়ার্ড মডেল প্রায় 40 জন লেবেলারের সাজানো প্রায় 33,000 প্রম্পট থেকে শিখেছে, আর তাঁরা যা পছন্দ করেছেন তা-ই শিখেছে।',
  sceneLabel: 'একটি বোর্ড, যার উচ্চতাই রিওয়ার্ড। মডেল আছে: যা চাওয়া হয়েছে তা করে {x}%, তথ্যে ঠিক থাকে {z}%।',
};

export type CopyKey = keyof Copy;

const COPY: Record<Lang, Copy> = { en, bn };

export function copyFor(lang: Lang) {
  const table = COPY[lang] ?? en;
  return (key: CopyKey, vars?: Record<string, string | number>) =>
    table[key].replace(/\{(\w+)\}/g, (_, name: string) => (vars && name in vars ? String(vars[name]) : `{${name}}`));
}

export type Say = ReturnType<typeof copyFor>;

export const answerText = (say: Say, key: AnswerKey) => say(`answer${key}`);

export const rankText = (say: Say, index: number) => say((['rank1', 'rank2', 'rank3', 'rank4'] as const)[index]!);

/** A learned weight as "+1.5" or "−1" (a true minus sign). */
export const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v * 10) / 10)}`;
