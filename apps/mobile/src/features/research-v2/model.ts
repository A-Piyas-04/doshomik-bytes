/**
 * Research V2 (experimental): the shapes the new Research experience works with. A paper here is
 * the real API paper (when one matches) enriched with editorial fields the API does not have yet
 * (curiosity headline, difficulty, reading time, plain-language explanation), or a mock paper.
 */

export type Domain = 'ml-fundamentals' | 'deep-learning' | 'computer-vision' | 'transformers' | 'llms';
export const DOMAINS: Domain[] = ['ml-fundamentals', 'deep-learning', 'computer-vision', 'transformers', 'llms'];

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';
export const DIFFICULTIES: Difficulty[] = ['beginner', 'intermediate', 'advanced'];

/** Where a paper's research is used: the application filter in Explore. */
export type Application = 'language' | 'images' | 'health' | 'games' | 'everyday';
export const APPLICATIONS: Application[] = ['language', 'images', 'health', 'games', 'everyday'];

/** V2's reading state. For real papers it maps onto the API's step: 1 = reading, 2+ = completed. */
export type RxStatus = 'none' | 'reading' | 'completed';

/** Editorial content for one paper. English always; Bangla where written. */
export interface Editorial {
  headline: { en: string; bn: string | null };
  simple: string;
  why: string;
  problem: string;
  idea: string;
  method: string[];
  findings: string;
  limitations: string;
}

/** One catalog entry (mock/catalog.ts). `match` is the real paper's title when the API has it. */
export interface CatalogEntry extends Editorial {
  key: string;
  match?: string;
  title: string;
  authors: string;
  year: number;
  venue: string;
  domain: Domain;
  difficulty: Difficulty;
  minutes: number;
  topics: string[];
  applications: Application[];
  classic?: boolean;
  /** "Fascinating discoveries" on Discover. */
  curious?: boolean;
  url: string;
  code?: string;
}

/** A paper as V2 shows it, whatever its source. */
export interface RxPaper {
  /** Stable V2 id: the catalog key, or `api-<uuid>` for a real paper with no editorial entry. */
  key: string;
  source: 'api' | 'mock';
  /** The real paper's id (source `api`), for the API calls and the V1 screens. */
  apiId: string | null;
  title: string;
  authors: string | null;
  year: number | null;
  venue: string | null;
  domain: string;
  domainName: string | null;
  difficulty: Difficulty;
  minutes: number;
  topics: string[];
  applications: Application[];
  classic: boolean;
  curious: boolean;
  editorial: Editorial | null;
  citations: number | null;
  url: string | null;
  code: string | null;
  saved: boolean;
  status: RxStatus;
  /** The API's reading step (0–3) for real papers; 0 for mock ones. */
  apiStep: number;
}

export type TrailKind = 'learning' | 'evolution';

export interface TrailStepDef {
  paper: string;
  /** Learning: what this step teaches. Evolution: what changed at this milestone. */
  note: string;
  /** Evolution milestones show their year (defaults to the paper's). */
  year?: number;
}

export interface TrailDef {
  id: string;
  kind: TrailKind;
  source: 'mock' | 'roadmap';
  title: { en: string; bn: string | null };
  summary: string;
  domain: Domain | string;
  difficulty: Difficulty;
  outcomes: string[];
  steps: TrailStepDef[];
}

export interface RxTrailStep extends TrailStepDef {
  paper: string;
  item: RxPaper | null;
}

export interface RxTrail extends Omit<TrailDef, 'steps'> {
  steps: RxTrailStep[];
  minutes: number;
  done: number;
  total: number;
  /** The first step not completed yet (Continue opens it). */
  next: RxTrailStep | null;
  /** The student pressed Start (My trails). */
  started: boolean;
  completed: boolean;
}
