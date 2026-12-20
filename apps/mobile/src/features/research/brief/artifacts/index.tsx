import { RewardArtifact } from './reward/RewardArtifact';

/**
 * The papers whose brief carries a "3D Interactive Artifact" section, after How It Works. An
 * artifact is app code, not brief content, so the five-section brief format
 * (`@doshomik/shared/papers`) is unchanged.
 *
 * Only InstructGPT has one in this branch (owner, 21 Dec 2026). The `interactive-artifact` branch
 * also built one for the student dropout paper (a forest of voting trees); it was left out on
 * merging, so that paper's Summary stays as it was, next to its Breakdown videos.
 *
 * To give another paper one: build it in its own folder here and add its paper key below.
 * `spin.ts` (drag to turn, glide, spring to an angle) is shared by any artifact that turns.
 * To remove the trial: delete this folder and its two lines in BriefSummary.tsx.
 */
const PAPERS_WITH_ARTIFACT = new Set(['instructgpt']);

export const hasBriefArtifact = (paperKey: string) => PAPERS_WITH_ARTIFACT.has(paperKey);

/** The artifact section for a paper, or nothing. `order` staggers its entrance with the sections. */
export function BriefArtifact({ paperKey, order, pdfUrl }: { paperKey: string; order: number; pdfUrl: string | null }) {
  switch (paperKey) {
    case 'instructgpt':
      return <RewardArtifact order={order} pdfUrl={pdfUrl} />;
    default:
      return null;
  }
}
