import type { CardContent, PaperFigure, PaperSummarySection } from '@/api/types';
import type { MessageKey } from '@/i18n';

/** The 11 parts of the paper page, in reading order. */
export type PartKey =
  | 'key_idea'
  | 'problem'
  | 'research_gap'
  | 'questions'
  | 'contributions'
  | 'method'
  | 'data'
  | 'findings'
  | 'figures'
  | 'limitations'
  | 'applications';

export interface SummaryPart {
  key: PartKey;
  /** 1–11. */
  n: number;
  title: MessageKey;
  /** The owner's one-line guide to what the part answers. */
  guide: MessageKey;
  /** The card sections it reads, in order. Part 08 reads findings, then evaluation. */
  reads: PaperSummarySection[];
  /** Paragraphs, or numbered items. */
  shape: 'text' | 'list';
}

const part = (key: PartKey, n: number, title: MessageKey, guide: MessageKey, reads: PaperSummarySection[], shape: 'text' | 'list'): SummaryPart => ({
  key,
  n,
  title,
  guide,
  reads,
  shape,
});

/**
 * The owner's 10 parts plus Figures. Figures is 09: a paper's figures mix method diagrams and
 * result plots, so after the method and results text every figure has its context, and the last
 * two parts stay the wrap-up (docs/frontend-implementation-notes.md §20).
 */
export const PARTS: readonly SummaryPart[] = [
  part('key_idea', 1, 'part.keyIdea', 'part.keyIdeaGuide', ['key_idea'], 'text'),
  part('problem', 2, 'part.problem', 'part.problemGuide', ['problem'], 'text'),
  part('research_gap', 3, 'part.gap', 'part.gapGuide', ['research_gap'], 'text'),
  part('questions', 4, 'part.questions', 'part.questionsGuide', ['questions'], 'list'),
  part('contributions', 5, 'part.contributions', 'part.contributionsGuide', ['contributions'], 'list'),
  part('method', 6, 'part.method', 'part.methodGuide', ['method'], 'list'),
  part('data', 7, 'part.data', 'part.dataGuide', ['data'], 'text'),
  part('findings', 8, 'part.findings', 'part.findingsGuide', ['findings', 'evaluation'], 'text'),
  part('figures', 9, 'part.figures', 'part.figuresGuide', [], 'text'),
  part('limitations', 10, 'part.limitations', 'part.limitationsGuide', ['limitations'], 'text'),
  part('applications', 11, 'part.applications', 'part.applicationsGuide', ['applications'], 'list'),
];

export const PART_COUNT = PARTS.length;

/** "04". */
export const partNumber = (n: number) => String(n).padStart(2, '0');

/** The figures a part shows: every figure in part 09, the ones tagged with its sections elsewhere. */
export function figuresFor(card: CardContent, part: SummaryPart): PaperFigure[] {
  if (part.key === 'figures') return card.figures;
  return card.figures.filter((figure) => figure.sections.some((section) => part.reads.includes(section)));
}

/** Whether the card has anything for this part. */
export function partHasContent(card: CardContent, part: SummaryPart): boolean {
  if (part.key === 'figures') return card.figures.length > 0;
  return part.reads.some((section) => (card.sections[section]?.length ?? 0) > 0);
}
