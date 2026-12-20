import type { Lang } from '@/lib/prefs';
import type { Question, Vote } from './model';

/**
 * The forest artifact's words, in both languages. They live here, with the artifact, so the trial
 * can be removed with its folder and leaves nothing in the app's dictionaries. Numbers stay in
 * Western digits in Bangla, as everywhere in the app. `**words**` is set in bold (RichText).
 */
const en = {
  title: '3D Interactive Artifact',
  intro: 'A **Random Forest** is many small decision trees. Each tree asks a few questions about a student and votes. The majority wins.',
  build: 'Build a student',
  citizenship: 'Citizenship',
  domestic: 'Domestic',
  international: 'International',
  gender: 'Gender',
  woman: 'Woman',
  man: 'Man',
  age: 'Age at enrolment',
  tally: '**{n} of {total}** trees vote drop out',
  verdictDrop: 'Forest says: likely to drop out',
  verdictStay: 'Forest says: likely to stay',
  hint: 'Drag to turn the forest. Tap a tree to see its questions.',
  tree: 'Tree {i}',
  qInternational: 'International?',
  qMan: 'Man?',
  qUnder: 'Under {age}?',
  yes: 'Yes',
  no: 'No',
  drop: 'Drop out',
  stay: 'Stay',
  votes: 'Votes',
  footnote: 'A toy forest to show the idea, not the paper’s model. Its trees lean the way the paper found: international students and men at higher risk, older students at lower. The paper’s forest is far bigger.',
  sceneLabel: 'A forest of {total} trees voting on the student: {n} vote drop out.',
  sceneHint: 'Swipe up or down to pick a tree.',
};

type Copy = typeof en;

const bn: Copy = {
  title: '3D ইন্টারঅ্যাকটিভ আর্টিফ্যাক্ট',
  intro: '**র‍্যান্ডম ফরেস্ট** মানে অনেকগুলো ছোট ডিসিশন ট্রি। প্রতিটি ট্রি একজন শিক্ষার্থী সম্পর্কে কয়েকটি প্রশ্ন করে ভোট দেয়। বেশি ভোট যেদিকে, সেটিই উত্তর।',
  build: 'একজন শিক্ষার্থী বানান',
  citizenship: 'নাগরিকত্ব',
  domestic: 'দেশি',
  international: 'আন্তর্জাতিক',
  gender: 'লিঙ্গ',
  woman: 'নারী',
  man: 'পুরুষ',
  age: 'ভর্তির সময় বয়স',
  tally: '{total}টির মধ্যে **{n}টি** ট্রি বলছে পড়া ছাড়বে',
  verdictDrop: 'ফরেস্টের অনুমান: পড়া ছেড়ে দিতে পারে',
  verdictStay: 'ফরেস্টের অনুমান: পড়া চালিয়ে যাবে',
  hint: 'টেনে ফরেস্টটি ঘোরান। কোনো ট্রিতে চাপ দিলে তার প্রশ্নগুলো দেখবেন।',
  tree: 'ট্রি {i}',
  qInternational: 'আন্তর্জাতিক?',
  qMan: 'পুরুষ?',
  qUnder: '{age} বছরের কম?',
  yes: 'হ্যাঁ',
  no: 'না',
  drop: 'পড়া ছাড়বে',
  stay: 'থাকবে',
  votes: 'ভোট',
  footnote: 'ধারণাটি বোঝাতে বানানো ছোট একটি ফরেস্ট, পেপারের আসল মডেল নয়। এর ট্রিগুলো পেপারের ফল অনুযায়ী ঝোঁকে: আন্তর্জাতিক শিক্ষার্থী ও পুরুষদের ঝুঁকি বেশি, বয়স বেশি হলে কম। পেপারের ফরেস্ট অনেক বড়।',
  sceneLabel: '{total}টি ট্রির একটি ফরেস্ট শিক্ষার্থীর বিষয়ে ভোট দিচ্ছে: {n}টি বলছে পড়া ছাড়বে।',
  sceneHint: 'একটি ট্রি বেছে নিতে ওপরে বা নিচে সোয়াইপ করুন।',
};

export type CopyKey = keyof Copy;

const COPY: Record<Lang, Copy> = { en, bn };

/** `say('tally', { n: 4, total: 9 })` in the reader's language. */
export function copyFor(lang: Lang) {
  const table = COPY[lang] ?? en;
  return (key: CopyKey, vars?: Record<string, string | number>) =>
    table[key].replace(/\{(\w+)\}/g, (_, name: string) => (vars && name in vars ? String(vars[name]) : `{${name}}`));
}

export type Say = ReturnType<typeof copyFor>;

export function questionText(say: Say, q: Question): string {
  switch (q.kind) {
    case 'international':
      return say('qInternational');
    case 'man':
      return say('qMan');
    case 'under':
      return say('qUnder', { age: q.age });
  }
}

export function voteText(say: Say, vote: Vote): string {
  return say(vote === 'drop' ? 'drop' : 'stay');
}
