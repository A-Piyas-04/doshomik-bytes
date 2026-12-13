/**
 * The paper brief: a paper told in five sections that are read top to bottom, with no part to open.
 * It sits beside the paper's 11-part card (`LibraryPaper.cards`), which stays as it is. A paper
 * with a brief opens on the redesigned page (Video | Summary | Connections). A paper without one
 * keeps the 11-part tree. docs/frontend-implementation-notes.md §27.
 *
 * A brief is content only. The app decides how each block looks, so every brief shares one design.
 * In any text, `**words**` marks a key term or number to set in bold. Use it sparingly.
 */

/** The five sections, always in this order. */
export type BriefSectionKey = 'problem' | 'method' | 'data' | 'results' | 'limits';

export const BRIEF_SECTION_ORDER: readonly BriefSectionKey[] = ['problem', 'method', 'data', 'results', 'limits'];

/**
 * Where a redrawn chart, table or diagram comes from in the paper: its label as the paper prints it
 * ("Figure 2", "Table 1", "Section 5.3") and its PDF page. The app links the label to that page.
 */
export interface BriefSource {
  label: string;
  page: number | null;
}

/** Short labelled statements: the problem, why it matters, what was missing. */
export interface BriefContrastBlock {
  kind: 'contrast';
  items: { label: string; text: string }[];
}

/**
 * What the paper set out to do, numbered. `note` says when the paper states goals rather than formal
 * research questions, so the brief never invents questions.
 */
export interface BriefGoalsBlock {
  kind: 'goals';
  title: string;
  note?: string;
  items: string[];
}

/** A process drawn as numbered steps joined by arrows. `data` is a small fact for the step (its data size). */
export interface BriefFlowBlock {
  kind: 'flow';
  title: string;
  /** What goes in at the top and comes out at the bottom ("GPT-3", "InstructGPT"). */
  from?: string;
  to?: string;
  steps: { title: string; text: string; data?: string }[];
  source?: BriefSource;
}

/** A short paragraph. */
export interface BriefNoteBlock {
  kind: 'note';
  label?: string;
  text: string;
}

/** Two to four numbers that matter, each with what it counts. */
export interface BriefStatsBlock {
  kind: 'stats';
  items: { value: string; label: string }[];
}

/**
 * A horizontal bar chart of percentages. `emphasis` bars are filled with the accent, the rest stay
 * grey, so colour carries the point the takeaway makes. `reference` draws a marked line (50%, a tie).
 * `lowerIsBetter` is said under the title.
 */
export interface BriefBarsBlock {
  kind: 'bars';
  title: string;
  /** The axis maximum; the largest value when not given. */
  max?: number;
  reference?: { value: number; label: string };
  lowerIsBetter?: boolean;
  items: { label: string; value: number; plusMinus?: number; emphasis?: boolean }[];
  /** What the reader should notice, in a sentence or two. */
  takeaway: string;
  source: BriefSource;
}

/** A compact table. Columns after the first are right-aligned when `numeric`. */
export interface BriefTableBlock {
  kind: 'table';
  title: string;
  columns: { label: string; numeric?: boolean }[];
  rows: string[][];
  takeaway?: string;
  source: BriefSource;
}

/** Results as a figure and what it means. `gain` sets the figure in the accent; trade-offs stay ink. */
export interface BriefFindingsBlock {
  kind: 'findings';
  items: { value: string; head: string; text: string; gain?: boolean }[];
}

/**
 * Limitations or future work, always attributed: `authors` for what the paper itself says (with its
 * section), `editors` for anything our team adds. The two are never mixed in one block.
 */
export interface BriefPointsBlock {
  kind: 'points';
  /** A limitation is marked with a square, a future direction with an arrow forward. */
  role: 'limitations' | 'future';
  title: string;
  attribution: 'authors' | 'editors';
  source?: BriefSource;
  items: { head: string; text: string }[];
}

export type BriefBlock =
  | BriefContrastBlock
  | BriefGoalsBlock
  | BriefFlowBlock
  | BriefNoteBlock
  | BriefStatsBlock
  | BriefBarsBlock
  | BriefTableBlock
  | BriefFindingsBlock
  | BriefPointsBlock;

export interface BriefSection {
  key: BriefSectionKey;
  /** One line under the section title: the section's point. */
  lead: string;
  blocks: BriefBlock[];
}

/** The explainer video. Until it exists the Video tab says it is coming and what it will cover. */
export interface BriefVideo {
  status: 'coming';
  /** How long it will run, in minutes: { min: 1, max: 2 } reads "1–2 minute". */
  minutes: { min: number; max: number };
  /** What the video will cover, in order: three or four short lines. */
  beats: string[];
}

export interface PaperBrief {
  /** The library paper's id (`LibraryPaper.id`). */
  paperId: string;
  /** The library paper's key ("instructgpt"). */
  key: string;
  /** Briefs are written in English first. */
  lang: 'en';
  /** When every number was last checked against the paper, ISO date. */
  checkedOn: string;
  /** The version of the paper it was checked against ("arXiv v1"). */
  checkedAgainst: string;
  video: BriefVideo;
  /** Exactly the five sections, in BRIEF_SECTION_ORDER. */
  sections: [BriefSection, BriefSection, BriefSection, BriefSection, BriefSection];
}
